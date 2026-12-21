import * as assert from 'node:assert';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chdir, cwd} from 'node:process';
import {describe, test} from 'node:test';

import Context from '../Context.ts';
import {allFiles, file, files, template} from '../dsl/resource.ts';
import root from '../dsl/root.ts';

import type {Path} from '../path.ts';

function withMeta(callback: () => void) {
  return () => {
    try {
      Context.currentAspect = 'meta';
      callback();
    } finally {
      Context.currentAspect = undefined;
    }
  };
}

const inspect = Symbol.for('nodejs.util.inspect.custom');

describe('file()', () => {
  test(
    'returns a relative path',
    withMeta(() => {
      assert.strictEqual(
        file('example.txt').toString(),
        'aspects/meta/files/example.txt',
      );
    }),
  );

  test(
    'returns a string-like object',
    withMeta(() => {
      const example: any = file('example.txt');

      assert.strictEqual(example instanceof String, true);
      assert.strictEqual(
        Object.prototype.toString.call(example),
        '[object String]',
      );
      assert.strictEqual(example[inspect](), 'aspects/meta/files/example.txt');
    }),
  );

  test(
    'returns a value with a basename property',
    withMeta(() => {
      const example: Path = file('example.txt');

      assert.strictEqual(example.basename.toString(), 'example.txt');
    }),
  );

  test(
    'returns a value with a dirname property',
    withMeta(() => {
      const example: any = file('example.txt');

      assert.strictEqual(example.dirname.toString(), 'aspects/meta/files');
    }),
  );

  test(
    'returns a value with a resolve property',
    withMeta(() => {
      const example: any = file('example.txt');

      assert.strictEqual(
        example.resolve.toString(),
        join(cwd(), 'aspects/meta/files/example.txt'),
      );
    }),
  );

  test(
    'returns a value with a join property',
    withMeta(() => {
      const example: any = file('example.txt');

      // Note that normalization (simplification of ".." components) is
      // automatic.
      assert.strictEqual(
        example.join('..', 'foo').toString(),
        'aspects/meta/files/foo',
      );
    }),
  );

  test(
    'returns a value with chainable helper properties',
    withMeta(() => {
      const example: any = file('example.txt');

      assert.strictEqual(
        example.resolve.dirname.join('other.txt').toString(),
        join(cwd(), 'aspects/meta/files/other.txt'),
      );
    }),
  );
});

describe('files()', () => {
  test(
    'returns relative paths',
    withMeta(() => {
      const previous = cwd();
      try {
        process.chdir('..'); // cd so that glob below can work.
        assert.deepStrictEqual(files('*').map((f) => f.toString()), [
          'aspects/meta/files/example.txt',
        ]);
      } finally {
        chdir(previous);
      }
    }),
  );
});

describe('template()', () => {
  test(
    'returns a relative path',
    withMeta(() => {
      assert.strictEqual(
        template('sample.txt.erb').toString(),
        'aspects/meta/templates/sample.txt.erb',
      );
    }),
  );
});

describe('overlay resolution', () => {
  test('file() and files() resolve overlays top-down and shadow base files', async (t) => {
    const overlay1 = await mkdtemp(join(tmpdir(), 'fig-resource-overlay1-'));
    const overlay2 = await mkdtemp(join(tmpdir(), 'fig-resource-overlay2-'));
    t.after(() =>
      Promise.all([
        rm(overlay1, {recursive: true, force: true}),
        rm(overlay2, {recursive: true, force: true}),
      ])
    );

    const files1 = join(overlay1, 'aspects/meta/files');
    const files2 = join(overlay2, 'aspects/meta/files');
    await mkdir(files1, {recursive: true});
    await mkdir(files2, {recursive: true});
    await writeFile(join(files1, 'example.txt'), 'overlay1 shadow');
    await writeFile(join(files1, 'extra.txt'), 'overlay1 extra');
    await writeFile(join(files2, 'example.txt'), 'overlay2 shadow');

    const previousRoots = [...Context.roots];
    const previousCwd = cwd();
    try {
      chdir(root);
      Context.currentAspect = 'meta';
      Context.roots = [root, overlay1, overlay2];

      // Highest-precedence overlay wins when shadowing.
      assert.strictEqual(
        file('example.txt').toString(),
        join(files2, 'example.txt'),
      );
      // Lower overlay provides files absent from higher overlay.
      assert.strictEqual(
        file('extra.txt').toString(),
        join(files1, 'extra.txt'),
      );
      // Falls back to base relative path when no overlay provides it.
      assert.strictEqual(
        file('missing.txt').toString(),
        'aspects/meta/files/missing.txt',
      );
      // files() unions across roots with higher overlays shadowing lower ones.
      assert.deepStrictEqual(
        files('*.txt').map((f) => f.toString()),
        [join(files2, 'example.txt'), join(files1, 'extra.txt')],
      );
      // allFiles() returns every existing copy in lowest-to-highest order.
      assert.deepStrictEqual(
        allFiles('example.txt').map((f) => f.toString()),
        [
          'aspects/meta/files/example.txt',
          join(files1, 'example.txt'),
          join(files2, 'example.txt'),
        ],
      );
      assert.deepStrictEqual(
        allFiles('extra.txt').map((f) => f.toString()),
        [join(files1, 'extra.txt')],
      );
      assert.deepStrictEqual(allFiles('missing.txt'), []);
    } finally {
      Context.currentAspect = undefined;
      Context.roots = previousRoots;
      chdir(previousCwd);
    }
  });
});
