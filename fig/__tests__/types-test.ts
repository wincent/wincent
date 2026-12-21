import * as assert from 'node:assert';
import {describe, it} from 'node:test';

import {assertAspect as assertAspectConfig} from '../types/Aspect.ts';
import {assertAspect, assertProject} from '../types/Project.ts';

describe('assertAspect()', () => {
  it('accepts valid aspect names', () => {
    assert.doesNotThrow(() => assertAspect('dotfiles'));
    assert.doesNotThrow(() => assertAspect('custom-overlay-aspect'));
  });

  it('rejects empty, non-string, or path-like names', () => {
    assert.throws(() => assertAspect(''));
    assert.throws(() => assertAspect(null));
    assert.throws(() => assertAspect(42));
    assert.throws(() => assertAspect('.'));
    assert.throws(() => assertAspect('..'));
    assert.throws(() => assertAspect('foo/bar'));
    assert.throws(() => assertAspect('foo\\bar'));
  });
});

describe('assertAspectConfig()', () => {
  it('accepts a valid aspect config', () => {
    assert.doesNotThrow(() =>
      assertAspectConfig({
        aliases: ['df'],
        description: 'Installs dotfiles',
        variables: {files: ['.zshrc']},
      })
    );
  });

  it('rejects missing description or excess keys', () => {
    assert.throws(() => assertAspectConfig({}));
    assert.throws(() => assertAspectConfig({description: 'ok', extra: true}));
    assert.throws(() =>
      assertAspectConfig({description: 'ok', aliases: [123]})
    );
    assert.throws(() => assertAspectConfig(null));
    assert.throws(() => assertAspectConfig([]));
  });
});

describe('assertProject()', () => {
  it('accepts a valid project config with arbitrary aspect names', () => {
    assert.doesNotThrow(() =>
      assertProject({
        platforms: {
          'darwin': {
            aspects: ['dotfiles', ['corp', 'vm']],
            variables: {foo: 'bar'},
          },
          'linux.debian': {
            aspects: ['apt'],
          },
        },
        profiles: {
          work: {
            pattern: '/^work/i',
            variables: {env: 'work'},
          },
        },
        variables: {shared: 1},
      })
    );
  });

  it('rejects invalid platforms, missing keys, and excess keys', () => {
    assert.throws(() => assertProject({}));
    assert.throws(() => assertProject({platforms: {}, unknown: true}));
    assert.throws(() =>
      assertProject({platforms: {windows: {aspects: ['dotfiles']}}})
    );
    assert.throws(() => assertProject({platforms: {darwin: {}}}));
    assert.throws(() =>
      assertProject({platforms: {darwin: {aspects: ['../bad']}}})
    );
    assert.throws(() => assertProject({platforms: {}, profiles: {work: {}}}));
  });
});
