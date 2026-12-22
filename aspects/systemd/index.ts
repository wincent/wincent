import {
  command,
  file,
  handler,
  path,
  resource,
  skip,
  task,
  variable,
} from '@wincent/fig';

import {when} from '../../helpers.ts';

task('set up hostname', when('arch'), async () => {
  // Note that "hostname" is the variable configured in the aspect.json, which
  // overwrites the "hostname" that comes in from the Attributes class (via
  // Node's `os.hostname()`).
  const hostname = variable.string('hostname', '');
  const result = await command('hostname', []);

  if (
    hostname &&
    variable('identity') === 'wincent' &&
    result!.stdout.trim() !== hostname
  ) {
    await command('hostnamectl', ['set-hostname', hostname], {sudo: true});
  } else {
    await skip();
  }
});

task('create ~/.config/systemd/user', when('arch'), async () => {
  await file({
    path: '~/.config/systemd/user',
    recurse: true,
    state: 'directory',
  });
});

task(
  'set up ~/.config/systemd/user/pulseaudio-null-sink.service',
  when('arch'),
  async () => {
    const unit = '.config/systemd/user/pulseaudio-null-sink.service';
    await file({
      force: true,
      notify: ['systemd daemon-reload', 'enable pulseaudio-null-sink.service'],
      path: path.home.join(unit),
      src: resource.file(unit),
      state: 'link',
    });
  },
);

task(
  'set up ~/.config/systemd/user/ssh-agent.service',
  when('arch'),
  async () => {
    const unit = '.config/systemd/user/ssh-agent.service';
    await file({
      force: true,
      notify: ['systemd daemon-reload', 'enable ssh-agent.service'],
      path: path.home.join(unit),
      src: resource.file(unit),
      state: 'link',
    });
  },
);

handler('systemd daemon-reload', async () => {
  await command('systemctl', ['--user', 'daemon-reload']);
});

handler('enable pulseaudio-null-sink.service', async () => {
  await command('systemctl', [
    '--user',
    'enable',
    'pulseaudio-null-sink.service',
    '--now',
  ]);
});

handler('enable ssh-agent.service', async () => {
  await command('systemctl', [
    '--user',
    'enable',
    'ssh-agent.service',
    '--now',
  ]);
});
