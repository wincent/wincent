import {attributes, createConditions, path, stat, variable} from '@wincent/fig';

import type {Condition, ConditionList} from '@wincent/fig';

/**
 * @file
 *
 * Project-local helpers.
 */

type ConditionName =
  | 'arch'
  | 'arm64'
  | 'darwin'
  | 'debian'
  | 'linux'
  | 'personal'
  | 'vm'
  | 'wincent'
  | 'work';

const conditions = createConditions<ConditionName>({
  arch: () => attributes.distribution === 'arch',
  arm64: () => attributes.arch === 'arm64' || attributes.arch === 'aarch64',
  darwin: () => attributes.platform === 'darwin',
  debian: () => attributes.distribution === 'debian',
  linux: () => attributes.platform === 'linux',
  personal: () => variable('profile') === 'personal',
  vm: () => attributes.distribution === 'debian',
  wincent: () => variable('identity') === 'wincent',
  work: () => variable('profile') === 'work',
});

/**
 * Returns `true` if `conditions` apply, which makes it useful in `if`
 * statements and expression contexts.
 *
 * `is()` wraps `when()` (see below), so it inherits its "AND" semantics at the
 * top level, and "OR" semantics for nested arrays of conditions.
 */
export function is(...list: ConditionList<ConditionName>): boolean {
  return conditions.is(...list);
}

/**
 * Returns a function that will return `true` if `conditions` apply, or a string
 * explaining why they do not apply. Mainly intended as a convenience for
 * defining conditional tasks.
 */
export function when(
  ...list: ConditionList<ConditionName>
): () => true | string {
  return conditions.when(...list);
}

/**
 * For use in conjunction with `when()`, inverting the sense of the specified
 * condition.
 */
export function not(
  condition: Condition<ConditionName>,
): Condition<ConditionName> {
  return conditions.not(condition);
}

export async function isDecrypted(pathish: string): Promise<boolean> {
  // If the file exists on disk, it has been decrypted.
  const result = await stat(path(pathish).expand);
  return result !== null && !(result instanceof Error);
}
