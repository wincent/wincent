import * as assert from 'node:assert';
import {lstat, mkdir, mkdtemp, rm, symlink, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, it} from 'node:test';

import Context from '../../../Context.ts';
import {LOG_LEVEL} from '../../../console.ts';
import file from '../file.ts';

function withOptions(callback: () => Promise<void>) {
  return async () => {
    Context.options = {
      check: false,
      excluded: new Set(),
      focused: new Set(),
      logLevel: LOG_LEVEL.ERROR,
      overlays: [],
      parallel: false,
      startAt: {found: false, literal: ''},
      step: false,
    };
    await callback();
  };
}

describe('file({state: "directory", force: true})', () => {
  it(
    'replaces an existing symlink with a real directory',
    withOptions(async () => {
      const dir = await mkdtemp(join(tmpdir(), 'fig-file-op-'));
      try {
        const realTarget = join(dir, 'target-dir');
        const linkPath = join(dir, 'git');
        await mkdir(realTarget);
        await symlink(realTarget, linkPath);

        const result = await file({
          force: true,
          path: linkPath,
          state: 'directory',
        });

        assert.strictEqual(result, 'changed');
        const stats = await lstat(linkPath);
        assert.strictEqual(stats.isDirectory(), true);
        assert.strictEqual(stats.isSymbolicLink(), false);
      } finally {
        await rm(dir, {recursive: true, force: true});
      }
    }),
  );

  it(
    'replaces an existing file with a real directory',
    withOptions(async () => {
      const dir = await mkdtemp(join(tmpdir(), 'fig-file-op-'));
      try {
        const filePath = join(dir, 'item');
        await writeFile(filePath, 'hello');

        const result = await file({
          force: true,
          path: filePath,
          state: 'directory',
        });

        assert.strictEqual(result, 'changed');
        const stats = await lstat(filePath);
        assert.strictEqual(stats.isDirectory(), true);
      } finally {
        await rm(dir, {recursive: true, force: true});
      }
    }),
  );

  it(
    'refuses to replace a symlink without force',
    withOptions(async () => {
      const dir = await mkdtemp(join(tmpdir(), 'fig-file-op-'));
      try {
        const realTarget = join(dir, 'target-dir');
        const linkPath = join(dir, 'git');
        await mkdir(realTarget);
        await symlink(realTarget, linkPath);

        await assert.rejects(
          () => file({path: linkPath, state: 'directory'}),
          /Cannot replace symbolic link .* without 'force'/,
        );
      } finally {
        await rm(dir, {recursive: true, force: true});
      }
    }),
  );
});
