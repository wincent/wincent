import * as assert from 'node:assert';

import {assertJSONValue} from './JSONValue.ts';

import type {JSONValue} from './JSONValue.ts';

export type Aspect = string;

export type Platform =
  | 'darwin'
  | 'darwin.arch'
  | 'darwin.debian'
  | 'linux'
  | 'linux.arch'
  | 'linux.debian';

export interface PlatformConfig {
  aspects: Array<Aspect | Array<Aspect>>;
  variables?: {
    [key: string]: JSONValue;
  };
}

export interface ProfileConfig {
  pattern: string;
  variables?: {
    [key: string]: JSONValue;
  };
}

export interface Project {
  platforms: {
    [P in Platform]?: PlatformConfig;
  };
  profiles?: {
    [key: string]: ProfileConfig;
  };
  variables?: {
    [key: string]: JSONValue;
  };
}

export interface PlatformOverlayConfig {
  aspects?: Array<Aspect | Array<Aspect>>;
  variables?: {
    [key: string]: JSONValue;
  };
}

export interface ProjectOverlay {
  platforms?: {
    [P in Platform]?: PlatformOverlayConfig;
  };
  profiles?: {
    [key: string]: ProfileConfig;
  };
  variables?: {
    [key: string]: JSONValue;
  };
}
const ALLOWED_PROJECT_KEYS = new Set(['platforms', 'profiles', 'variables']);
const ALLOWED_PLATFORMS = new Set<string>([
  'darwin',
  'darwin.arch',
  'darwin.debian',
  'linux',
  'linux.arch',
  'linux.debian',
]);
const ALLOWED_PLATFORM_KEYS = new Set(['aspects', 'variables']);
const ALLOWED_PROFILE_KEYS = new Set(['pattern', 'variables']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function assertAspect(value: unknown): asserts value is Aspect {
  assert.ok(
    typeof value === 'string' &&
      value.length > 0 &&
      !value.includes('/') &&
      !value.includes('\\') &&
      value !== '.' &&
      value !== '..',
    `Invalid aspect name: ${String(value)}`,
  );
}

function assertVariablesObject(value: unknown, context: string): void {
  assert.ok(isPlainObject(value), `${context} "variables" must be an object`);
  Object.values(value).forEach(assertJSONValue);
}

function assertPlatformConfig(
  value: unknown,
  name: string,
  {requireAspects}: {requireAspects: boolean},
): void {
  assert.ok(isPlainObject(value), `Platform "${name}" must be an object`);

  if (requireAspects) {
    assert.ok(
      Object.hasOwn(value, 'aspects'),
      `Platform "${name}" is missing required key "aspects"`,
    );
  }

  const excessKeys = Object.keys(value).filter(
    (key) => !ALLOWED_PLATFORM_KEYS.has(key),
  );
  assert.ok(
    !excessKeys.length,
    `Platform "${name}" has unrecognized keys: ${excessKeys.join(', ')}`,
  );

  if (Object.hasOwn(value, 'aspects')) {
    assert.ok(
      Array.isArray(value.aspects),
      `Platform "${name}" "aspects" must be an array`,
    );

    for (const item of value.aspects) {
      if (Array.isArray(item)) {
        item.forEach(assertAspect);
      } else {
        assertAspect(item);
      }
    }
  }

  if (Object.hasOwn(value, 'variables')) {
    assertVariablesObject(value.variables, `Platform "${name}"`);
  }
}

function assertProfileConfig(value: unknown, name: string): void {
  assert.ok(isPlainObject(value), `Profile "${name}" must be an object`);

  assert.ok(
    Object.hasOwn(value, 'pattern'),
    `Profile "${name}" is missing required key "pattern"`,
  );

  const excessKeys = Object.keys(value).filter(
    (key) => !ALLOWED_PROFILE_KEYS.has(key),
  );
  assert.ok(
    !excessKeys.length,
    `Profile "${name}" has unrecognized keys: ${excessKeys.join(', ')}`,
  );

  assert.ok(
    typeof value.pattern === 'string',
    `Profile "${name}" "pattern" must be a string`,
  );

  if (Object.hasOwn(value, 'variables')) {
    assertVariablesObject(value.variables, `Profile "${name}"`);
  }
}

export function assertProjectOverlay(
  json: unknown,
): asserts json is ProjectOverlay {
  assert.ok(isPlainObject(json), 'Project config must be an object');

  const excessKeys = Object.keys(json).filter(
    (key) => !ALLOWED_PROJECT_KEYS.has(key),
  );
  assert.ok(
    !excessKeys.length,
    `Project config has unrecognized keys: ${excessKeys.join(', ')}`,
  );

  if (Object.hasOwn(json, 'platforms')) {
    assert.ok(
      isPlainObject(json.platforms),
      'Project config "platforms" must be an object',
    );

    for (const [name, config] of Object.entries(json.platforms)) {
      assert.ok(
        ALLOWED_PLATFORMS.has(name),
        `Project config has unrecognized platform "${name}"`,
      );
      assertPlatformConfig(config, name, {requireAspects: false});
    }
  }

  if (Object.hasOwn(json, 'profiles')) {
    assert.ok(
      isPlainObject(json.profiles),
      'Project config "profiles" must be an object',
    );
    for (const [name, config] of Object.entries(json.profiles)) {
      assertProfileConfig(config, name);
    }
  }

  if (Object.hasOwn(json, 'variables')) {
    assertVariablesObject(json.variables, 'Project config');
  }
}

export function assertProject(json: unknown): asserts json is Project {
  assert.ok(isPlainObject(json), 'Project config must be an object');

  assert.ok(
    Object.hasOwn(json, 'platforms'),
    'Project config is missing required key "platforms"',
  );

  const excessKeys = Object.keys(json).filter(
    (key) => !ALLOWED_PROJECT_KEYS.has(key),
  );
  assert.ok(
    !excessKeys.length,
    `Project config has unrecognized keys: ${excessKeys.join(', ')}`,
  );

  assert.ok(
    isPlainObject(json.platforms),
    'Project config "platforms" must be an object',
  );

  for (const [name, config] of Object.entries(json.platforms)) {
    assert.ok(
      ALLOWED_PLATFORMS.has(name),
      `Project config has unrecognized platform "${name}"`,
    );
    assertPlatformConfig(config, name, {requireAspects: true});
  }

  if (Object.hasOwn(json, 'profiles')) {
    assert.ok(
      isPlainObject(json.profiles),
      'Project config "profiles" must be an object',
    );
    for (const [name, config] of Object.entries(json.profiles)) {
      assertProfileConfig(config, name);
    }
  }

  if (Object.hasOwn(json, 'variables')) {
    assertVariablesObject(json.variables, 'Project config');
  }
}
