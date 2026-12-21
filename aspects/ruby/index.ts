import {command, task} from '@wincent/fig';

import {is} from '../../helpers.ts';

task('install gems', async () => {
  const gems = [];

  if (is('darwin')) {
    gems.push('prefnerd');
  }

  for (const gem of gems) {
    await command('gem', ['install', gem], {
      creates: `/usr/local/bin/${gem}`,
      sudo: true,
    });
  }
});
