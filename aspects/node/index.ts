import * as process from 'node:process';

import {command, file, path, resource, skip, task} from '@wincent/fig';
import {when} from '../../helpers.ts';

const NODE_VERSION = '24.22.1';

const n = path.root.join('vendor/n/bin/n');
const bin = path.home.join(`n/bin`);
const npm = bin.join('npm');

task('make ~/n', async () => {
  await file({path: '~/n', state: 'directory'});
});

task('hide ~/n', when('darwin'), async () => {
  await command('chflags', ['hidden', '~/n']);
});

task(`install Node.js v${NODE_VERSION}`, async () => {
  const env = {
    ...process.env,
    N_PREFIX: path.home.join('n'),
  };

  await command(n, [NODE_VERSION], {
    creates: `~/n/n/versions/node/${NODE_VERSION}/bin/node`,
    env,
  });
});

task('install Pi', async () => {
  await command(resource.support('pi/install'), []);
});

task('install global packages', async () => {
  const env = {
    ...process.env,
    N_PREFIX: path.home.join('n'),
    PATH: `${bin}:${process.env.PATH}`,
  };

  const packages: Array<string | [string, string]> = [
    ['typescript', 'rc'],
    'typescript-language-server',
    'neovim',
    'source-map-explorer',
    'vim-language-server',
  ];

  for (const entry of packages) {
    const [name, spec] = typeof entry === 'string' ?
      [entry, entry] :
      [entry[0], entry.join('@')];

    const result = await command(npm, ['ls', '-g', '--json', name], {
      env,
      failedWhen: () => false,
    });

    if (result && result.status === 0) {
      await skip(`package ${name} (already installed)`);
    } else {
      await command(npm, ['install', '-g', spec], {env});
    }
  }
});
