import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

import {log} from './console.ts';
import {existsSync} from './fs.ts';
import merge from './merge.ts';
import {
  type Aspect,
  type Platform,
  type PlatformConfig,
  type ProfileConfig,
  type Project,
  type ProjectOverlay,
  assertProject,
  assertProjectOverlay,
} from './types/Project.ts';

function wrapError(error: unknown, directory: string): Error {
  if (error instanceof Error) {
    return new Error(`${error.message} in ${directory}`);
  } else {
    return new Error(
      `unknown error ${Object.prototype.toString.call(error)} in ${directory}`,
    );
  }
}

export default async function readConfig(directory: string): Promise<Project> {
  await log.debug(`Reading project configuration: ${directory}`);

  const mod = resolve(join(directory, 'fig.config.ts'));
  const project = (await import(pathToFileURL(mod).href)).default;

  try {
    assertProject(project);
  } catch (error) {
    throw wrapError(error, directory);
  }

  return project;
}

export async function readConfigOverlay(
  directory: string,
): Promise<ProjectOverlay | null> {
  const mod = resolve(join(directory, 'fig.config.ts'));
  if (!existsSync(mod)) {
    return null;
  }

  await log.debug(`Reading overlay project configuration: ${directory}`);

  const project = (await import(pathToFileURL(mod).href)).default;

  try {
    assertProjectOverlay(project);
  } catch (error) {
    throw wrapError(error, directory);
  }

  return project;
}

function mergeAspectLists(
  base: Array<Aspect | Array<Aspect>>,
  extra: Array<Aspect | Array<Aspect>>,
): Array<Aspect | Array<Aspect>> {
  const seen = new Set<Aspect>(base.flat());
  const result: Array<Aspect | Array<Aspect>> = [...base];

  for (const item of extra) {
    if (Array.isArray(item)) {
      const filtered = item.filter((aspect) => {
        if (seen.has(aspect)) {
          return false;
        }
        seen.add(aspect);
        return true;
      });
      if (filtered.length) {
        result.push(filtered);
      }
    } else if (!seen.has(item)) {
      seen.add(item);
      result.push(item);
    }
  }

  return result;
}

export function mergeProjects(
  base: Project,
  overlay: ProjectOverlay,
): Project {
  const platforms: {[P in Platform]?: PlatformConfig} = {...base.platforms};

  if (overlay.platforms) {
    for (const [key, overlayPlatform] of Object.entries(overlay.platforms)) {
      const platform = key as Platform;
      if (!overlayPlatform) {
        continue;
      }
      const existing = platforms[platform];
      if (!existing) {
        platforms[platform] = {
          aspects: overlayPlatform.aspects ? [...overlayPlatform.aspects] : [],
          ...(overlayPlatform.variables
            ? {variables: {...overlayPlatform.variables}}
            : {}),
        };
      } else {
        const mergedAspects = overlayPlatform.aspects
          ? mergeAspectLists(existing.aspects, overlayPlatform.aspects)
          : [...existing.aspects];
        const mergedVariables = existing.variables || overlayPlatform.variables
          ? merge(existing.variables ?? {}, overlayPlatform.variables ?? {})
          : undefined;

        platforms[platform] = {
          aspects: mergedAspects,
          ...(mergedVariables ? {variables: mergedVariables} : {}),
        };
      }
    }
  }

  let profiles: {[key: string]: ProfileConfig} | undefined = base.profiles
    ? {...base.profiles}
    : undefined;

  if (overlay.profiles) {
    profiles = {...(profiles ?? {})};
    for (const [name, overlayProfile] of Object.entries(overlay.profiles)) {
      const existing = profiles[name];
      if (!existing) {
        profiles[name] = {...overlayProfile};
      } else {
        const mergedVariables = existing.variables || overlayProfile.variables
          ? merge(existing.variables ?? {}, overlayProfile.variables ?? {})
          : undefined;
        profiles[name] = {
          pattern: overlayProfile.pattern,
          ...(mergedVariables ? {variables: mergedVariables} : {}),
        };
      }
    }
  }

  const variables = base.variables || overlay.variables
    ? merge(base.variables ?? {}, overlay.variables ?? {})
    : undefined;

  return {
    platforms,
    ...(profiles ? {profiles} : {}),
    ...(variables ? {variables} : {}),
  };
}

export async function readMergedConfig(
  roots: ReadonlyArray<string>,
): Promise<Project> {
  const [baseRoot, ...overlayRoots] = roots;
  let project = await readConfig(baseRoot);

  for (const overlayRoot of overlayRoots) {
    const overlay = await readConfigOverlay(overlayRoot);
    if (overlay) {
      project = mergeProjects(project, overlay);
    }
  }

  return project;
}
