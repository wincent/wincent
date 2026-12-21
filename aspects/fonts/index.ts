import {command, file, path, resource, task} from '@wincent/fig';

task('create ~/Library/Fonts', async () => {
  await file({
    path: path.home.join('Library/Fonts'),
    state: 'directory',
  });
});

task('install MonoLisa', async () => {
  const files = resource.files('*.ttf');

  const target = path.home.join('Library/Fonts');

  for (const ttf of files) {
    await command('cp', [ttf, target], {
      creates: target.join(ttf.basename),
    });
  }
});
