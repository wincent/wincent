import {file, task} from '@wincent/fig';

import {when} from '../../helpers.ts';

task('create ~/Backups', when('wincent', 'personal'), async () => {
  await file({path: '~/Backups', state: 'directory'});
});
