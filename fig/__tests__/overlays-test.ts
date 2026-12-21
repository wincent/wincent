import * as assert from 'node:assert';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {homedir, tmpdir} from 'node:os';
import {join} from 'node:path';
import {describe, it} from 'node:test';

import {mergeAspectVariables, readMergedAspect} from '../readAspect.ts';
import {mergeProjects, readMergedConfig} from '../readConfig.ts';
import readUserConfig from '../readUserConfig.ts';

describe('readUserConfig()', () => {
  it('returns empty overlays when the config file does not exist', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'fig-user-config-'));
    t.after(() => rm(dir, {recursive: true, force: true}));

    const config = await readUserConfig(join(dir, 'missing.json'));
    assert.deepStrictEqual(config, {overlays: []});
  });

  it('reads and expands overlay paths', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'fig-user-config-'));
    t.after(() => rm(dir, {recursive: true, force: true}));

    const configPath = join(dir, 'config.json');
    await writeFile(
      configPath,
      JSON.stringify({overlays: ['~/dd/wincent', '/tmp/overlay']}),
    );

    const config = await readUserConfig(configPath);
    assert.deepStrictEqual(config, {
      overlays: [join(homedir(), 'dd/wincent'), '/tmp/overlay'],
    });
  });

  it('rejects invalid JSON, unknown keys, and bad overlay values', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'fig-user-config-'));
    t.after(() => rm(dir, {recursive: true, force: true}));

    const badJson = join(dir, 'bad.json');
    await writeFile(badJson, '{not json');
    await assert.rejects(() => readUserConfig(badJson), /Invalid JSON/);

    const extraKey = join(dir, 'extra.json');
    await writeFile(extraKey, JSON.stringify({overlays: [], bogus: true}));
    await assert.rejects(
      () => readUserConfig(extraKey),
      /Unrecognized key\(s\)/,
    );

    const badEntries = join(dir, 'entries.json');
    await writeFile(badEntries, JSON.stringify({overlays: ['']}));
    await assert.rejects(
      () => readUserConfig(badEntries),
      /non-empty strings/,
    );
  });
});

describe('mergeAspectVariables()', () => {
  it('unions and deduplicates files and templates while merging other variables', () => {
    const merged = mergeAspectVariables(
      {
        files: ['.zshrc', '.npmrc'],
        templates: ['.config/git/config.erb'],
        otherList: ['a', 'b'],
        nested: {a: 1, b: 2},
      },
      {
        files: ['.npmrc', '.zshrc.local'],
        templates: ['.config/git/config.erb', '.work.erb'],
        otherList: ['c'],
        nested: {b: 3, c: 4},
      },
    );

    assert.deepStrictEqual(merged, {
      files: ['.zshrc', '.npmrc', '.zshrc.local'],
      templates: ['.config/git/config.erb', '.work.erb'],
      otherList: ['c'],
      nested: {a: 1, b: 3, c: 4},
    });
  });
});

describe('readMergedAspect()', () => {
  it('merges partial overlay aspect.json files across roots', async (t) => {
    const base = await mkdtemp(join(tmpdir(), 'fig-aspect-base-'));
    const overlay1 = await mkdtemp(join(tmpdir(), 'fig-aspect-overlay1-'));
    const overlay2 = await mkdtemp(join(tmpdir(), 'fig-aspect-overlay2-'));
    t.after(() =>
      Promise.all([
        rm(base, {recursive: true, force: true}),
        rm(overlay1, {recursive: true, force: true}),
        rm(overlay2, {recursive: true, force: true}),
      ])
    );

    await mkdir(join(base, 'aspects/dotfiles'), {recursive: true});
    await writeFile(
      join(base, 'aspects/dotfiles/aspect.json'),
      JSON.stringify({
        description: 'Base dotfiles',
        variables: {
          files: ['.zshrc', '.npmrc'],
          greeting: 'base',
        },
      }),
    );

    // Overlay 1 omits `description` and adds `.zshrc.local`.
    await mkdir(join(overlay1, 'aspects/dotfiles'), {recursive: true});
    await writeFile(
      join(overlay1, 'aspects/dotfiles/aspect.json'),
      JSON.stringify({
        variables: {
          files: ['.zshrc.local'],
          greeting: 'overlay1',
        },
      }),
    );

    // Overlay 2 has no `dotfiles` directory at all (should be skipped cleanly).

    const merged = await readMergedAspect(
      [base, overlay1, overlay2],
      'dotfiles',
    );
    assert.deepStrictEqual(merged, {
      description: 'Base dotfiles',
      variables: {
        files: ['.zshrc', '.npmrc', '.zshrc.local'],
        greeting: 'overlay1',
      },
    });
  });

  it('reads an overlay-only aspect absent from the base root', async (t) => {
    const base = await mkdtemp(join(tmpdir(), 'fig-aspect-base-'));
    const overlay = await mkdtemp(join(tmpdir(), 'fig-aspect-only-'));
    t.after(() =>
      Promise.all([
        rm(base, {recursive: true, force: true}),
        rm(overlay, {recursive: true, force: true}),
      ])
    );

    await mkdir(join(overlay, 'aspects/fonts'), {recursive: true});
    await writeFile(
      join(overlay, 'aspects/fonts/aspect.json'),
      JSON.stringify({description: 'Installs private fonts'}),
    );

    const merged = await readMergedAspect([base, overlay], 'fonts');
    assert.deepStrictEqual(merged, {
      description: 'Installs private fonts',
    });
  });
});

describe('mergeProjects() / readMergedConfig()', () => {
  it('appends new platform aspects without duplicating existing ones and merges profiles/variables', () => {
    const merged = mergeProjects(
      {
        platforms: {
          darwin: {
            aspects: ['dotfiles', ['node', 'nvim']],
            variables: {a: 1, shared: 'base'},
          },
        },
        profiles: {
          personal: {pattern: '/^home/', variables: {role: 'personal'}},
        },
        variables: {global: 'base', keep: true},
      },
      {
        platforms: {
          darwin: {
            aspects: ['dotfiles', 'fonts', ['nvim', 'corp']],
            variables: {shared: 'overlay', b: 2},
          },
          linux: {
            aspects: ['vm'],
          },
        },
        profiles: {
          work: {pattern: '/^corp/', variables: {role: 'work'}},
        },
        variables: {global: 'overlay'},
      },
    );

    assert.deepStrictEqual(merged, {
      platforms: {
        darwin: {
          aspects: ['dotfiles', ['node', 'nvim'], 'fonts', ['corp']],
          variables: {a: 1, shared: 'overlay', b: 2},
        },
        linux: {
          aspects: ['vm'],
        },
      },
      profiles: {
        personal: {pattern: '/^home/', variables: {role: 'personal'}},
        work: {pattern: '/^corp/', variables: {role: 'work'}},
      },
      variables: {global: 'overlay', keep: true},
    });
  });

  it('merges fig.config.ts files across roots and skips overlays without one', async (t) => {
    const base = await mkdtemp(join(tmpdir(), 'fig-cfg-base-'));
    const overlay1 = await mkdtemp(join(tmpdir(), 'fig-cfg-o1-'));
    const overlay2 = await mkdtemp(join(tmpdir(), 'fig-cfg-o2-'));
    t.after(() =>
      Promise.all([
        rm(base, {recursive: true, force: true}),
        rm(overlay1, {recursive: true, force: true}),
        rm(overlay2, {recursive: true, force: true}),
      ])
    );

    await writeFile(
      join(base, 'fig.config.ts'),
      `export default { platforms: { darwin: { aspects: ['dotfiles'] } }, variables: { from: 'base' } };`,
    );
    // overlay1 has no fig.config.ts
    await writeFile(
      join(overlay2, 'fig.config.ts'),
      `export default { platforms: { darwin: { aspects: ['fonts'] } }, variables: { from: 'overlay2' } };`,
    );

    const merged = await readMergedConfig([base, overlay1, overlay2]);
    assert.deepStrictEqual(merged, {
      platforms: {
        darwin: {
          aspects: ['dotfiles', 'fonts'],
        },
      },
      variables: {from: 'overlay2'},
    });
  });
});
