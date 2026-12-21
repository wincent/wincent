import {join, resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

import {log} from './console.ts';
import {existsSync, promises as fs} from './fs.ts';
import merge from './merge.ts';
import {
  type Aspect,
  type AspectOverlay,
  assertAspect,
  assertAspectOverlay,
} from './types/Aspect.ts';

import type {JSONValue} from './types/JSONValue.ts';
import type {Variables} from './types/Variables.ts';

const ADDITIVE_VARIABLE_KEYS = ['files', 'templates'] as const;

async function readRawAspect(directory: string): Promise<unknown> {
  const tsPath = resolve(join(directory, 'aspect.ts'));
  if (existsSync(tsPath)) {
    return (await import(pathToFileURL(tsPath).href)).default;
  }

  const json = await fs.readFile(join(directory, 'aspect.json'), 'utf8');
  return JSON.parse(json);
}

function wrapAssertionError(error: unknown, directory: string): Error {
  if (error instanceof Error) {
    return new Error(`${error.message} in ${directory}`);
  } else {
    return new Error(
      `unknown error ${Object.prototype.toString.call(error)} in ${directory}`,
    );
  }
}

export default async function readAspect(directory: string): Promise<Aspect> {
  await log.debug(`Reading aspect configuration: ${directory}`);

  const aspect = await readRawAspect(directory);

  try {
    assertAspect(aspect);
  } catch (error) {
    throw wrapAssertionError(error, directory);
  }

  return aspect;
}

export async function readAspectOverlay(
  directory: string,
): Promise<AspectOverlay | null> {
  const tsPath = join(directory, 'aspect.ts');
  const jsonPath = join(directory, 'aspect.json');

  if (!existsSync(tsPath) && !existsSync(jsonPath)) {
    return null;
  }

  await log.debug(`Reading aspect overlay configuration: ${directory}`);

  const overlay = await readRawAspect(directory);

  try {
    assertAspectOverlay(overlay);
  } catch (error) {
    throw wrapAssertionError(error, directory);
  }

  return overlay;
}

function isStringArray(value: JSONValue | undefined): value is Array<string> {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
}

export function mergeAspectVariables(
  base: Variables,
  overlay: Variables,
): Variables {
  const merged = merge(base, overlay);

  for (const key of ADDITIVE_VARIABLE_KEYS) {
    const baseValue = base[key];
    const overlayValue = overlay[key];
    if (isStringArray(baseValue) && isStringArray(overlayValue)) {
      merged[key] = [...new Set([...baseValue, ...overlayValue])];
    }
  }

  return merged;
}

export async function readMergedAspect(
  roots: ReadonlyArray<string>,
  aspectName: string,
): Promise<Aspect> {
  let base: Aspect | null = null;
  let description = '';
  let aliases: Array<string> | undefined;
  let variables: Variables = {};

  for (const currentRoot of roots) {
    const directory = join(currentRoot, 'aspects', aspectName);
    const hasManifest = existsSync(join(directory, 'aspect.ts')) ||
      existsSync(join(directory, 'aspect.json'));
    if (!hasManifest) {
      continue;
    }

    if (!base) {
      base = await readAspect(directory);
      description = base.description;
      aliases = base.aliases ? [...base.aliases] : undefined;
      variables = base.variables ? {...base.variables} : {};
    } else {
      const overlay = await readAspectOverlay(directory);
      if (!overlay) {
        continue;
      }

      if (overlay.description !== undefined) {
        description = overlay.description;
      }

      if (overlay.aliases !== undefined) {
        aliases = [...new Set([...(aliases ?? []), ...overlay.aliases])];
      }

      if (overlay.variables !== undefined) {
        variables = mergeAspectVariables(variables, overlay.variables);
      }
    }
  }

  if (!base) {
    throw new Error(
      `No aspect.json or aspect.ts found for aspect "${aspectName}" in any active root`,
    );
  }

  return {
    ...(aliases ? {aliases} : {}),
    description,
    ...(Object.keys(variables).length ? {variables} : {}),
  };
}
