import * as assert from 'node:assert';
import {execFile} from 'node:child_process';
import {cp, mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {basename, join} from 'node:path';
import {test} from 'node:test';
import {promisify} from 'node:util';

import root from '../dsl/root.ts';

import type {TestContext} from 'node:test';

const exec = promisify(execFile);
const imports = `
import Context from '../../fig/Context.ts';
import task from '../../fig/dsl/task.ts';
import handler from '../../fig/dsl/handler.ts';
import variable from '../../fig/dsl/variable.ts';
import variables from '../../fig/dsl/variables.ts';
import {setTimeout as delay} from 'node:timers/promises';
`;

// Run the actual entrypoint against a temporary, self-contained project. No
// real aspect is imported, and fixture tasks only emit events or wait.
async function project(t: TestContext, sources: Record<string, string>) {
  const directory = await mkdtemp(join(tmpdir(), 'fig-scheduler-test-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  await cp(join(root, 'fig'), join(directory, 'fig'), {
    recursive: true,
    filter: (source) => basename(source) !== '__tests__',
  });
  await mkdir(join(directory, 'home'));
  await writeFile(join(directory, 'package.json'), '{"type":"module"}');
  await writeFile(join(directory, 'variables.ts'), 'export default {};');
  await writeFile(
    join(directory, 'support.ts'),
    `
export const dotfilesStarted = Promise.withResolvers<void>();
export const metaStarted = Promise.withResolvers<void>();
`,
  );
  const platform = {aspects: [['dotfiles', 'meta'], 'node']};
  await writeFile(
    join(directory, 'fig.config.ts'),
    `export default ${
      JSON.stringify({
        platforms: {darwin: platform, linux: platform},
        variables: {example: 'global'},
      })
    };`,
  );

  for (const [aspect, source] of Object.entries(sources)) {
    const aspectDir = join(directory, 'aspects', aspect);
    await mkdir(aspectDir, {recursive: true});
    await writeFile(
      join(aspectDir, 'aspect.json'),
      JSON.stringify({
        description: 'Scheduler test fixture',
        variables: {example: aspect},
      }),
    );
    await writeFile(join(aspectDir, 'index.ts'), imports + source);
  }

  return async (...args: Array<string>) => {
    const result = await exec(process.execPath, ['fig/main.mts', ...args], {
      cwd: directory,
      env: {
        ...process.env,
        HOME: join(directory, 'home'),
        YOLO: '1',
        NON_INTERACTIVE: '1',
      },
      timeout: 10_000,
    }).then(
      ({stdout, stderr}) => ({status: 0, stdout, stderr}),
      (error) => {
        assert.strictEqual(typeof error.code, 'number', String(error));
        return {
          status: error.code as number,
          stdout: error.stdout as string,
          stderr: error.stderr as string,
        };
      },
    );
    return {
      ...result,
      events: result.stdout.split(/\r?\n/).filter((line) =>
        line.startsWith('EVENT ')
      ),
    };
  };
}

test('parallel groups retain runtime context and finish before the next batch', async (t) => {
  const source = (aspect: string, other: string) => `
import * as assert from 'node:assert';
import {${aspect}Started, ${other}Started} from '../../support.ts';
variables(async (vars) => {
  await delay(0);
  assert.strictEqual(variable('example'), vars.example);
  assert.strictEqual(Context.currentAspect, '${aspect}');
  return {example: 'derived-${aspect}'};
});
task('run', async () => {
  ${aspect}Started.resolve();
  await ${other}Started.promise;
  await new Promise((resolve) => setTimeout(() => {
    assert.strictEqual(Context.currentAspect, '${aspect}');
    assert.strictEqual(Context.currentTask, '${aspect} | run');
    assert.strictEqual(variable('example'), 'derived-${aspect}');
    resolve();
  }, 0));
  console.log('EVENT ${aspect} task');
  await Context.informChanged('fixture', 'reload');
});
handler('reload', async () => {
  await delay(0);
  assert.strictEqual(Context.currentTask, '${aspect} | reload');
  assert.strictEqual(variable('example'), 'derived-${aspect}');
  console.log('EVENT ${aspect} handler');
});
`;
  const run = await project(t, {
    dotfiles: source('dotfiles', 'meta'),
    meta: source('meta', 'dotfiles'),
    node:
      "task('next batch', async () => { console.log('EVENT next batch'); });",
  });

  const result = await run('--parallel');
  assert.strictEqual(result.status, 0, result.stderr);
  assert.deepStrictEqual(result.events.slice(0, 4).sort(), [
    'EVENT dotfiles handler',
    'EVENT dotfiles task',
    'EVENT meta handler',
    'EVENT meta task',
  ]);
  assert.strictEqual(result.events[4], 'EVENT next batch');
  assert.match(result.stderr, /Summary: changed=2 failed=0/);
});

test('failure drains active tasks and stops further tasks, handlers and batches', async (t) => {
  const run = await project(t, {
    dotfiles: `
import {metaStarted} from '../../support.ts';
task('fail', async () => {
  await metaStarted.promise;
  throw new Error('expected failure');
});
task('not started', async () => { console.log('EVENT unwanted dotfiles task'); });
`,
    meta: `
import {metaStarted} from '../../support.ts';
task('active', async () => {
  metaStarted.resolve();
  await delay(100);
  console.log('EVENT active finished');
  await Context.informChanged('active finished', 'reload');
});
task('not started', async () => { console.log('EVENT unwanted meta task'); });
handler('reload', async () => { console.log('EVENT unwanted handler'); });
`,
    node:
      "task('not started', async () => { console.log('EVENT unwanted batch'); });",
  });

  const result = await run('--parallel');
  assert.strictEqual(result.status, 1, result.stderr);
  assert.deepStrictEqual(result.events, ['EVENT active finished']);
  assert.match(result.stderr, /task `dotfiles \| fail` failed/);
  assert.match(result.stderr, /Summary: changed=1 failed=1/);
  assert.ok(
    result.stderr.indexOf('Changed: active finished') <
      result.stderr.indexOf('Summary:'),
  );
});

for (const kind of ['task', 'handler']) {
  test(`${kind} failure stops a peer whose logging resumes during rejection propagation`, async (t) => {
    const run = await project(t, {
      dotfiles: `
import {log} from '../../fig/console.ts';
const logging = Promise.withResolvers<void>();
const failed = Promise.withResolvers<void>();
const execute = Context.execute.bind(Context);
Context.execute = (scope, callback) => {
  const promise = execute(scope, callback);
  if (scope.task === 'dotfiles | fail') {
    // Observe rejection without wrapping the promise returned to the runner.
    promise.catch(() => failed.resolve());
  }
  return promise;
};
const notice = log.notice;
log.notice = async (message) => {
  if (message === '${
    kind === 'task' ? 'Task' : 'Handler'
  }: meta | not started') {
    logging.resolve();
    await failed.promise;
    // Let the original worker-level failure observer run before logging ends.
    // Additional async wrappers must not postpone cancellation past this point.
    await Promise.resolve();
  } else {
    await notice(message);
  }
};
${
  kind === 'handler'
    ? "task('notify', async () => { await Context.informChanged('fixture', 'fail'); });"
    : ''
}
${kind}('fail', async () => {
  await logging.promise;
  throw new Error('expected failure');
});
`,
      meta: `
${
  kind === 'handler'
    ? "task('notify', async () => { await Context.informChanged('fixture', 'not started'); });"
    : ''
}
${kind}('not started', async () => { console.log('EVENT unwanted peer'); });
`,
      node:
        "task('not started', async () => { console.log('EVENT unwanted batch'); });",
    });

    const result = await run('--parallel');
    assert.strictEqual(result.status, 1, result.stderr);
    assert.deepStrictEqual(result.events, []);
    assert.match(result.stderr, /task `dotfiles \| fail` failed/);
    assert.match(result.stderr, /failed=1/);
  });
}

test('derivation failure also drains active siblings before exiting', async (t) => {
  const run = await project(t, {
    dotfiles: `
import {metaStarted} from '../../support.ts';
variables(async () => {
  await metaStarted.promise;
  throw new Error('derivation failed');
});
task('not started', async () => { console.log('EVENT unwanted task'); });
`,
    meta: `
import {metaStarted} from '../../support.ts';
task('active', async () => {
  metaStarted.resolve();
  await delay(100);
  console.log('EVENT active finished');
});
task('not started', async () => { console.log('EVENT unwanted task'); });
`,
    node:
      "task('not started', async () => { console.log('EVENT unwanted batch'); });",
  });

  const result = await run('--parallel');
  assert.strictEqual(result.status, 1, result.stderr);
  assert.deepStrictEqual(result.events, ['EVENT active finished']);
  assert.match(result.stderr, /derivation failed/);
});

test('--start-at-task serializes parallel groups and skips earlier tasks', async (t) => {
  const run = await project(t, {
    dotfiles: `
variables(async () => { await delay(30); return {}; });
task('before target', async () => { console.log('EVENT unwanted dotfiles task'); });
`,
    meta: `
task('before target', async () => { console.log('EVENT unwanted meta task'); });
task('target', async () => { console.log('EVENT target'); });
task('after target', async () => { console.log('EVENT after target'); });
`,
    node:
      "task('next batch', async () => { console.log('EVENT next batch'); });",
  });

  const result = await run('--parallel', '--start-at-task', 'meta | target');
  assert.strictEqual(result.status, 0, result.stderr);
  assert.deepStrictEqual(result.events, [
    'EVENT target',
    'EVENT after target',
    'EVENT next batch',
  ]);
});

test('resolves @wincent/fig imports without node_modules via registerHooks', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'fig-hooks-test-'));
  t.after(() => rm(directory, {recursive: true, force: true}));
  await cp(join(root, 'fig'), join(directory, 'fig'), {
    recursive: true,
    filter: (source) => basename(source) !== '__tests__',
  });
  await mkdir(join(directory, 'home'));
  await writeFile(join(directory, 'package.json'), '{"type":"module"}');
  const platform = {aspects: ['sample']};
  await writeFile(
    join(directory, 'fig.config.ts'),
    `export default ${
      JSON.stringify({
        platforms: {darwin: platform, linux: platform},
        variables: {greeting: 'hello'},
      })
    };`,
  );

  const aspectDir = join(directory, 'aspects', 'sample');
  await mkdir(aspectDir, {recursive: true});
  await writeFile(
    join(aspectDir, 'aspect.json'),
    JSON.stringify({description: 'Hook resolution fixture'}),
  );
  await writeFile(
    join(aspectDir, 'index.ts'),
    `
import {createConditions, task, variable} from '@wincent/fig';
import Context from '@wincent/fig/Context.ts';

const {when} = createConditions({always: () => true});

task('check', when('always'), async () => {
  console.log('EVENT ' + variable.string('greeting') + ' ' + Context.currentAspect);
});
`,
  );

  const {stdout, stderr} = await exec(
    process.execPath,
    [join(directory, 'fig/main.mts')],
    {
      cwd: directory,
      env: {...process.env, HOME: join(directory, 'home')},
    },
  );
  const events = stdout
    .split('\n')
    .filter((line) => line.startsWith('EVENT '));
  assert.deepStrictEqual(events, ['EVENT hello sample'], stderr);
});

test('applies overlays from --overlays, ~/.config/fig/config.json, and respects --no-overlays', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'fig-overlay-base-'));
  const overlay = await mkdtemp(join(tmpdir(), 'fig-overlay-extra-'));
  t.after(() =>
    Promise.all([
      rm(base, {recursive: true, force: true}),
      rm(overlay, {recursive: true, force: true}),
    ])
  );

  await cp(join(root, 'fig'), join(base, 'fig'), {
    recursive: true,
    filter: (source) => basename(source) !== '__tests__',
  });
  const home = join(base, 'home');
  await mkdir(home);
  await writeFile(join(base, 'package.json'), '{"type":"module"}');
  const platform = {aspects: ['dotfiles']};
  await writeFile(
    join(base, 'fig.config.ts'),
    `export default ${
      JSON.stringify({platforms: {darwin: platform, linux: platform}})
    };`,
  );

  // Base aspect defines .zshrc and .npmrc.
  await mkdir(join(base, 'aspects/dotfiles/files'), {recursive: true});
  await writeFile(
    join(base, 'aspects/dotfiles/aspect.json'),
    JSON.stringify({
      description: 'Base dotfiles',
      variables: {files: ['.zshrc', '.npmrc']},
    }),
  );
  await writeFile(join(base, 'aspects/dotfiles/files/.zshrc'), 'base zshrc');
  await writeFile(join(base, 'aspects/dotfiles/files/.npmrc'), 'base npmrc');
  await writeFile(
    join(base, 'aspects/dotfiles/index.ts'),
    `
import {fs, resource, task, variable} from '@wincent/fig';

task('report files', async () => {
  for (const name of variable.paths('files')) {
    const resolved = resource.file(name);
    const contents = await fs.promises.readFile(resolved, 'utf8');
    console.log('EVENT ' + name + '=' + contents);
  }
});
`,
  );

  // Overlay adds .zshrc.local and shadows .npmrc.
  await mkdir(join(overlay, 'aspects/dotfiles/files'), {recursive: true});
  await writeFile(
    join(overlay, 'aspects/dotfiles/aspect.json'),
    JSON.stringify({
      variables: {files: ['.zshrc.local', '.npmrc']},
    }),
  );
  await writeFile(
    join(overlay, 'aspects/dotfiles/files/.zshrc.local'),
    'corp zshrc',
  );
  await writeFile(
    join(overlay, 'aspects/dotfiles/files/.npmrc'),
    'corp npmrc',
  );

  const runFig = async (...args: Array<string>) => {
    const {stdout, stderr} = await exec(
      process.execPath,
      [join(base, 'fig/main.mts'), ...args],
      {
        cwd: base,
        env: {...process.env, HOME: home, XDG_CONFIG_HOME: ''},
      },
    );
    return {
      events: stdout.split('\n').filter((line) => line.startsWith('EVENT ')),
      stderr,
    };
  };

  // 1. No overlays configured -> base only.
  const baseOnly = await runFig();
  assert.deepStrictEqual(
    baseOnly.events,
    ['EVENT .zshrc=base zshrc', 'EVENT .npmrc=base npmrc'],
    baseOnly.stderr,
  );

  // 2. Explicit --overlays=... -> adds .zshrc.local and shadows .npmrc.
  const cliOverlay = await runFig(`--overlays=${overlay}`);
  assert.deepStrictEqual(
    cliOverlay.events,
    [
      'EVENT .zshrc=base zshrc',
      'EVENT .npmrc=corp npmrc',
      'EVENT .zshrc.local=corp zshrc',
    ],
    cliOverlay.stderr,
  );

  // 3. Persistent ~/.config/fig/config.json -> applies automatically.
  await mkdir(join(home, '.config/fig'), {recursive: true});
  await writeFile(
    join(home, '.config/fig/config.json'),
    JSON.stringify({overlays: [overlay]}),
  );
  const configOverlay = await runFig();
  assert.deepStrictEqual(
    configOverlay.events,
    [
      'EVENT .zshrc=base zshrc',
      'EVENT .npmrc=corp npmrc',
      'EVENT .zshrc.local=corp zshrc',
    ],
    configOverlay.stderr,
  );

  // 4. --no-overlays overrides ~/.config/fig/config.json.
  const disabled = await runFig('--no-overlays');
  assert.deepStrictEqual(
    disabled.events,
    ['EVENT .zshrc=base zshrc', 'EVENT .npmrc=base npmrc'],
    disabled.stderr,
  );
});

test('merges overlay variables.ts, aspect index.ts tasks/variables, and resource.allFiles()', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'fig-overlay-code-base-'));
  const overlay = await mkdtemp(join(tmpdir(), 'fig-overlay-code-extra-'));
  t.after(() =>
    Promise.all([
      rm(base, {recursive: true, force: true}),
      rm(overlay, {recursive: true, force: true}),
    ])
  );

  await cp(join(root, 'fig'), join(base, 'fig'), {
    recursive: true,
    filter: (source) => basename(source) !== '__tests__',
  });
  const home = join(base, 'home');
  await mkdir(home);
  await writeFile(join(base, 'package.json'), '{"type":"module"}');
  const platform = {aspects: ['dotfiles']};
  await writeFile(
    join(base, 'fig.config.ts'),
    `export default ${
      JSON.stringify({platforms: {darwin: platform, linux: platform}})
    };`,
  );
  await writeFile(
    join(base, 'variables.ts'),
    `export default {env: 'base', baseOnly: 'yes'};`,
  );
  await writeFile(
    join(overlay, 'variables.ts'),
    `export default {env: 'work', overlayOnly: 'corp'};`,
  );

  await mkdir(join(base, 'aspects/dotfiles/files'), {recursive: true});
  await writeFile(
    join(base, 'aspects/dotfiles/aspect.json'),
    JSON.stringify({description: 'Base dotfiles'}),
  );
  await writeFile(
    join(base, 'aspects/dotfiles/files/settings.json'),
    JSON.stringify({theme: 'dark', model: 'base-model'}),
  );
  await writeFile(
    join(base, 'aspects/dotfiles/index.ts'),
    `
import {mergePaths, resource, task, variable, variables} from '@wincent/fig';

variables(async () => {
  const merged = await mergePaths(...resource.allFiles('settings.json'));
  return {
    derivedFromBase: variable.string('env') + ':base',
    settings: JSON.stringify(merged),
  };
});

task('base task', async () => {
  console.log('EVENT base ' + variable.string('derivedFromBase') + ' ' + variable.string('derivedFromOverlay'));
  console.log('EVENT settings ' + variable.string('settings'));
});
`,
  );

  await mkdir(join(overlay, 'aspects/dotfiles/files'), {recursive: true});
  await writeFile(
    join(overlay, 'aspects/dotfiles/files/settings.json'),
    JSON.stringify({model: 'work-model', corp: true}),
  );
  await writeFile(
    join(overlay, 'aspects/dotfiles/index.ts'),
    `
import {task, variable, variables} from '@wincent/fig';

variables(async (vars) => ({
  derivedFromOverlay: String(vars.derivedFromBase) + '+overlay:' + variable.string('overlayOnly'),
}));

task('overlay task', async () => {
  console.log('EVENT overlay ' + variable.string('env') + ' ' + variable.string('baseOnly'));
});
`,
  );

  const {stdout, stderr} = await exec(
    process.execPath,
    [join(base, 'fig/main.mts'), `--overlays=${overlay}`],
    {
      cwd: base,
      env: {...process.env, HOME: home, XDG_CONFIG_HOME: ''},
    },
  );
  const events = stdout
    .split('\n')
    .filter((line) => line.startsWith('EVENT '));
  assert.deepStrictEqual(
    events,
    [
      'EVENT base work:base work:base+overlay:corp',
      'EVENT settings {"theme":"dark","model":"work-model","corp":true}',
      'EVENT overlay work yes',
    ],
    stderr,
  );
});

test('merges overlay fig.config.ts and runs overlay-only aspects', async (t) => {
  const base = await mkdtemp(join(tmpdir(), 'fig-cfg-e2e-base-'));
  const overlay = await mkdtemp(join(tmpdir(), 'fig-cfg-e2e-overlay-'));
  t.after(() =>
    Promise.all([
      rm(base, {recursive: true, force: true}),
      rm(overlay, {recursive: true, force: true}),
    ])
  );

  await cp(join(root, 'fig'), join(base, 'fig'), {
    recursive: true,
    filter: (source) => basename(source) !== '__tests__',
  });
  const home = join(base, 'home');
  await mkdir(home);
  await writeFile(join(base, 'package.json'), '{"type":"module"}');
  const basePlatform = {aspects: ['dotfiles']};
  await writeFile(
    join(base, 'fig.config.ts'),
    `export default ${
      JSON.stringify({
        platforms: {darwin: basePlatform, linux: basePlatform},
        variables: {source: 'base'},
      })
    };`,
  );
  await mkdir(join(base, 'aspects/dotfiles'), {recursive: true});
  await writeFile(
    join(base, 'aspects/dotfiles/aspect.json'),
    JSON.stringify({description: 'Base dotfiles'}),
  );
  await writeFile(
    join(base, 'aspects/dotfiles/index.ts'),
    `import {task} from '@wincent/fig'; task('base', async () => { console.log('EVENT base'); });`,
  );

  // Overlay declares its own overlay-only aspect ("fonts") in fig.config.ts.
  const overlayPlatform = {aspects: ['fonts']};
  await writeFile(
    join(overlay, 'fig.config.ts'),
    `export default ${
      JSON.stringify({
        platforms: {darwin: overlayPlatform, linux: overlayPlatform},
        variables: {source: 'overlay'},
      })
    };`,
  );
  await mkdir(join(overlay, 'aspects/fonts/files'), {recursive: true});
  await writeFile(
    join(overlay, 'aspects/fonts/aspect.json'),
    JSON.stringify({description: 'Private fonts'}),
  );
  await writeFile(join(overlay, 'aspects/fonts/files/Test.ttf'), 'font-bytes');
  await writeFile(
    join(overlay, 'aspects/fonts/index.ts'),
    `
import {resource, task, variable} from '@wincent/fig';
task('install fonts', async () => {
  const names = resource.files('*.ttf').map((f) => f.basename.toString());
  console.log('EVENT fonts ' + variable.string('source') + ' ' + names.join(','));
});
`,
  );

  // Focusing the overlay-only aspect by name on the CLI works.
  const {stdout, stderr} = await exec(
    process.execPath,
    [join(base, 'fig/main.mts'), `--overlays=${overlay}`, 'fonts'],
    {
      cwd: base,
      env: {...process.env, HOME: home, XDG_CONFIG_HOME: ''},
    },
  );
  const events = stdout
    .split('\n')
    .filter((line) => line.startsWith('EVENT '));
  assert.deepStrictEqual(events, ['EVENT fonts overlay Test.ttf'], stderr);
});
