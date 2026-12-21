import {registerHooks} from 'node:module';
import {dirname, join} from 'node:path';
import * as process from 'node:process';
import {fileURLToPath, pathToFileURL} from 'node:url';

import Context from './Context.ts';
import ErrorWithMetadata from './ErrorWithMetadata.ts';
import {debug, log, setLogLevel} from './console.ts';
import dedent from './dedent.ts';
import root from './dsl/root.ts';
import {existsSync} from './fs.ts';
import getOptions from './getOptions.ts';
import merge from './merge.ts';
import msToHumanReadable from './msToHumanReadable.ts';
import path from './path.ts';
import prompt from './prompt.ts';
import {readMergedAspect} from './readAspect.ts';
import {readMergedConfig} from './readConfig.ts';
import regExpFromString from './regExpFromString.ts';
import runBatch from './runBatch.ts';
import stringify from './stringify.ts';

import type {JSONValue} from './types/JSONValue.ts';
import type {Aspect} from './types/Project.ts';
import type {Variables} from './types/Variables.ts';

const figDir = dirname(fileURLToPath(import.meta.url));
const figIndexURL = pathToFileURL(join(figDir, 'index.ts')).href;
const figContextURL = pathToFileURL(join(figDir, 'Context.ts')).href;

// Allow aspects and overlay repositories to import `@wincent/fig` at runtime
// without requiring a local `node_modules/@wincent/fig` installation.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === '@wincent/fig') {
      return {shortCircuit: true, url: figIndexURL};
    }
    if (specifier === '@wincent/fig/Context.ts') {
      return {shortCircuit: true, url: figContextURL};
    }
    return nextResolve(specifier, context);
  },
});

class AbortError extends Error {}

async function main() {
  const start = Date.now();

  if (Context.attributes.uid === 0) {
    if (!process.env.YOLO) {
      throw new ErrorWithMetadata('Refusing to run as root unless YOLO is set');
    }
  }

  // Skip first two args (node executable and main.ts script).
  const options = await getOptions(process.argv.slice(2));
  Context.options = options;
  Context.roots = [root, ...options.overlays];

  setLogLevel(options.logLevel);

  await debug(async () => {
    await log.debug('process.argv:\n\n' + stringify(process.argv) + '\n');
    await log.debug('getOptions():\n\n' + stringify(options) + '\n');
  });

  if (process.cwd() === root) {
    await log.info(`Working from root: ${path(root).simplify}`);
  } else {
    await log.notice(`Changing to root: ${path(root).simplify}`);
    process.chdir(root);
  }

  if (options.overlays.length) {
    await log.info(
      `Overlays: ${
        options.overlays.map((overlay) => path(overlay).simplify).join(', ')
      }`,
    );
  }

  const project = await readMergedConfig(Context.roots);

  const hostname = Context.attributes.hostname;

  const profiles = project.profiles ?? {};

  const [profile] =
    Object.entries(profiles).find(([, {pattern}]) =>
      regExpFromString(pattern).test(hostname)
    ) || [];

  await log.info(`Profile: ${profile || 'n/a'}`);

  await log.debug(`Profiles:\n\n${stringify(profiles)}\n`);

  const profileVariables: {[key: string]: JSONValue} = profile
    ? (profiles[profile]!.variables ?? {})
    : {};

  const {distribution, platform} = Context.attributes;

  await log.info(`Platform: ${platform}`);

  const platformVariant:
    | `${typeof platform}.${Exclude<typeof distribution, ''>}`
    | typeof platform = distribution ? `${platform}.${distribution}` : platform;

  const {aspects, variables: platformVariables = {}} = project.platforms[
    platformVariant
  ] ||
    project.platforms[platform] || {aspects: []};

  // Register tasks.
  const candidateTasks = [];

  for (const aspect of aspects.flat()) {
    await loadAspect(aspect);

    if (
      (options.focused.size && !options.focused.has(aspect)) ||
      (options.excluded.size && options.excluded.has(aspect))
    ) {
      continue;
    }

    // Check for an exact match of the starting task if `--start-at-task=` was
    // supplied.
    for (const [, name] of Context.tasks.get(aspect)) {
      if (name === options.startAt.literal) {
        options.startAt.found = true;
      } else if (!options.startAt.found && options.startAt.fuzzy?.test(name)) {
        candidateTasks.push(name);
      }
    }
  }

  if (!options.startAt.found && candidateTasks.length === 1) {
    await log.notice(`Matching task found: ${candidateTasks[0]}`);

    await log();

    if (await prompt.confirm('Start running at this task')) {
      options.startAt.found = true;
      options.startAt.literal = candidateTasks[0];
    } else {
      throw new ErrorWithMetadata('User aborted');
    }
  } else if (!options.startAt.found && candidateTasks.length > 1) {
    await log.notice(`${candidateTasks.length} tasks found:\n`);

    const width = candidateTasks.length.toString().length;

    while (!options.startAt.found) {
      let i = 0;
      for (const name of candidateTasks) {
        await log(`${(i + 1).toString().padStart(width)}: ${name}`);
        i++;
      }

      await log();

      const reply = await prompt('Start at task number: ');

      const choice = parseInt(reply.trim(), 10);

      if (
        Number.isNaN(choice) ||
        choice < 1 ||
        choice > candidateTasks.length
      ) {
        await log.warn(
          `Invalid choice ${
            stringify(
              reply,
            )
          }; try again or press CTRL-C to abort.`,
        );

        await log();
      } else {
        options.startAt.found = true;
        options.startAt.literal = candidateTasks[choice - 1];
      }
    }
  } else if (!options.startAt.found && options.startAt.literal) {
    throw new ErrorWithMetadata(
      `Failed to find task matching ${stringify(options.startAt.literal)}`,
    );
  }

  const attributeVariables = {
    home: Context.attributes.home,
    hostname: Context.attributes.hostname,
    platform: Context.attributes.platform,
    username: Context.attributes.username,
  };

  const defaultVariables = project.variables ?? {};

  const dynamicVariablesList = await Promise.all(
    Context.roots.map((directory) => loadVariables(directory)),
  );

  const baseVariables = merge(
    {profile: profile || null},
    attributeVariables,
    defaultVariables,
    profileVariables,
    platformVariables,
    ...dynamicVariablesList,
  );

  // TODO: maybe this should be called registerBaseVariables
  Context.variables.registerGlobalVariables(baseVariables);

  // Execute tasks.
  try {
    let stepping = options.step;

    async function executeItem(
      kind: 'task' | 'handler',
      scope: {aspect: Aspect; task: string; variables: Variables},
      callback: () => Promise<void>,
    ): Promise<void> {
      if (stepping) {
        for (;;) {
          const reply = (
            await prompt(
              `Run ${kind} ${scope.task}? [y]es/[n]o/[q]uit]/[c]ontinue/[h]elp: `,
            )
          ).toLowerCase().trim();

          if ('yes'.startsWith(reply)) {
            break;
          } else if ('no'.startsWith(reply)) {
            await Context.informSkipped(`${kind} ${scope.task}`);
            return;
          } else if ('quit'.startsWith(reply)) {
            throw new AbortError();
          } else if ('continue'.startsWith(reply)) {
            stepping = false;
            break;
          } else if ('help'.startsWith(reply)) {
            await log(
              dedent`
                [y]es:      run the ${kind}
                [n]o:       skip the ${kind}
                [q]uit:     stop running
                [c]ontinue: run all remaining ${
                  kind === 'task' ? 'tasks' : 'handlers and tasks'
                }
              `,
            );
          } else {
            await log.warn('Invalid choice; try again.');
          }
        }
      }

      await Context.execute(scope, callback);
    }

    // Stepping and starting at a task require deterministic task ordering.
    const batches = aspects.flatMap((groupOrAspect) => {
      if (Array.isArray(groupOrAspect)) {
        if (stepping || options.startAt.literal || !options.parallel) {
          return groupOrAspect.map((aspect) => [aspect]);
        } else {
          return [groupOrAspect];
        }
      } else {
        return [[groupOrAspect]];
      }
    });

    for (const group of batches) {
      await runBatch(group, async (aspect, batch) => {
        const {variables: aspectVariables = {}} = await readMergedAspect(
          Context.roots,
          aspect,
        );

        batch.checkpoint();

        if (
          (options.focused.size && !options.focused.has(aspect)) ||
          (options.excluded.size && options.excluded.has(aspect))
        ) {
          await log.info(`Skipping aspect: ${aspect}`);
          return;
        }

        const mergedVariables = merge(baseVariables, aspectVariables);

        const variables = await Context.deriveVariables(
          aspect,
          mergedVariables,
        );

        await log.debug(`Variables:\n\n${stringify(variables)}\n`);

        for (const [callback, name] of Context.tasks.get(aspect)) {
          if (!options.startAt.found || name === options.startAt.literal) {
            options.startAt.found = false;
            await batch.runItem(
              `Task: ${name}`,
              () =>
                executeItem('task', {aspect, task: name, variables}, callback),
            );
          }
        }

        if (!options.startAt.found) {
          const {callbacks, notifications} = Context.handlers.get(aspect);

          for (const name of notifications) {
            await batch.runItem(`Handler: ${name}`, () => {
              const callback = callbacks.get(name);

              if (!callback) {
                throw new ErrorWithMetadata(
                  `Failed to find handler with named ${stringify(name)}`,
                );
              }

              return executeItem(
                'handler',
                {aspect, task: name, variables},
                callback,
              );
            });
          }

          for (const name of callbacks.keys()) {
            if (!notifications.has(name)) {
              await batch.runItem(
                `Handler: ${name}`,
                () => Context.informSkipped(`handler ${name}`),
              );
            }
          }
        }
      });
    }
  } catch (error) {
    if (!(error instanceof AbortError)) {
      throw error;
    }
  } finally {
    const counts = Object.entries(Context.counts)
      .map(([name, count]) => {
        return `${name}=${count}`;
      })
      .join(' ');
    const elapsed = msToHumanReadable(Date.now() - start);

    await log.notice(`Summary: ${counts} elapsed=${elapsed}`);
  }
}

async function loadAspect(aspect: Aspect): Promise<void> {
  let loaded = false;

  for (const currentRoot of Context.roots) {
    const aspectPath = join(currentRoot, 'aspects', aspect, 'index.ts');
    if (existsSync(aspectPath)) {
      await import(pathToFileURL(aspectPath).href);
      loaded = true;
    }
  }

  if (!loaded) {
    throw new ErrorWithMetadata(
      `No index.ts found for aspect ${stringify(aspect)} in any active root`,
    );
  }
}

async function loadVariables(directory: string): Promise<Variables> {
  const variablesPath = join(directory, 'variables.ts');
  if (!existsSync(variablesPath)) {
    return {};
  }
  return (await import(pathToFileURL(variablesPath).href)).default ?? {};
}

try {
  await main();

  // Exit explicitly: the global HTTPS agent keeps sockets alive in its
  // pool, which prevents the event loop from draining for ~30s after `fetch()`
  // operations complete.
  process.exit(0);
} catch (error) {
  if (error instanceof ErrorWithMetadata) {
    if (error.metadata) {
      await log.error(`${error.message}\n\n${stringify(error.metadata)}\n`);
    } else {
      await log.error(error.message);
    }
  } else {
    await log.error(stringify(error));
  }

  if (error instanceof Error) {
    await log.debug(String(error.stack));
  }

  process.exit(1);
}
