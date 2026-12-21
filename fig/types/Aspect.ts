import * as assert from 'node:assert';

import {assertJSONValue} from './JSONValue.ts';

import type {JSONValue} from './JSONValue.ts';

export interface Aspect {
  aliases?: Array<string>;
  description: string;
  variables?: {
    [key: string]: JSONValue;
  };
}

export interface AspectOverlay {
  aliases?: Array<string>;
  description?: string;
  variables?: {
    [key: string]: JSONValue;
  };
}

const ALLOWED_KEYS = new Set(['aliases', 'description', 'variables']);

export function assertAspectOverlay(
  json: unknown,
): asserts json is AspectOverlay {
  assert.ok(
    typeof json === 'object' && json !== null && !Array.isArray(json),
    'Aspect config must be an object',
  );

  const excessKeys = Object.keys(json).filter((key) => !ALLOWED_KEYS.has(key));
  assert.ok(
    !excessKeys.length,
    `Aspect config has unrecognized keys: ${excessKeys.join(', ')}`,
  );

  const record = json as Record<string, unknown>;

  if (Object.hasOwn(record, 'description')) {
    assert.ok(
      typeof record.description === 'string',
      'Aspect config "description" must be a string',
    );
  }

  if (Object.hasOwn(record, 'aliases')) {
    assert.ok(
      Array.isArray(record.aliases),
      'Aspect config "aliases" must be an array',
    );
    for (const item of record.aliases) {
      assert.ok(
        typeof item === 'string',
        'Aspect config "aliases" entries must be strings',
      );
    }
  }

  if (Object.hasOwn(record, 'variables')) {
    assert.ok(
      typeof record.variables === 'object' &&
        record.variables !== null &&
        !Array.isArray(record.variables),
      'Aspect config "variables" must be an object',
    );
    Object.values(record.variables).forEach(assertJSONValue);
  }
}

export function assertAspect(json: unknown): asserts json is Aspect {
  assertAspectOverlay(json);
  assert.ok(
    Object.hasOwn(json, 'description'),
    'Aspect config is missing required key "description"',
  );
}
