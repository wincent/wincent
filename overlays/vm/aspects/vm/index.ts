import {
  command,
  fetch,
  file,
  handler,
  path,
  resource,
  task,
  template,
  variable,
} from '@wincent/fig';

import {is} from '../../../../helpers.ts';

const STYLUA_VERSION = '2.7.0';
const TMUX_VERSION = '3.6a';

function prependPath(dir: string) {
  const expanded = path(dir).expand.toString();
  if (!process.env.PATH?.includes(expanded)) {
    process.env.PATH = `${expanded}:${process.env.PATH}`;
  }
}

task('create directories', async () => {
  await file({path: '~/.zshenv.d', state: 'directory'});
});

task('fill templates', async () => {
  const templates = variable.paths('templates');

  for (const src of templates) {
    await template({
      path: path.home.join(src.strip('.erb')),
      src: resource.template(src),
    });
  }
});

task('configure sshd', async () => {
  await file({
    notify: 'restart ssh',
    path: '/etc/ssh/sshd_config.d/sandbox.conf',
    src: resource.file('etc/ssh/sshd_config.d/sandbox.conf'),
    state: 'file',
    sudo: true,
  });
});

handler('restart ssh', async () => {
  await command('systemctl', ['restart', 'ssh'], {sudo: true});
});

task('download rustup installer', async () => {
  await fetch({
    dest: 'vendor/vm/rustup-init.sh',
    mode: '0755',
    url: 'https://sh.rustup.rs',
  });
});

task('install Rust via rustup', async () => {
  await command('vendor/vm/rustup-init.sh', ['-y', '--no-modify-path'], {
    creates: '~/.cargo/bin/rustup',
  });
  prependPath('~/.cargo/bin');
});

task('download dprint installer', async () => {
  await fetch({
    dest: 'vendor/vm/install-fmt.sh',
    mode: '0755',
    url: 'https://dprint.dev/install.sh',
  });
});

task('install dprint', async () => {
  await command('vendor/vm/install-fmt.sh', [], {
    creates: '~/.dprint/bin/dprint',
  });
  prependPath('~/.dprint/bin');
});

task('install stylua', async () => {
  const arch = is('arm64') ? 'aarch64' : 'x86_64';
  const url =
    `https://github.com/JohnnyMorganz/StyLua/releases/download/v${STYLUA_VERSION}/stylua-linux-${arch}.zip`;

  await fetch({
    dest: path.root.join('vendor/vm/stylua.zip'),
    encoding: null,
    url,
  });

  await command(
    'unzip',
    [
      '-o',
      path.root.join('vendor/vm/stylua.zip'),
      '-d',
      path.root.join('vendor/vm'),
    ],
    {
      creates: path.root.join('vendor/vm/stylua'),
    },
  );

  await file({
    mode: '0755',
    path: '/usr/local/bin/stylua',
    src: path.root.join('vendor/vm/stylua'),
    state: 'file',
    sudo: true,
  });
});

task('clone tmux', async () => {
  await file({path: '~/code', state: 'directory'});

  await command(
    'git',
    [
      'clone',
      '--branch',
      TMUX_VERSION,
      '--depth',
      '1',
      'https://github.com/tmux/tmux.git',
    ],
    {
      chdir: '~/code',
      creates: '~/code/tmux',
      raw: true,
    },
  );
});

task('build tmux', async () => {
  await command('sh', ['autogen.sh'], {
    chdir: '~/code/tmux',
    creates: '~/code/tmux/configure',
  });

  // Don't pass "./configure" here because it will get normalized to
  // "configure" and fail; pass an absolute path instead.
  await command('~/code/tmux/configure', [], {
    chdir: '~/code/tmux',
    creates: '~/code/tmux/Makefile',
  });

  await command('make', [], {
    chdir: '~/code/tmux',
    creates: '~/code/tmux/tmux',
  });

  await command('make', ['install'], {
    chdir: '~/code/tmux',
    creates: '/usr/local/bin/tmux',
    sudo: true,
  });
});
