import * as assert from 'node:assert';
import {describe, it} from 'node:test';

import UnsupportedValueError from '../UnsupportedValueError.ts';
import createConditions from '../dsl/conditions.ts';

describe('createConditions()', () => {
  const state = {
    arch: false,
    darwin: true,
    debian: false,
    wincent: true,
  };

  const {is, not, when} = createConditions({
    arch: () => state.arch,
    darwin: () => state.darwin,
    debian: () => state.debian,
    wincent: () => state.wincent,
  });

  it('evaluates single and AND-ed conditions with is()', () => {
    assert.strictEqual(is('darwin'), true);
    assert.strictEqual(is('arch'), false);
    assert.strictEqual(is('darwin', 'wincent'), true);
    assert.strictEqual(is('darwin', 'arch'), false);
  });

  it('evaluates OR-ed nested conditions', () => {
    assert.strictEqual(is(['arch', 'darwin']), true);
    assert.strictEqual(is(['arch', 'debian']), false);
    assert.strictEqual(is(['arch', 'darwin'], 'wincent'), true);
  });

  it('inverts conditions with not() including double negation', () => {
    assert.strictEqual(is(not('arch')), true);
    assert.strictEqual(is(not('darwin')), false);
    assert.strictEqual(is(not(not('darwin'))), true);
  });

  it('returns true or a descriptive string from when()', () => {
    assert.strictEqual(when('darwin', 'wincent')(), true);
    assert.strictEqual(
      when(['arch', 'debian'], 'wincent')(),
      'unsatisfied condition: (arch OR debian) AND (wincent)',
    );
    assert.strictEqual(
      when(not('darwin'))(),
      'unsatisfied condition: (NOT darwin)',
    );
  });

  it('evaluates predicates lazily', () => {
    const predicate = when('arch');
    assert.strictEqual(predicate(), 'unsatisfied condition: (arch)');
    state.arch = true;
    try {
      assert.strictEqual(predicate(), true);
    } finally {
      state.arch = false;
    }
  });

  it('throws UnsupportedValueError for unknown condition names', () => {
    assert.throws(
      () => is('unknown' as 'darwin'),
      UnsupportedValueError,
    );
  });
});
