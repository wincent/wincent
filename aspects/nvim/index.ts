import {
  backup,
  command,
  fetch,
  file,
  path,
  resource,
  task,
  variable,
} from '@wincent/fig';

import {is, when} from '../../helpers.ts';

const NEOVIM_VERSION = '0.13.0';
const TREE_SITTER_VERSION = '0.26.8';

task('make directories', async () => {
  // Some overlap with "dotfiles" aspect here.
  await file({path: '~/.backups', state: 'directory'});
  await file({path: '~/.config', state: 'directory'});
  await file({path: '~/.local/state/nvim', recurse: true, state: 'directory'});
  await file({path: '~/.local/state/nvim/backup', state: 'directory'});
  await file({path: '~/.local/state/nvim/shada', state: 'directory'});
  await file({path: '~/.local/state/nvim/swap', state: 'directory'});
  await file({path: '~/.local/state/nvim/undo', state: 'directory'});
  await file({path: '~/.local/state/nvim/view', state: 'directory'});
});

task('clone neovim', when('debian'), async () => {
  await file({path: '~/code', state: 'directory'});

  await command(
    'git',
    [
      'clone',
      '--branch',
      `v${NEOVIM_VERSION}`,
      '--depth',
      '1',
      'https://github.com/neovim/neovim.git',
    ],
    {
      chdir: '~/code',
      creates: '~/code/neovim',
      raw: true,
    },
  );
});

task('build neovim', when('debian'), async () => {
  await command('make', [
    'CMAKE_BUILD_TYPE=Release',
    'CMAKE_INSTALL_PREFIX=/usr/local',
  ], {
    chdir: '~/code/neovim',
    creates: '~/code/neovim/build/bin/nvim',
  });

  await command('make', ['install'], {
    chdir: '~/code/neovim',
    creates: '/usr/local/bin/nvim',
    sudo: true,
  });
});

task('install tree-sitter CLI', when('debian'), async () => {
  const arch = is('arm64') ? 'arm64' : 'x64';
  const url =
    `https://github.com/tree-sitter/tree-sitter/releases/download/v${TREE_SITTER_VERSION}/tree-sitter-linux-${arch}.gz`;

  await fetch({
    dest: path.root.join('vendor/vm/tree-sitter.gz'),
    encoding: null,
    url,
  });

  await command('gunzip', ['-f', path.root.join('vendor/vm/tree-sitter.gz')], {
    creates: path.root.join('vendor/vm/tree-sitter'),
  });

  await file({
    path: '/usr/local/bin/tree-sitter',
    src: path.root.join('vendor/vm/tree-sitter'),
    state: 'file',
    sudo: true,
    mode: '0755',
  });
});

task('move originals to ~/.backups', async () => {
  const files = variable.paths('files');

  for (const src of files) {
    await backup({src});
  }
});

task('create symlinks', async () => {
  // Some overlap with "dotfiles" aspect here.
  const files = variable.paths('files');

  for (const src of files) {
    await file({
      force: true,
      path: path.home.join(src),
      src: resource.file(src),
      state: 'link',
    });
  }
});

const CACHE = path.root.join('.cache/repos');

task('compile Command-T (Lua)', async () => {
  const base = CACHE.join('github/wincent/command-t');

  await command('make', [], {
    chdir: base,
    creates: base.join('lua/wincent/commandt/lib/commandt.so'),
  });
});

task('install Command-T (Lua)', async () => {
  const src = CACHE.join(
    'github/wincent/command-t/lua/wincent/commandt/lib/commandt.so',
  );
  const dest = path.aspect.join(
    'files/.config/nvim/pack/bundle/opt/command-t/lua/wincent/commandt/lib/commandt.so',
  );
  const tmp = path(`${dest}.tmp`);

  // Copy to a temporary path and rename into place: overwriting a Mach-O
  // shared library in place can leave macOS code-signing/AMFI state stale,
  // causing processes that dlopen it to be SIGKILLed.
  await file({
    path: tmp,
    src,
    state: 'file',
  });

  await command('mv', ['-f', tmp, dest], {raw: true});
});

// We'll try several mirrors for each file because historically they've been
// unreliable.
const SPELL_FILE_URLS = {
  'es.utf-8.spl': [
    'https://ftp.nluug.nl/pub/vim/runtime/spell/es.utf-8.spl',
    'https://ftp.fu-berlin.de/pub/unix/editors/vim/runtime/spell/es.utf-8.spl',
    'https://ftp.icm.edu.pl/packages/vim/runtime/spell/es.utf-8.spl',
  ],
  'es.utf-8.sug': [
    'https://ftp.nluug.nl/pub/vim/runtime/spell/es.utf-8.sug',
    'https://ftp.fu-berlin.de/pub/unix/editors/vim/runtime/spell/es.utf-8.sug',
    'https://ftp.icm.edu.pl/packages/vim/runtime/spell/es.utf-8.sug',
  ],
};

const SPELL_FILE_TIMEOUT = 5000;

task('download spell files', async () => {
  const errors: Array<unknown> = [];
  const missing: Array<string> = [];

  for (const [name, urls] of Object.entries(SPELL_FILE_URLS)) {
    let downloaded = false;

    for (const url of urls) {
      try {
        await fetch({
          dest: path('~/.config/nvim/spell').join(name),
          encoding: null, // Spellfiles aren't UTF-8; they are arbitrary binary.
          timeout: SPELL_FILE_TIMEOUT,
          url,
        });

        downloaded = true;
        break;
      } catch (error) {
        errors.push(error);
      }
    }

    if (!downloaded) {
      missing.push(name);
    }
  }

  if (missing.length) {
    throw new AggregateError(
      errors,
      `No mirror could supply: ${missing.join(', ')}`,
    );
  }
});

task('create spell file', async () => {
  const spellfile = resource.file('.config/nvim/spell/en.utf-8.add');

  await command(
    'nvim',
    ['--headless', '-u', 'NONE', '-N', '-c', `mkspell! ${spellfile} | quit`],
    {
      creates: `${spellfile}.spl`,
    },
  );
});

task('update help tags', async () => {
  await command(resource.support('update-help-tags'), []);
});

task('install treesitter parsers', async () => {
  await command(resource.support('install-treesitter-parsers'), []);
});

// added in 1a9f9b9fd and probably not used since...
// pip2 install vim-vint

// For masochist autocompleter
// pip3 install redis
