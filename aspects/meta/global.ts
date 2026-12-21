import {file, root, task} from '@wincent/fig';

task('set repo permissions', async () => {
  await file({
    mode: '0700',
    path: root,
    state: 'directory',
  });
});
