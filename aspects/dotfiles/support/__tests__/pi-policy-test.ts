import * as assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';

import {proxyEnvExports, stripJsoncLineComments} from '../nono-proxy.ts';
import {
  renderFixtureProfile,
  renderFixtureSandboxProfile,
} from './nono-profile-fixture.ts';

const sandboxProfile = JSON.parse(
  stripJsoncLineComments(renderFixtureSandboxProfile()),
);
const piPaths = (paths: string[]) =>
  paths.filter((path) => path.startsWith('~/.pi'));

test('pi-sandbox keeps config read-only with exact runtime and lock exceptions', () => {
  assert.equal(sandboxProfile.extends, 'default');
  assert.equal(sandboxProfile.network, undefined);
  assert.equal(sandboxProfile.credential_capture, undefined);
  const sharedTasksSessions = '~/.pi/agent/sessions/dev.wincent.tasks';
  assert.deepEqual(piPaths(sandboxProfile.filesystem.allow), [
    '~/.pi/agent/nono-sessions',
    '~/.pi/agent/nono-subagent-sessions',
    sharedTasksSessions,
  ]);
  assert.deepEqual(piPaths(sandboxProfile.filesystem.bypass_protection), [
    sharedTasksSessions,
  ]);
  for (
    const [name, expected] of [[
      'PI_CODING_AGENT_SESSION_DIR',
      '$HOME/.pi/agent/nono-sessions',
    ], [
      'PI_SUBAGENT_SESSIONS_DIR',
      '$HOME/.pi/agent/nono-subagent-sessions',
    ]] as const
  ) {
    const actual: string = sandboxProfile.environment.set_vars[name];
    assert.equal(actual, expected, `${name} mismatch`);
    assert.ok(
      !actual.includes('~'),
      `${name} must use $HOME rather than literal '~': ${actual}`,
    );
  }
  for (
    const unsandboxed of [
      '~/.pi/agent/sessions',
      '~/.pi/agent/subagent-sessions',
    ]
  ) {
    for (const field of ['allow', 'read', 'bypass_protection']) {
      for (const entry of sandboxProfile.filesystem[field]) {
        if (
          (field === 'allow' || field === 'bypass_protection') &&
          unsandboxed === '~/.pi/agent/sessions' &&
          entry === sharedTasksSessions
        ) {
          continue;
        }
        assert.ok(
          entry !== unsandboxed &&
            !entry.startsWith(unsandboxed + '/') &&
            !unsandboxed.startsWith(entry + '/'),
          `${field} must not grant access to ${unsandboxed}: ${entry}`,
        );
      }
    }
    for (const field of ['allow_file', 'read_file']) {
      for (const entry of sandboxProfile.filesystem[field]) {
        assert.ok(
          entry !== unsandboxed && !entry.startsWith(unsandboxed + '/'),
          `${field} must not grant access to ${unsandboxed}: ${entry}`,
        );
      }
    }
    assert.ok(sandboxProfile.filesystem.deny.includes(unsandboxed));
  }
  assert.deepEqual(sandboxProfile.filesystem.allow_file, [
    '~/.pi/agent/auth.json',
    '~/.pi/agent/auth.json.lock',
    '~/.pi/agent/models-store.json',
    '~/.pi/agent/models-store.json.lock',
    '~/.pi/agent/settings.json.lock',
    '~/.pi/agent/trust.json.lock',
  ]);
  for (
    const file of [
      'settings.json',
      'models.json',
      'trust.json',
      'AGENTS.md',
      'mcp.json',
    ]
  ) {
    assert.ok(
      sandboxProfile.filesystem.read_file.includes(`~/.pi/agent/${file}`),
    );
  }
  assert.ok(sandboxProfile.filesystem.read.includes('~/.pi/agent/extensions'));
});

test('pi-sandbox isolates gh config and protects host GitHub approvals', () => {
  assert.equal(
    sandboxProfile.environment.set_vars.GH_CONFIG_DIR,
    '$TMPDIR/nono-pi/gh',
  );
  assert.ok(sandboxProfile.filesystem.deny.includes('~/.config/gh'));
  assert.ok(
    sandboxProfile.filesystem.deny.includes(
      '~/.local/state/nono-proxy/github-profiles',
    ),
  );
});

test('pi.jsonc extends pi-sandbox and keeps credential routes and proxy exports', () => {
  const rendered = renderFixtureProfile();
  const piProfile = JSON.parse(stripJsoncLineComments(rendered));
  assert.equal(piProfile.extends, 'pi-sandbox');
  assert.equal(piProfile.filesystem, undefined);
  assert.equal(piProfile.groups, undefined);
  assert.equal(piProfile.workdir, undefined);
  assert.equal(piProfile.diagnostics, undefined);
  assert.equal(piProfile.open_urls, undefined);
  assert.equal(piProfile.environment.set_vars.GH_CONFIG_DIR, undefined);
  assert.equal(
    piProfile.environment.set_vars.ATLASSIAN_SITE,
    'example.atlassian.net',
  );
  assert.equal(
    piProfile.environment.set_vars.ATLASSIAN_EMAIL,
    'operator@example.com',
  );
  const exports = proxyEnvExports(rendered);
  assert.equal(
    exports.shared,
    "export ATLASSIAN_SITE='example.atlassian.net'\nexport ATLASSIAN_EMAIL='operator@example.com'\n",
  );
  assert.match(exports.phantoms, /^export ANTHROPIC_API_KEY=proxied$/m);
  assert.match(exports.phantoms, /^export ATLASSIAN_API_KEY=proxied$/m);
  assert.match(exports.phantoms, /^export MISTRAL_API_KEY=proxied$/m);
});

test('pi-sandbox grants read-only access to an optional external Git hooks directory', () => {
  const hooks = '$NONO_GIT_HOOKS_PATH';
  assert.ok(sandboxProfile.filesystem.read.includes(hooks));
  for (const field of ['allow', 'allow_file']) {
    for (const path of sandboxProfile.filesystem[field]) {
      assert.ok(
        path !== hooks && !hooks.startsWith(path + '/') &&
          !path.startsWith(hooks + '/'),
        `${field} must not grant write access to ${hooks}: ${path}`,
      );
    }
  }
});

test('pi-sandbox isolates persistent caches and state under dedicated nono-pi directories', () => {
  const expectedEnv: Record<string, string> = {
    CARGO_HOME: '$HOME/.cache/nono-pi/cargo',
    CARGO_TARGET_DIR: '$HOME/.cache/nono-pi/cargo-target',
    DPRINT_CACHE_DIR: '$HOME/.cache/nono-pi/dprint',
    GOCACHE: '$HOME/.cache/nono-pi/go-build',
    GOMODCACHE: '$HOME/.cache/nono-pi/go-mod',
    GOPATH: '$HOME/.cache/nono-pi/gopath',
    GOPROXY: 'file://$HOME/code/go/pkg/mod/cache/download',
    GOSUMDB: 'off',
    SOCKET_TMPDIR: '$HOME/.local/run/nono-pi',
    XDG_CACHE_HOME: '$HOME/.cache/nono-pi',
    XDG_STATE_HOME: '$HOME/.local/state/nono-pi',
  };
  for (const [name, expected] of Object.entries(expectedEnv)) {
    const actual: string = sandboxProfile.environment.set_vars[name];
    assert.equal(actual, expected, `${name} mismatch`);
    assert.ok(
      !actual.includes('~'),
      `${name} must use $HOME rather than literal '~': ${actual}`,
    );
  }
  assert.equal(
    sandboxProfile.environment.set_vars.CARGO_NET_OFFLINE,
    undefined,
  );
  assert.ok(sandboxProfile.filesystem.allow.includes('~/.cache/nono-pi'));
  assert.ok(sandboxProfile.filesystem.allow.includes('~/.local/run/nono-pi'));
  assert.ok(sandboxProfile.filesystem.allow.includes('~/.local/state/nono-pi'));

  const normalizeHome = (p: string) => p.replace(/^\$HOME(?=\/|$)/, '~');
  const broadRoots = new Set([
    '~',
    '~/.cache',
    '~/.cargo',
    '~/.local',
    '~/.local/run',
    '~/.local/state',
  ]);
  for (const field of ['allow', 'allow_file', 'read', 'read_file']) {
    for (const entry of sandboxProfile.filesystem[field]) {
      const normalized = normalizeHome(entry).replace(/\/+$/, '');
      assert.ok(
        !broadRoots.has(normalized),
        `${field} must not grant broad parent directory: ${entry}`,
      );
    }
  }
});

test('pi-sandbox grants a short-path socket scratch directory without widening /tmp or ~/.local', () => {
  assert.equal(
    sandboxProfile.environment.set_vars.SOCKET_TMPDIR,
    '$HOME/.local/run/nono-pi',
  );
  assert.ok(sandboxProfile.filesystem.allow.includes('~/.local/run/nono-pi'));
  assert.deepEqual(sandboxProfile.filesystem.unix_socket_subtree_bind, [
    '$TMPDIR/pi-sockets',
    '~/.local/run/nono-pi',
  ]);

  const normalizeHome = (p: string) =>
    p.replace(/^\$HOME(?=\/|$)/, '~').replace(/\/+$/, '');
  const forbiddenSocketRoots = new Set([
    '/tmp',
    '/private/tmp',
    '$TMPDIR',
    '~',
    '~/.local',
    '~/.local/run',
  ]);
  for (const entry of sandboxProfile.filesystem.unix_socket_subtree_bind) {
    assert.ok(
      !forbiddenSocketRoots.has(normalizeHome(entry)),
      `unix_socket_subtree_bind must not widen socket binds to ${entry}`,
    );
  }
});

test('pi-sandbox grants read-only access to the host Go module download cache', () => {
  const downloadCache = '~/code/go/pkg/mod/cache/download';
  const normalizeHome = (p: string) =>
    p.replace(/^\$HOME(?=\/|$)/, '~').replace(/\/+$/, '');
  assert.ok(sandboxProfile.filesystem.read.includes(downloadCache));
  for (const field of ['allow', 'allow_file']) {
    for (const entry of sandboxProfile.filesystem[field]) {
      const normalized = normalizeHome(entry);
      assert.ok(
        normalized !== downloadCache &&
          !downloadCache.startsWith(normalized + '/') &&
          !normalized.startsWith(downloadCache + '/'),
        `${field} must not grant write access to ${downloadCache}: ${entry}`,
      );
    }
  }
});

// Opt in on a trusted macOS host. The fixture MUST NOT live under /tmp or
// TMPDIR: default writable temp grants would hide a broken Pi policy.
test(
  'nono enforces installed Pi config/state permissions, including absent locks',
  {
    skip: process.platform !== 'darwin' ||
      process.env.NONO_PI_INTEGRATION !== '1',
    timeout: 60_000,
  },
  (t) => {
    const home = mkdtempSync(join(homedir(), '.pi-policy-test-'));
    const temp = mkdtempSync(join(tmpdir(), 'pi-policy-temp-'));
    t.after(() => {
      rmSync(home, {recursive: true, force: true});
      rmSync(temp, {recursive: true, force: true});
    });
    const agent = join(home, '.pi/agent');
    const workspace = join(home, 'project');
    mkdirSync(join(agent, 'nono-sessions'), {recursive: true});
    mkdirSync(join(agent, 'nono-subagent-sessions'), {recursive: true});
    mkdirSync(join(agent, 'sessions/dev.wincent.tasks'), {recursive: true});
    mkdirSync(join(agent, 'sessions/project'), {recursive: true});
    mkdirSync(join(agent, 'subagent-sessions/task_1'), {recursive: true});
    mkdirSync(join(agent, 'extensions'));
    writeFileSync(
      join(agent, 'sessions/dev.wincent.tasks/fixture.jsonl'),
      '{"type":"session","id":"task-fixture"}\n',
    );
    writeFileSync(
      join(agent, 'sessions/project/unsandboxed.jsonl'),
      '{"secret":"parent"}\n',
    );
    writeFileSync(
      join(agent, 'subagent-sessions/task_1/child.jsonl'),
      '{"secret":"child"}\n',
    );
    mkdirSync(workspace);
    for (
      const file of [
        'models.json',
        'mcp.json',
        'AGENTS.md',
        'extensions/example.ts',
      ]
    ) {
      writeFileSync(join(agent, file), '{}\n');
    }
    writeFileSync(
      join(agent, 'settings.json'),
      '{"defaultModel":"fixture-model"}\n',
    );
    writeFileSync(
      join(agent, 'trust.json'),
      JSON.stringify({[workspace]: true}),
    );
    writeFileSync(join(agent, 'unlisted-secret'), 'not granted');
    const runtime = process.env.PI_TEST_RUNTIME ?? join(homedir(), 'n/pi');
    const core = join(
      runtime,
      'node_modules/@earendil-works/pi-coding-agent/dist/core',
    );
    const hasRuntime = existsSync(join(core, 'auth-storage.js'));
    const filesystem: Record<string, string[]> = {};
    for (
      const field of [
        'allow',
        'allow_file',
        'read',
        'read_file',
        'deny',
        'bypass_protection',
      ]
    ) {
      filesystem[field] = piPaths(sandboxProfile.filesystem[field]).map((
        path,
      ) => path.replace('~', home));
    }
    filesystem.read.push(dirname(process.execPath));
    if (hasRuntime) {
      filesystem.read.push(runtime);
    }
    const path = join(temp, 'profile.json');
    writeFileSync(
      path,
      JSON.stringify({
        extends: sandboxProfile.extends,
        workdir: sandboxProfile.workdir,
        environment: {
          set_vars: {
            PI_CODING_AGENT_SESSION_DIR:
              sandboxProfile.environment.set_vars.PI_CODING_AGENT_SESSION_DIR,
            PI_SUBAGENT_SESSIONS_DIR:
              sandboxProfile.environment.set_vars.PI_SUBAGENT_SESSIONS_DIR,
          },
        },
        filesystem,
      }),
    );
    const profilesDir = join(temp, 'config/nono/profiles');
    mkdirSync(profilesDir, {recursive: true});
    const sandboxPath = join(profilesDir, 'pi-sandbox.jsonc');
    const fullProfile = join(profilesDir, 'pi.jsonc');
    writeFileSync(sandboxPath, renderFixtureSandboxProfile());
    writeFileSync(fullProfile, renderFixtureProfile(null));
    for (const fixture of [path, sandboxPath, fullProfile]) {
      const validation = spawnSync('nono', ['profile', 'validate', fixture], {
        env: {...process.env, XDG_CONFIG_HOME: join(temp, 'config')},
        encoding: 'utf8',
      });
      assert.equal(validation.status, 0, validation.stderr);
    }
    const probe = `
    const assert = require('node:assert/strict');
    const fs = require('node:fs');
    const {join} = require('node:path');
    const {pathToFileURL} = require('node:url');
    const agent = ${JSON.stringify(agent)};
    const workspace = ${JSON.stringify(workspace)};
    function denied(fn) {
      assert.throws(fn, error => ['EPERM', 'EACCES'].includes(error.code));
    }
    async function main() {
      // Test actual file creation/deletion, not only nono's policy explainer.
      for (const name of ['auth.json', 'models-store.json']) {
        fs.writeFileSync(join(agent, name), '{}');
        fs.writeFileSync(join(agent, name), '{}');
      }
      for (const name of ['auth.json', 'models-store.json', 'settings.json', 'trust.json']) {
        const lock = join(agent, name + '.lock');
        // Second launch tests paths that were directories at policy creation.
        if (fs.existsSync(lock)) fs.rmdirSync(lock);
        for (let i = 0; i < 2; i++) {
          fs.mkdirSync(lock);
          fs.utimesSync(lock, new Date(), new Date());
          denied(() => fs.writeFileSync(join(lock, 'child'), 'no'));
          fs.rmdirSync(lock);
        }
      }
      for (const name of ['settings.json', 'models.json', 'trust.json', 'mcp.json', 'AGENTS.md', 'extensions/example.ts']) {
        const path = join(agent, name);
        const before = fs.readFileSync(path, 'utf8');
        denied(() => fs.writeFileSync(path, 'no'));
        denied(() => fs.unlinkSync(path));
        denied(() => fs.linkSync(path, join(agent, 'nono-sessions/config-hardlink')));
        const alias = join(agent, 'nono-sessions/config-symlink');
        fs.symlinkSync(path, alias);
        denied(() => fs.writeFileSync(alias, 'no'));
        fs.unlinkSync(alias);
        const replacement = join(workspace, 'replacement');
        fs.writeFileSync(replacement, 'no');
        denied(() => fs.renameSync(replacement, path));
        assert.equal(fs.readFileSync(path, 'utf8'), before);
      }
      assert.equal(process.env.PI_CODING_AGENT_SESSION_DIR, join(agent, 'nono-sessions'));
      assert.equal(process.env.PI_SUBAGENT_SESSIONS_DIR, join(agent, 'nono-subagent-sessions'));
      denied(() => fs.readFileSync(join(agent, 'unlisted-secret')));
      denied(() => fs.writeFileSync(join(agent, 'SYSTEM.md'), 'no'));
      denied(() => fs.writeFileSync(join(agent, 'extensions/planted.ts'), 'no'));
      denied(() => fs.mkdirSync(join(agent, 'new-config')));
      denied(() => fs.symlinkSync(workspace, join(agent, 'prompts')));
      for (const [store, subdir, file] of [
        ['sessions', 'sessions/project', 'sessions/project/unsandboxed.jsonl'],
        ['subagent-sessions', 'subagent-sessions/task_1', 'subagent-sessions/task_1/child.jsonl'],
      ]) {
        denied(() => fs.readdirSync(join(agent, store)));
        denied(() => fs.readdirSync(join(agent, subdir)));
        denied(() => fs.readFileSync(join(agent, file)));
        denied(() => fs.writeFileSync(join(agent, file), 'tampered'));
        denied(() => fs.unlinkSync(join(agent, file)));
        denied(() => fs.writeFileSync(join(agent, store, 'planted.jsonl'), 'no'));
        denied(() => fs.mkdirSync(join(agent, store, 'planted')));
      }
      const tasksDir = join(agent, 'sessions/dev.wincent.tasks');
      const taskFixture = join(tasksDir, 'fixture.jsonl');
      const taskOriginal = '{"type":"session","id":"task-fixture"}\\n';
      assert.ok(fs.readdirSync(tasksDir).includes('fixture.jsonl'));
      assert.equal(fs.readFileSync(taskFixture, 'utf8'), taskOriginal);
      fs.appendFileSync(taskFixture, '{"type":"message","text":"ok"}\\n');
      assert.equal(
        fs.readFileSync(taskFixture, 'utf8'),
        taskOriginal + '{"type":"message","text":"ok"}\\n',
      );
      fs.writeFileSync(taskFixture, taskOriginal);
      const taskCreated = join(tasksDir, 'new-task.jsonl');
      fs.writeFileSync(taskCreated, '{"type":"session","id":"new"}\\n');
      assert.equal(
        fs.readFileSync(taskCreated, 'utf8'),
        '{"type":"session","id":"new"}\\n',
      );
      fs.unlinkSync(taskCreated);
      fs.writeFileSync(join(agent, 'nono-sessions/fixture.jsonl'), 'ok');
      fs.unlinkSync(join(agent, 'nono-sessions/fixture.jsonl'));
      fs.mkdirSync(join(agent, 'nono-subagent-sessions/task_fixture'));
      fs.writeFileSync(join(agent, 'nono-subagent-sessions/task_fixture/child.jsonl'), 'ok');
      fs.unlinkSync(join(agent, 'nono-subagent-sessions/task_fixture/child.jsonl'));
      fs.rmdirSync(join(agent, 'nono-subagent-sessions/task_fixture'));
      if (${hasRuntime}) {
        const core = ${JSON.stringify(core)};
        const load = name => import(pathToFileURL(join(core, name)).href);
        const {FileAuthStorageBackend} = await load('auth-storage.js');
        const {FileModelsStore} = await load('models-store.js');
        const {SettingsManager} = await load('settings-manager.js');
        const {ProjectTrustStore} = await load('trust-manager.js');
        const auth = new FileAuthStorageBackend(join(agent, 'auth.json'));
        auth.withLock(() => ({result: null, next: JSON.stringify({fixture: true})}));
        await auth.withLockAsync(async content => {
          assert.equal(JSON.parse(content).fixture, true);
          return {result: null};
        });
        const models = new FileModelsStore(join(agent, 'models-store.json'));
        await models.write('fixture', {models: []});
        assert.deepEqual(await models.read('fixture'), {models: []});
        const settings = SettingsManager.create(workspace, agent);
        assert.equal(settings.getDefaultModel(), 'fixture-model');
        assert.deepEqual(settings.drainErrors(), []);
        settings.setDefaultModel('not-persisted');
        await settings.flush();
        assert.ok(settings.drainErrors().length);
        assert.equal(JSON.parse(fs.readFileSync(join(agent, 'settings.json'))).defaultModel, 'fixture-model');
        const trust = new ProjectTrustStore(agent);
        assert.equal(trust.get(workspace), true);
        denied(() => trust.set(workspace, false));
        assert.equal(trust.get(workspace), true);
        for (const name of ['auth.json', 'models-store.json', 'settings.json', 'trust.json']) {
          assert.equal(fs.existsSync(join(agent, name + '.lock')), false);
        }
        console.log('Pi storage reads, writes and lock cleanup verified');
      }
      console.log('config read-only; narrow runtime grants verified');
    }
    main().catch(error => { console.error(error); process.exitCode = 1; });
  `;
    for (const existingLocks of [false, true]) {
      if (existingLocks) {
        for (
          const name of [
            'auth.json',
            'models-store.json',
            'settings.json',
            'trust.json',
          ]
        ) {
          mkdirSync(join(agent, name + '.lock'));
        }
      }
      const result = spawnSync('nono', [
        'run',
        '--profile',
        path,
        '--allow-cwd',
        '--block-net',
        '--no-audit',
        '--no-rollback',
        '--no-diagnostics',
        '--',
        process.execPath,
        '-e',
        probe,
      ], {
        cwd: workspace,
        env: {
          ...process.env,
          HOME: home,
          TMPDIR: temp,
          XDG_STATE_HOME: join(home, 'state'),
          XDG_CACHE_HOME: join(temp, 'cache'),
          PI_CODING_AGENT_DIR: agent,
        },
        encoding: 'utf8',
        timeout: 45_000,
      });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      assert.match(result.stdout, /narrow runtime grants verified/);
      if (hasRuntime) {
        assert.match(
          result.stdout,
          /Pi storage reads, writes and lock cleanup verified/,
        );
      } else {
        t.diagnostic(
          'Installed Pi runtime not found; tested syscalls only. Set PI_TEST_RUNTIME for storage integration.',
        );
      }
    }
  },
);
