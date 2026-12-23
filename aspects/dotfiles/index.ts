import {
  attributes,
  backup,
  command,
  file,
  fs,
  log,
  mergePaths,
  options,
  path,
  resource,
  task,
  template,
  variable,
  variables,
} from '@wincent/fig';
import {is, not, when} from '../../helpers.ts';
import {readAtlassianMetadata} from './support/atlassian-metadata.ts';
import {readProxyConfig} from './support/nono-proxy-config.ts';
import {proxyEnvExports} from './support/nono-proxy.ts';
import {toYAML} from './support/to-yaml.ts';

variables(async ({hostHandle}) => {
  // Docker doesn't support "include" files, so roll our own by
  // merging config.json files across active overlays.
  const dockerConfig = await mergePaths(
    ...resource.allFiles('.docker/config.json'),
  );

  // Ditto for Pi.
  const piConfig = await mergePaths(
    ...resource.allFiles('.pi/agent/settings.json'),
  );

  // Ditto for Tasks (merged as JSON across overlays, serialized to YAML).
  const tasksConfig = await mergePaths(
    ...resource.allFiles('.config/tasks/config.json'),
  );

  // These are the personal dotfiles of Greg Hurrell, so only set up
  // "wincent" GitHub handle if identity is "wincent".
  const gitHubUsername = is('wincent') ? 'wincent' : '';

  // eg. "wincent/*", "greg-hurrell/*" etc.
  const gitBranchPatterns = [
    ...new Set(
      [
        gitHubUsername,
        attributes.username,
        attributes.username.replaceAll('.', '-'),
      ].filter(Boolean),
    ),
  ].map((prefix) => `'${prefix}/*'`);

  return {
    dockerConfig: JSON.stringify(dockerConfig, null, 2),
    piConfig: JSON.stringify(piConfig, null, 2),
    tasksConfig: toYAML(tasksConfig),
    gitBranchPatterns,
    gitHostSpecificInclude: `host/${hostHandle}`,
    gitHubUsername,

    sbVmImage: is('wincent')
      ? 'ghcr.io/wincent/wincent-base:latest'
      : 'ghcr.io/cirruslabs/ubuntu:latest',

    vcsGpgSign: is('wincent') && !is('vm'),

    vcsUserEmail: is('wincent') ? 'greg@hurrell.net' : '',
    vcsUserName: is('wincent') ? 'Greg Hurrell' : '',
  };
});

task('make directories', async () => {
  await file({path: '~/.backups', state: 'directory'});
  await file({path: '~/.bitcoin', state: 'directory'});
  await file({force: true, path: '~/.cargo', state: 'directory'});
  await file({force: true, path: '~/.config/git', state: 'directory'});
  await file({path: '~/.config/git/host', state: 'directory'});
  await file({
    path: '~/.config/nono/profiles',
    recurse: true,
    state: 'directory',
  });
  await file({force: true, path: '~/.config/tasks', state: 'directory'});
  await file({path: '~/.docker', state: 'directory'});
  await file({mode: '0700', path: '~/.gnupg', state: 'directory'});
  await file({path: '~/.mail', state: 'directory'});
  await file({force: true, path: '~/.zshenv.d', state: 'directory'});
});

task('move originals to ~/.backups', async () => {
  const files = [...variable.paths('files'), ...variable.paths('templates')];

  for (const file of files) {
    const src = file.strip('.erb');

    await backup({src});
  }
});

task('create symlinks', async () => {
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

task('make Pi directories', async () => {
  await file({path: '~/.cache', state: 'directory'});
  await file({
    path: '~/.local/run',
    recurse: true,
    skip: '~',
    state: 'directory',
  });
  await file({
    path: '~/.local/state',
    recurse: true,
    skip: '~',
    state: 'directory',
  });

  for (
    const directory of [
      '.cache/nono-pi',
      '.local/run/nono-pi',
      '.local/state/nono-pi',
      '.pi',
      '.pi/agent',
      '.pi/agent/extensions',
      '.pi/agent/nono-sessions',
      '.pi/agent/nono-subagent-sessions',
      '.pi/agent/prompts',
      '.pi/agent/sessions',
      '.pi/agent/sessions/dev.wincent.tasks',
      '.pi/agent/subagent-sessions',
    ]
  ) {
    await file({
      mode: '0700',
      path: path.home.join(directory),
      state: 'directory',
    });
  }
});

task('copy Pi instructions, extensions, and prompts', async () => {
  for (
    const name of [
      'AGENTS.md',
      'extensions/notify.ts',
      'extensions/openrouter-zdr.ts',
      'extensions/web-search.ts',
      'prompts/pi-update.md',
    ]
  ) {
    await file({
      mode: '0600',
      path: path.home.join('.pi/agent', name),
      src: resource.file('.pi/agent', name),
      state: 'file',
    });
  }
});

task('install Pi settings', async () => {
  await template({
    mode: '0600',
    path: '~/.pi/agent/settings.json',
    src: resource.template('.pi/agent/settings.json.erb'),
  });
});

task('clone wincent-agent-plugins', async () => {
  await file({
    path: '~/.local/share/agents',
    recurse: true,
    skip: '~',
    state: 'directory',
  });

  // Do initial clone but leave subsequent updates to the user.
  await command(
    'git',
    ['clone', 'https://github.com/wincent/wincent-agent-plugins.git'],
    {
      chdir: '~/.local/share/agents',
      creates: '~/.local/share/agents/wincent-agent-plugins',
      raw: true,
    },
  );
});

task('fill templates', async () => {
  const templates = variable.paths('templates');

  for (const src of templates) {
    const executable = src.endsWith('.sh.erb') || src.includes('/bin/');
    await template({
      mode: executable ? '0755' : '0644',
      path: path.home.join(src.strip('.erb')),
      src: resource.template(src),
    });
  }
});

// Render rather than symlink: source changes need an explicit install before
// affecting the sandbox, and pi.jsonc extends pi-sandbox with private metadata.
task(
  'install ~/.config/nono/profiles/pi-sandbox.jsonc',
  when('wincent', not('vm')),
  async () => {
    await template({
      mode: '0600',
      path: path.home.join('.config/nono/profiles/pi-sandbox.jsonc').toString(),
      src: resource.template('.config/nono/profiles/pi-sandbox.jsonc.erb'),
    });
  },
);

// Separate from `fill templates` because private metadata may be unavailable.
task(
  'install ~/.config/nono/profiles/pi.jsonc',
  when('wincent', not('vm')),
  async () => {
    const destination = path.home.join('.config/nono/profiles/pi.jsonc');
    const nonoProxyConfig = await readProxyConfig(
      process.env,
      resource.file('.config/nono/proxy.json').toString(),
    );
    const result = await readAtlassianMetadata({
      enabled: !options.check,
    });

    if (result.status !== 'available') {
      await log.warn(
        `Atlassian metadata ${result.status}; configure 1Password CLI and the ` +
          'CLI/atlassian-api-key site/email fields, then rerun `fig install dotfiles`. ' +
          'Dry runs and VMs do not query 1Password.',
      );
    }

    await template({
      mode: '0600',
      path: destination.toString(),
      src: resource.template('.config/nono/profiles/pi.jsonc.erb'),
      variables: {
        nonoProxyConfig,
        atlassianSite: result.metadata?.site ?? '',
        atlassianEmail: result.metadata?.email ?? '',
      },
    });
  },
);

// CA, password, bundle, and phantom env for the unsandboxed
// credential proxy. The process itself is started by ~/.zsh/bin/nono-proxy
// from the user session (1Password CLI cannot run under launchd).
task(
  'set up nono-proxy state',
  when('wincent', 'darwin', not('vm')),
  async () => {
    const stateDir = path.home.join('.local/state/nono-proxy');
    // `command` skips execution in check mode. Do not derive exports from
    // an older installed profile when the new one has not been rendered.
    if (!(await command(resource.support('setup-nono-proxy'), []))) {
      return;
    }

    // Always derive exports from the installed effective profile.
    const installedProfile = path.home.join('.config/nono/profiles/pi.jsonc');
    const profileText = await fs.promises.readFile(installedProfile, 'utf8');
    const {shared, phantoms} = proxyEnvExports(profileText);

    await file({
      contents: shared,
      path: stateDir.join('shared.env').toString(),
      state: 'file',
    });

    await file({
      contents: phantoms,
      path: stateDir.join('phantoms.env').toString(),
      state: 'file',
    });
  },
);

task('install ~/.npmrc', async () => {
  await file({
    path: '~/.npmrc',
    src: resource.file('.npmrc'),
    state: 'file',
  });
});

task('install ~/.config/tasks/config.yml', async () => {
  await file({
    contents: variable.string('tasksConfig'),
    path: '~/.config/tasks/config.yml',
    state: 'file',
  });
});

task('zcompile shell files', async () => {
  const script = resource.support('compile-zwc');

  await command('zsh', [script]);
});

task('create ~/code/.editorconfig', when('wincent'), async () => {
  await file({path: '~/code', state: 'directory'});
  await template({
    path: '~/code/.editorconfig',
    src: resource.template('code/.editorconfig'),
  });
});

task('install glow.yml', when('darwin'), async () => {
  // On other platforms, Glow will read from ~/.config/glow/glow.yml.
  await file({
    path: '~/Library/Preferences/glow',
    state: 'directory',
  });

  await file({
    force: true,
    path: '~/Library/Preferences/glow/glow.yml',
    src: resource.file('Library/Preferences/glow/glow.yml'),
    state: 'link',
  });
});

task('install Raycast Script Commands', when('darwin'), async () => {
  const destination = path.home.join('.config/Raycast/Script Commands');

  await file({
    force: true,
    path: destination,
    recurse: true,
    skip: '~',
    state: 'directory',
  });

  for (const src of resource.files('.config/Raycast/Script Commands/*')) {
    if (src.basename.toString() === '.DS_Store') {
      continue;
    }

    await file({
      force: true,
      path: destination.join(src.basename),
      src,
      state: 'link',
    });
  }
});
