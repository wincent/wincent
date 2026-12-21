import {command, fail, fetch, log, prompt, task} from '@wincent/fig';

//
// Tasks are executed in registration order, so the bootstrap tasks below must
// be registered _before_ we import the per-profile modules (each of which
// registers one `task()` per item to install).
//

task('download installation script', async () => {
  await fetch({
    dest: 'vendor/homebrew/install.sh',
    mode: '0755',
    url: 'https://raw.githubusercontent.com/Homebrew/install/master/install.sh',
  });
});

task('install Homebrew', async () => {
  log.notice(
    'Homebrew requires manual installation.\n' +
      '\n' +
      'Specifically, it uses an interactive sudo prompt part way through,\n' +
      'and some parts of the script must run without privileges and others\n' +
      'with privileges. As such, we can\'t just run it in "non-interactive"\n' +
      'mode as root.\n' +
      '\n' +
      'Please run:\n' +
      '\n' +
      '    vendor/homebrew/install.sh\n' +
      '\n',
  );
  const answer = await prompt.confirm('Confirm that Homebrew is installed');

  if (!answer) {
    fail('User aborted');
  }

  // Hopefully, will be able to go back to doing this in the future:
  //
  //    await command('vendor/homebrew/install.sh', [], {
  //      creates: '/usr/local/bin/brew',
  //    });
  //
  // or on Apple Silicon:
  //
  //    await command('vendor/homebrew/install.sh', [], {
  //      creates: '/opt/homebrew/bin/brew',
  //    });
});

task('update Homebrew', async () => {
  await command('brew', ['update']);
});

//
// Per-profile package installation tasks.
//

await import('./common.ts');
await import('./personal.ts');

//
// Cleanup runs after everything has been installed.
//

task('clean up old versions', async () => {
  await command('brew', ['cleanup']);
});
