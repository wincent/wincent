import * as assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import {createServer} from 'node:net';
import {homedir, tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';

import {stripJsoncLineComments} from '../nono-proxy.ts';
import {
  renderFixtureProfile,
  renderFixtureSandboxProfile,
} from './nono-profile-fixture.ts';

const launcherBin = fileURLToPath(
  new URL('../../files/.zsh/bin/', import.meta.url),
);

function fixture(t: {after: (fn: () => void) => void}) {
  const dir = mkdtempSync(join(tmpdir(), 'pi-launch-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  const bin = join(dir, "bin with spaces and 'quote");
  const temp = join(dir, 'temp space');
  const root = join(temp, 'pi-sockets');
  const home = join(dir, "home with spaces and 'quote");
  const workdir = join(dir, 'cwd');
  const runtime = join(home, 'n/bin/pi');
  mkdirSync(bin);
  mkdirSync(temp);
  mkdirSync(workdir);
  mkdirSync(dirname(runtime), {recursive: true});
  writeFileSync(runtime, '#!/bin/bash\nprintf "%s\\0" pi "$@"\n', {
    mode: 0o755,
  });
  for (const name of ['pi', 'pi-naked', 'cp-agent-proxy', 'cp-agent-sandbox']) {
    symlinkSync(join(launcherBin, name), join(bin, name));
  }
  const helpers = join(home, '.zsh/bin/helpers');
  mkdirSync(helpers, {recursive: true});
  symlinkSync(
    join(launcherBin, 'helpers/agent-launch.bash'),
    join(helpers, 'agent-launch.bash'),
  );
  function script(name: string, source: string) {
    writeFileSync(join(bin, name), '#!/bin/bash\n' + source, {mode: 0o755});
  }
  const ca = join(home, '.local/state/nono-proxy/generations/fixture/ca.crt');
  const bundle = join(
    home,
    '.local/state/nono-proxy/generations/fixture/bundle.crt',
  );
  const proxyPort = '43210';
  const sq = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  script('uname', 'printf "%s\\n" "$FIXTURE_OS"\n');
  script(
    'nono',
    '[ -d "$TMPDIR/pi-sockets" ] || exit 93\n' +
      'printf "%s\\0" nono "$TMPDIR" "$(umask)" "$@"\n',
  );
  script(
    'nono-proxy',
    `[ -z "\${NONO_LOG_FILE:-}" ] || exit 91
if [ "$1" = --github-layer ]; then shift 2; fi
case "$1" in
  acquire) echo "$2" ;;
  --generation)
    case "$3" in
      env)
        printf 'export FIXTURE_PROXY=proxied\\n'
        printf 'export FIXTURE_LEASE=%q\\n' "$2"
        printf 'export NODE_EXTRA_CA_CERTS=%q\\n' ${sq(ca)}
        printf 'export SSL_CERT_FILE=%q\\n' ${sq(bundle)}
        ;;
      port) echo ${proxyPort} ;;
      *) exit 92 ;;
    esac
    ;;
  *) exit 92 ;;
esac
`,
  );
  const env = {
    ...process.env,
    HOME: home,
    GH_TOKEN: undefined,
    GITHUB_TOKEN: undefined,
    NONO_GITHUB_SSH_ACCOUNTS: undefined,
    NONO_LOG_FILE: undefined,
    NONO_PI_SHARED_PROXY: undefined,
    NODE_EXTRA_CA_CERTS: undefined,
    SSL_CERT_FILE: undefined,
    PI_REAL_BIN: undefined,
    PATH: `${bin}:${dirname(runtime)}:/usr/bin:/bin`,
    TMPDIR: temp + '/',
    FIXTURE_OS: 'Darwin',
  };
  const run = (
    overrides: NodeJS.ProcessEnv = {},
    args: string[] = [],
    launcher = 'pi',
    cwd = workdir,
  ) => {
    const result = spawnSync('/bin/bash', [
      '-c',
      'umask 022; exec "$@"',
      'fixture',
      launcher,
      ...args,
    ], {
      cwd,
      env: {...env, ...overrides},
      encoding: 'utf8',
      // Allow for slow macOS process startup while other test files run.
      timeout: 30_000,
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null, result.stderr);
    return result;
  };
  return {
    bin,
    bundle,
    ca,
    dir,
    home,
    proxyPort,
    runtime,
    temp,
    root,
    run,
    script,
    workdir,
  };
}

test('Pi launcher leases shared nono-proxy, secures socket root, and locks sandbox to proxy port and CA files', (t) => {
  const {bundle, ca, proxyPort, root, runtime, temp, run, script} = fixture(t);
  const args = ['--model', 'model with spaces', 'a; $(not-executed)'];
  const result = run({}, args);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(statSync(root).mode & 0o777, 0o700);
  assert.deepEqual(result.stdout.split('\0'), [
    'nono',
    temp + '/',
    '0022',
    'run',
    '--profile',
    'pi-sandbox',
    '--allow-cwd',
    '--block-net',
    '--open-port',
    proxyPort,
    '--read-file',
    ca,
    '--read-file',
    bundle,
    '--',
    runtime,
    ...args,
    '',
  ]);

  // Lease PID and per-PID NONO_LOG_FILE follow exec into nono.
  script(
    'nono',
    'printf "%s\\0" "$$" "$FIXTURE_LEASE" "$NONO_LOG_FILE" "$NODE_EXTRA_CA_CERTS" "$SSL_CERT_FILE"\n',
  );
  const envCheck = run();
  assert.equal(envCheck.status, 0, envCheck.stderr);
  const [pid, lease, logFile, extraCa, sslCert] = envCheck.stdout.split('\0');
  assert.equal(pid, lease);
  assert.equal(logFile, `${temp}/nono-pi-${pid}.log`);
  assert.equal(extraCa, ca);
  assert.equal(sslCert, bundle);
});

test('Pi launcher reuses, secures and recreates the root without deleting task sockets', (t) => {
  const {root, run} = fixture(t);
  mkdirSync(root);
  chmodSync(root, 0o755);
  const retained = join(root, 'active-task');
  writeFileSync(retained, 'keep');
  for (let i = 0; i < 2; i++) {
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(statSync(root).mode & 0o777, 0o700);
    assert.equal(readFileSync(retained, 'utf8'), 'keep');
  }
  rmSync(root, {recursive: true});
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.equal(statSync(root).mode & 0o777, 0o700);
});

test('Pi launcher exports a portable fallback for missing or empty TMPDIR', (t) => {
  const {run, script} = fixture(t);
  // Observe setup without touching the real shared /tmp/pi-sockets directory.
  script('mkdir', 'printf "%s\\0" "$TMPDIR" "$@"\nexit 97\n');
  for (const TMPDIR of [undefined, '']) {
    const result = run({TMPDIR});
    assert.equal(result.status, 1, result.stderr);
    assert.deepEqual(result.stdout.split('\0'), [
      '/tmp',
      '-p',
      '/tmp/pi-sockets',
      '',
    ]);
  }
});

test('Pi launcher rejects invalid temporary directories', (t) => {
  const {temp, run} = fixture(t);
  for (const TMPDIR of ['relative/path', join(temp, 'missing')]) {
    const result = run({TMPDIR});
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /existing absolute directory/);
  }
});

test('Pi launcher rejects symlinked socket roots without changing their targets', (t) => {
  const {root, temp, run} = fixture(t);
  const target = join(temp, 'other');
  mkdirSync(target);
  chmodSync(target, 0o755);
  symlinkSync(target, root);
  const result = run();
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /not a symlink/);
  assert.equal(statSync(target).mode & 0o777, 0o755);
});

test('Pi launcher aborts before nono if root creation or chmod fails', (t) => {
  const {root, run, script} = fixture(t);
  writeFileSync(root, 'not a directory');
  let result = run();
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
  assert.equal(readFileSync(root, 'utf8'), 'not a directory');
  rmSync(root);
  script('chmod', 'exit 1\n');
  result = run();
  assert.notEqual(result.status, 0);
  assert.equal(result.stdout, '');
});

test('proxied Pi passes GitHub checkout layer to nono-proxy and unsets token overrides', (t) => {
  const {bundle, ca, home, proxyPort, runtime, run, script} = fixture(t);
  const bin = join(home, '.zsh/bin');
  mkdirSync(bin, {recursive: true});
  const layerJson = '{"extends":"pi","meta":{"name":"pi-github-checkout"}}';
  writeFileSync(
    join(bin, 'github-proxy-layer'),
    `#!/bin/bash
[[ $# -eq 1 && "$1" == "$PWD" ]] || exit 92
printf '%s\\n' '${layerJson}'
`,
    {mode: 0o755},
  );
  const sq = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  script(
    'nono-proxy',
    `case "$1" in
  --github-layer)
    [ "$2" = '${layerJson}' ] && [ "$3" = acquire ] || exit 92
    echo fixture-gh
    ;;
  --generation)
    [ "$2" = fixture-gh ] || exit 92
    case "$3" in
      env)
        printf 'unset GH_TOKEN GITHUB_TOKEN\\n'
        printf 'export GITHUB_TOKEN=proxied\\n'
        printf 'export NODE_EXTRA_CA_CERTS=%q\\n' ${sq(ca)}
        printf 'export SSL_CERT_FILE=%q\\n' ${sq(bundle)}
        ;;
      port) echo ${proxyPort} ;;
      *) exit 92 ;;
    esac
    ;;
  *) exit 92 ;;
esac
`,
  );
  script(
    'nono',
    'printf "%s\\0" "${GH_TOKEN-unset}" "${GITHUB_TOKEN-unset}" "$@"\n',
  );
  const result = run({
    NONO_GITHUB_SSH_ACCOUNTS: 'github.com=test',
    GH_TOKEN: 'dummy-override',
    GITHUB_TOKEN: 'dummy-override',
  }, ['--print']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.split('\0'), [
    'unset',
    'proxied',
    'run',
    '--profile',
    'pi-sandbox',
    '--allow-cwd',
    '--block-net',
    '--open-port',
    proxyPort,
    '--read-file',
    ca,
    '--read-file',
    bundle,
    '--',
    runtime,
    '--print',
    '',
  ]);
});

test('Pi launcher fails closed on nono-proxy errors, invalid ports, or missing CA paths', (t) => {
  const {bundle, ca, run, script} = fixture(t);
  const sq = (value: string) => `'${value.replaceAll("'", "'\\''")}'`;
  for (const failure of ['acquire', 'env', 'port']) {
    script(
      'nono-proxy',
      `case "$*" in *${failure}*) exit 42 ;; esac
case "$1" in
  acquire) echo fixture ;;
  --generation)
    case "$3" in
      env)
        printf 'export NODE_EXTRA_CA_CERTS=%q\\n' ${sq(ca)}
        printf 'export SSL_CERT_FILE=%q\\n' ${sq(bundle)}
        ;;
      port) echo 43210 ;;
    esac
    ;;
esac
`,
    );
    const result = run();
    assert.equal(result.status, 42);
    assert.equal(result.stdout, '');
  }

  for (const badPort of ['', '0', '08', '65536', '999999', 'not-a-port']) {
    script(
      'nono-proxy',
      `case "$1" in
  acquire) echo fixture ;;
  --generation)
    case "$3" in
      env)
        printf 'export NODE_EXTRA_CA_CERTS=%q\\n' ${sq(ca)}
        printf 'export SSL_CERT_FILE=%q\\n' ${sq(bundle)}
        ;;
      port) printf '%s\\n' ${sq(badPort)} ;;
    esac
    ;;
esac
`,
    );
    const result = run();
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /invalid nono-proxy port/);
  }

  for (
    const envLines of [
      `export SSL_CERT_FILE=${sq(bundle)}`,
      `export NODE_EXTRA_CA_CERTS=${sq(ca)}`,
      `export NODE_EXTRA_CA_CERTS=relative/ca.crt\nexport SSL_CERT_FILE=${
        sq(bundle)
      }`,
      `export NODE_EXTRA_CA_CERTS=${
        sq(ca)
      }\nexport SSL_CERT_FILE=relative/bundle.crt`,
    ]
  ) {
    script(
      'nono-proxy',
      `case "$1" in
  acquire) echo fixture ;;
  --generation)
    case "$3" in
      env) printf '%s\\n' ${sq(envLines)} ;;
      port) echo 43210 ;;
    esac
    ;;
esac
`,
    );
    const result = run();
    assert.notEqual(result.status, 0);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /CA certificate paths must be absolute/);
  }
});

test('NONO_PI_SHARED_PROXY=0 falls back to native embedded proxy sandbox and GitHub profile', (t) => {
  const {home, runtime, run, script} = fixture(t);
  const bin = join(home, '.zsh/bin');
  mkdirSync(bin, {recursive: true});
  writeFileSync(
    join(bin, 'github-proxy-layer'),
    `#!/bin/bash
[[ "$1" == --file && "$2" == "$PWD" ]] || exit 92
printf '%s\\n' "$HOME/github scoped.json"
`,
    {mode: 0o755},
  );
  script('nono-proxy', 'exit 99\n');
  script(
    'nono',
    'printf "%s\\0" "${GH_TOKEN-unset}" "${GITHUB_TOKEN-unset}" "$@"\n',
  );
  const plain = run({NONO_PI_SHARED_PROXY: '0'}, ['--print']);
  assert.equal(plain.status, 0, plain.stderr);
  assert.deepEqual(plain.stdout.split('\0'), [
    'unset',
    'unset',
    'run',
    '--profile',
    'pi',
    '--allow-cwd',
    '--',
    runtime,
    '--print',
    '',
  ]);

  const scoped = run({
    NONO_PI_SHARED_PROXY: '0',
    NONO_GITHUB_SSH_ACCOUNTS: 'github.com=test',
    GH_TOKEN: 'dummy-override',
    GITHUB_TOKEN: 'dummy-override',
  }, ['--print']);
  assert.equal(scoped.status, 0, scoped.stderr);
  assert.deepEqual(scoped.stdout.split('\0'), [
    'unset',
    'unset',
    'run',
    '--profile',
    join(home, 'github scoped.json'),
    '--allow-cwd',
    '--',
    runtime,
    '--print',
    '',
  ]);
});

test('cp-agent-sandbox still uses native agent_launch_exec_sandbox with profile pi and github-proxy-layer --file', (t) => {
  const {bin, home, runtime, temp, run, workdir} = fixture(t);
  const cpScript = readFileSync(join(launcherBin, 'cp-agent-sandbox'), 'utf8');
  assert.match(cpScript, /agent_launch_exec_sandbox /);
  assert.doesNotMatch(cpScript, /agent_launch_exec_proxied_sandbox|nono-proxy/);

  const homeBin = join(home, '.zsh/bin');
  mkdirSync(homeBin, {recursive: true});
  writeFileSync(
    join(homeBin, 'github-proxy-layer'),
    `#!/bin/bash
[[ "$1" == --file && "$2" == "$PWD" ]] || exit 92
printf '%s\\n' "$HOME/cp-github.json"
`,
    {mode: 0o755},
  );
  const fakeNono = join(bin, 'fake-cp-nono');
  writeFileSync(
    fakeNono,
    '#!/bin/bash\nprintf "%s\\0" "$@"\n',
    {mode: 0o755},
  );
  const invoke = (extra: NodeJS.ProcessEnv = {}, cwd = workdir) =>
    spawnSync('/bin/bash', [
      '-c',
      `. "$HOME/.zsh/bin/helpers/agent-launch.bash" && agent_launch_exec_sandbox "$1" cp --silent -- "$2"`,
      'cp-test',
      fakeNono,
      runtime,
    ], {
      cwd,
      env: {
        ...process.env,
        HOME: home,
        TMPDIR: temp + '/',
        NONO_GITHUB_SSH_ACCOUNTS: undefined,
        ...extra,
      },
      encoding: 'utf8',
      timeout: 15_000,
    });

  const plain = invoke();
  assert.equal(plain.status, 0, plain.stderr);
  assert.deepEqual(plain.stdout.split('\0'), [
    'run',
    '--profile',
    'pi',
    '--allow-cwd',
    '--silent',
    '--',
    runtime,
    '',
  ]);

  const scoped = invoke({NONO_GITHUB_SSH_ACCOUNTS: 'github.com=test'});
  assert.equal(scoped.status, 0, scoped.stderr);
  assert.deepEqual(scoped.stdout.split('\0'), [
    'run',
    '--profile',
    join(home, 'cp-github.json'),
    '--allow-cwd',
    '--silent',
    '--',
    runtime,
    '',
  ]);
  void run;
});

test('Pi launcher leaves non-Darwin launches alone', (t) => {
  const {root, run} = fixture(t);
  const result = run({FIXTURE_OS: 'Linux'}, ['hello world']);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(result.stdout.split('\0'), ['pi', 'hello world', '']);
  assert.equal(existsSync(root), false);
});

test('PATH wrappers use the managed runtime when PI_REAL_BIN is unset or empty', (t) => {
  const {runtime, run} = fixture(t);
  const args = ['hello world', "a'quote", '$(not-executed)'];
  for (const launcher of ['pi', 'pi-naked']) {
    for (const FIXTURE_OS of ['Darwin', 'Linux']) {
      for (const PI_REAL_BIN of [undefined, '']) {
        const result = run({FIXTURE_OS, PI_REAL_BIN}, args, launcher);
        assert.equal(result.status, 0, result.stderr);
        const output = result.stdout.split('\0');
        if (launcher === 'pi' && FIXTURE_OS === 'Darwin') {
          assert.deepEqual(output.slice(output.indexOf('--') + 1), [
            runtime,
            ...args,
            '',
          ]);
        } else {
          assert.deepEqual(output, ['pi', ...args, '']);
        }
      }
    }
  }
});

test('PATH wrappers honor an explicit runtime on Darwin and Linux', (t) => {
  const {bin, run, script} = fixture(t);
  script('real-pi', 'printf "%s\\0" custom "$@"\n');
  const PI_REAL_BIN = join(bin, 'real-pi');
  const args = ['hello world', 'a; $(not-executed)'];
  for (const launcher of ['pi', 'pi-naked']) {
    for (const FIXTURE_OS of ['Darwin', 'Linux']) {
      const result = run({FIXTURE_OS, PI_REAL_BIN}, args, launcher);
      assert.equal(result.status, 0, result.stderr);
      const output = result.stdout.split('\0');
      if (launcher === 'pi' && FIXTURE_OS === 'Darwin') {
        assert.deepEqual(output.slice(output.indexOf('--') + 1), [
          PI_REAL_BIN,
          ...args,
          '',
        ]);
      } else {
        assert.deepEqual(output, ['custom', ...args, '']);
      }
    }
  }
});

test('Pi launcher uses the selected runtime without nono', (t) => {
  const {bin, root, run, script} = fixture(t);
  rmSync(join(bin, 'nono'));
  script('real-pi', 'printf "%s\\0" custom "$@"\n');
  for (const PI_REAL_BIN of [undefined, join(bin, 'real-pi')]) {
    const result = run({PI_REAL_BIN}, ['hello world']);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(result.stdout.split('\0'), [
      PI_REAL_BIN ? 'custom' : 'pi',
      'hello world',
      '',
    ]);
    assert.equal(existsSync(root), false);
  }
});

test('PATH wrappers reject invalid runtime paths without falling back', (t) => {
  const {bin, runtime, root, run} = fixture(t);
  chmodSync(runtime, 0o644);
  for (const launcher of ['pi', 'pi-naked']) {
    for (
      const PI_REAL_BIN of ['relative/pi', join(bin, 'missing'), runtime, bin]
    ) {
      const result = run({PI_REAL_BIN}, [], launcher);
      assert.equal(result.status, 1);
      assert.equal(result.stdout, '');
      assert.match(
        result.stderr,
        /PI_REAL_BIN must name an absolute executable file/,
      );
      assert.equal(existsSync(root), false);
    }
  }
});

test('Control Plane proxy requires an inherited HTTPS proxy on Linux', (t) => {
  const {bin, home, run, runtime, script} = fixture(t);
  script('worker-node', 'printf "%s\\0" "$PI_SUBAGENT_PI_ENTRYPOINT" "$@"\n');
  const env = {
    FIXTURE_OS: 'Linux',
    CONTROL_PLANE_WORKER_ENDPOINT: 'fixture-endpoint',
    CONTROL_PLANE_WORKER_TOKEN: 'fixture-token',
    https_proxy: undefined,
    HTTPS_PROXY: undefined,
  };
  const args = ['--', join(bin, 'worker-node'), runtime, 'worker arg'];
  const unproxied = run(env, args, 'cp-agent-proxy');
  assert.equal(unproxied.status, 1);
  assert.equal(unproxied.stdout, '');
  assert.match(unproxied.stderr, /refusing unproxied launch/);

  const proxied = run(
    {...env, HTTPS_PROXY: 'http://127.0.0.1:1234'},
    args,
    'cp-agent-proxy',
  );
  assert.equal(proxied.status, 0, proxied.stderr);
  assert.deepEqual(proxied.stdout.split('\0'), [
    join(
      home,
      'n/pi/node_modules/@earendil-works/pi-coding-agent/dist/bundle/cli.js',
    ),
    runtime,
    'worker arg',
    '',
  ]);
});

test('Control Plane sandbox refuses to launch directly even with valid IPC', async (t) => {
  const {root, run, runtime, temp} = fixture(t);
  const endpoint = join(dirname(temp), 'ipc');
  const server = createServer();
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject).listen(endpoint, resolve);
  });
  try {
    const result = run(
      {
        FIXTURE_OS: 'Linux',
        CONTROL_PLANE_WORKER_ENDPOINT: endpoint,
        CONTROL_PLANE_WORKER_TOKEN: 'fixture-token',
      },
      ['--', runtime, runtime],
      'cp-agent-sandbox',
    );
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.match(result.stderr, /refusing direct launch/);
    assert.equal(existsSync(root), false);
  } finally {
    server.close();
  }
});

// Opt in on a trusted macOS host. No credentials or remote services are used.
test(
  'nono permits per-task and scratch socket IPC but denies sockets outside granted roots',
  {
    skip: process.platform !== 'darwin' ||
      process.env.NONO_SUBAGENT_INTEGRATION !== '1',
    timeout: 30_000,
  },
  (t) => {
    const {temp, root, run} = fixture(t);
    const testHome = mkdtempSync(join(homedir(), '.pi-socket-test-'));
    t.after(() => rmSync(testHome, {recursive: true, force: true}));
    const socketScratch = join(testHome, '.local/run/nono-pi');
    mkdirSync(socketScratch, {recursive: true, mode: 0o700});
    chmodSync(socketScratch, 0o700);
    const setup = run();
    assert.equal(setup.status, 0, setup.stderr);
    const profilesDir = join(temp, 'config/nono/profiles');
    mkdirSync(profilesDir, {recursive: true});
    const sandboxSource = renderFixtureSandboxProfile();
    const sandboxPath = join(profilesDir, 'pi-sandbox.jsonc');
    const fullProfilePath = join(profilesDir, 'pi.jsonc');
    writeFileSync(sandboxPath, sandboxSource);
    writeFileSync(fullProfilePath, renderFixtureProfile());
    for (const file of [sandboxPath, fullProfilePath]) {
      const validation = spawnSync(
        'nono',
        ['profile', 'validate', file],
        {
          env: {...process.env, XDG_CONFIG_HOME: join(temp, 'config')},
          encoding: 'utf8',
          timeout: 10_000,
        },
      );
      assert.equal(validation.status, 0, validation.stderr);
    }
    const profile = JSON.parse(stripJsoncLineComments(sandboxSource));
    const profilePath = join(temp, 'socket.json');
    // Keep the real root/grant/environment contract, without credential routes
    // or unrelated user-specific filesystem grants from the full profile.
    writeFileSync(
      profilePath,
      JSON.stringify({
        extends: profile.extends,
        groups: profile.groups,
        environment: profile.environment,
        filesystem: {
          allow: profile.filesystem.allow.filter((entry: string) =>
            entry === '~/.local/run/nono-pi'
          ),
          read: [dirname(process.execPath)],
          unix_socket_subtree_bind: profile.filesystem.unix_socket_subtree_bind,
        },
      }),
    );
    const probe = `
    const assert = require('node:assert/strict');
    const {mkdtempSync, rmSync} = require('node:fs');
    const {createServer, createConnection} = require('node:net');
    const {join} = require('node:path');
    async function assertSocketIpc(base) {
      const task = mkdtempSync(join(base, 't-'));
      const socket = join(task, 's');
      assert.ok(Buffer.byteLength(socket) < 104);
      const server = createServer(peer => peer.end('ok'));
      try {
        await new Promise((resolve, reject) => {
          server.once('error', reject);
          server.listen(socket, resolve);
        });
        await new Promise((resolve, reject) => {
          const client = createConnection(socket);
          let data = '';
          client.on('error', reject);
          client.on('data', chunk => data += chunk);
          client.on('end', () => { assert.equal(data, 'ok'); resolve(); });
        });
      } finally {
        await new Promise(resolve => server.close(resolve));
        rmSync(task, {recursive: true, force: true});
      }
    }
    async function assertSocketDenied(socketPath) {
      const denied = createServer();
      await new Promise((resolve, reject) => {
        denied.once('error', error => {
          assert.equal(error.code, 'EPERM');
          resolve();
        });
        denied.listen(socketPath, () => {
          denied.close();
          reject(new Error('unexpected socket permission outside root: ' + socketPath));
        });
      });
    }
    async function main() {
      const root = process.env.PI_SUBAGENT_SOCKET_ROOT;
      assert.equal(root, join(process.env.TMPDIR, 'pi-sockets'));
      await assertSocketIpc(root);
      const scratch = process.env.SOCKET_TMPDIR;
      assert.equal(scratch, join(process.env.HOME, '.local/run/nono-pi'));
      await assertSocketIpc(scratch);
      await assertSocketDenied(join(process.env.TMPDIR, 'outside.sock'));
      await assertSocketDenied(join(process.env.HOME, '.local/run/outside.sock'));
      await assertSocketDenied('/tmp/pi-socket-outside-' + process.pid + '.sock');
      console.log('socket IPC allowed inside roots; denied outside');
    }
    main().catch(error => { console.error(error); process.exitCode = 1; });
  `;
    const result = spawnSync('nono', [
      'run',
      '--profile',
      profilePath,
      '--block-net',
      '--no-audit',
      '--no-rollback',
      '--no-diagnostics',
      '--',
      process.execPath,
      '-e',
      probe,
    ], {
      env: {...process.env, HOME: testHome, TMPDIR: temp},
      encoding: 'utf8',
      timeout: 15_000,
    });
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.match(
      result.stdout,
      /socket IPC allowed inside roots; denied outside/,
    );
    assert.equal(statSync(root).mode & 0o777, 0o700);
  },
);

test('Pi sandbox profile exports socket roots and grants only their subtrees', () => {
  const profile = JSON.parse(
    stripJsoncLineComments(renderFixtureSandboxProfile()),
  );
  assert.equal(
    profile.environment.set_vars.PI_SUBAGENT_SOCKET_ROOT,
    '$TMPDIR/pi-sockets',
  );
  assert.equal(
    profile.environment.set_vars.SOCKET_TMPDIR,
    '$HOME/.local/run/nono-pi',
  );
  assert.deepEqual(profile.filesystem.unix_socket_subtree_bind, [
    '$TMPDIR/pi-sockets',
    '~/.local/run/nono-pi',
  ]);
  assert.ok(profile.filesystem.allow.includes('~/.local/run/nono-pi'));
  assert.equal(
    profile.environment.set_vars.XDG_STATE_HOME,
    '$HOME/.local/state/nono-pi',
  );
});

function initGitRepo(repoDir: string, home: string) {
  const gitEnv = {
    HOME: home,
    PATH: process.env.PATH,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
    GIT_AUTHOR_NAME: 'Test',
    GIT_AUTHOR_EMAIL: 'test@example.com',
    GIT_COMMITTER_NAME: 'Test',
    GIT_COMMITTER_EMAIL: 'test@example.com',
  };
  const git = (cwd: string, ...args: string[]) =>
    execFileSync('/usr/bin/git', args, {cwd, env: gitEnv, encoding: 'utf8'});
  mkdirSync(repoDir, {recursive: true});
  git(repoDir, 'init', '-q', '-b', 'main');
  writeFileSync(join(repoDir, 'README.md'), 'hello\n');
  git(repoDir, 'add', 'README.md');
  git(repoDir, 'commit', '-q', '-m', 'init');
  return git;
}

test('sandbox launchers grant --allow <common_dir> for bare+worktrees and standard linked worktrees', (t) => {
  const {bin, bundle, ca, dir, home, proxyPort, runtime, temp, run} = fixture(
    t,
  );
  const fakeNono = join(bin, 'fake-cp-nono');
  writeFileSync(fakeNono, '#!/bin/bash\nprintf "%s\\0" "$@"\n', {mode: 0o755});
  const runCpSandboxHelper = (cwd: string) => {
    const result = spawnSync('/bin/bash', [
      '-c',
      `set -e; . "$HOME/.zsh/bin/helpers/agent-launch.bash" && agent_launch_exec_sandbox "$1" cp --silent --no-rollback -- "$2"`,
      'cp-wt-test',
      fakeNono,
      runtime,
    ], {
      cwd,
      env: {
        ...process.env,
        HOME: home,
        TMPDIR: temp + '/',
        NONO_GITHUB_SSH_ACCOUNTS: undefined,
      },
      encoding: 'utf8',
      timeout: 15_000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.split('\0');
  };

  // 1. Bare+worktrees layout (with spaces and quotes in the path).
  const sourceRepo = join(dir, 'source repo');
  const git = initGitRepo(sourceRepo, home);
  const bareContainer = join(dir, "bare project 'wt");
  const bareCommon = join(bareContainer, '.git');
  mkdirSync(bareContainer, {recursive: true});
  git(bareContainer, 'clone', '--bare', '-q', sourceRepo, bareCommon);
  const bareMainWt = join(bareContainer, 'main');
  git(bareCommon, 'worktree', 'add', '-q', bareMainWt, 'main');
  const bareSubdir = join(bareMainWt, 'nested/sub dir');
  mkdirSync(bareSubdir, {recursive: true});
  const bareCommonReal = realpathSync(bareCommon);

  for (const cwd of [bareMainWt, bareSubdir]) {
    // Proxied sandbox (pi default).
    const proxied = run({}, ['--print'], 'pi', cwd);
    assert.equal(proxied.status, 0, proxied.stderr);
    assert.deepEqual(proxied.stdout.split('\0'), [
      'nono',
      temp + '/',
      '0022',
      'run',
      '--profile',
      'pi-sandbox',
      '--allow-cwd',
      '--allow',
      bareCommonReal,
      '--block-net',
      '--open-port',
      proxyPort,
      '--read-file',
      ca,
      '--read-file',
      bundle,
      '--',
      runtime,
      '--print',
      '',
    ]);

    // Native embedded proxy sandbox (NONO_PI_SHARED_PROXY=0).
    const native = run({NONO_PI_SHARED_PROXY: '0'}, ['--print'], 'pi', cwd);
    assert.equal(native.status, 0, native.stderr);
    assert.deepEqual(native.stdout.split('\0'), [
      'nono',
      temp + '/',
      '0022',
      'run',
      '--profile',
      'pi',
      '--allow-cwd',
      '--allow',
      bareCommonReal,
      '--',
      runtime,
      '--print',
      '',
    ]);

    // cp-agent-sandbox style: extra --allow must appear before "$@" flags.
    assert.deepEqual(runCpSandboxHelper(cwd), [
      'run',
      '--profile',
      'pi',
      '--allow-cwd',
      '--allow',
      bareCommonReal,
      '--silent',
      '--no-rollback',
      '--',
      runtime,
      '',
    ]);
  }

  // 2. Standard `git worktree add` linked worktree (including detached HEAD
  //    and relative gitdir paths).
  const stdWt = join(dir, 'standard-linked-wt');
  git(sourceRepo, 'worktree', 'add', '-q', '--detach', stdWt, 'HEAD');
  const stdCommonReal = realpathSync(join(sourceRepo, '.git'));
  const stdProxied = run({}, ['--print'], 'pi', stdWt);
  assert.equal(stdProxied.status, 0, stdProxied.stderr);
  assert.deepEqual(stdProxied.stdout.split('\0'), [
    'nono',
    temp + '/',
    '0022',
    'run',
    '--profile',
    'pi-sandbox',
    '--allow-cwd',
    '--allow',
    stdCommonReal,
    '--block-net',
    '--open-port',
    proxyPort,
    '--read-file',
    ca,
    '--read-file',
    bundle,
    '--',
    runtime,
    '--print',
    '',
  ]);

  // Relative gitdir: and back-pointer gitdir paths also resolve cleanly.
  const relWt = join(dir, 'relative-linked-wt');
  git(sourceRepo, 'worktree', 'add', '-q', '-b', 'rel-branch', relWt);
  const relAdmin = join(sourceRepo, '.git/worktrees/relative-linked-wt');
  writeFileSync(
    join(relWt, '.git'),
    'gitdir: ../source repo/.git/worktrees/relative-linked-wt\n',
  );
  writeFileSync(
    join(relAdmin, 'gitdir'),
    '../../../../relative-linked-wt/.git\n',
  );
  const relNative = run({NONO_PI_SHARED_PROXY: '0'}, [], 'pi', relWt);
  assert.equal(relNative.status, 0, relNative.stderr);
  assert.deepEqual(relNative.stdout.split('\0'), [
    'nono',
    temp + '/',
    '0022',
    'run',
    '--profile',
    'pi',
    '--allow-cwd',
    '--allow',
    stdCommonReal,
    '--',
    runtime,
    '',
  ]);
});

test('sandbox launchers do not add extra --allow for normal checkouts, non-git dirs, submodules, or hostile .git files', (t) => {
  const {bundle, ca, dir, home, proxyPort, runtime, temp, run} = fixture(t);
  const expectNoExtraGrant = (cwd: string, label: string) => {
    const proxied = run({}, ['--print'], 'pi', cwd);
    assert.equal(proxied.status, 0, `${label} (proxied): ${proxied.stderr}`);
    assert.deepEqual(
      proxied.stdout.split('\0'),
      [
        'nono',
        temp + '/',
        '0022',
        'run',
        '--profile',
        'pi-sandbox',
        '--allow-cwd',
        '--block-net',
        '--open-port',
        proxyPort,
        '--read-file',
        ca,
        '--read-file',
        bundle,
        '--',
        runtime,
        '--print',
        '',
      ],
      `${label} (proxied)`,
    );
    const native = run({NONO_PI_SHARED_PROXY: '0'}, ['--print'], 'pi', cwd);
    assert.equal(native.status, 0, `${label} (native): ${native.stderr}`);
    assert.deepEqual(
      native.stdout.split('\0'),
      [
        'nono',
        temp + '/',
        '0022',
        'run',
        '--profile',
        'pi',
        '--allow-cwd',
        '--',
        runtime,
        '--print',
        '',
      ],
      `${label} (native)`,
    );
  };

  // Normal checkout at root and in a subdirectory.
  const normalRepo = join(dir, 'normal-repo');
  const git = initGitRepo(normalRepo, home);
  const normalSubdir = join(normalRepo, 'packages/foo');
  mkdirSync(normalSubdir, {recursive: true});
  expectNoExtraGrant(normalRepo, 'normal checkout root');
  expectNoExtraGrant(normalSubdir, 'normal checkout subdirectory');

  // Non-git directory.
  const nonGit = join(dir, 'non-git');
  mkdirSync(nonGit);
  expectNoExtraGrant(nonGit, 'non-git directory');

  // Submodule-like .git pointer (.git/modules/<name>, no commondir).
  const subModuleDir = join(normalRepo, 'submod');
  const subModuleGit = join(normalRepo, '.git/modules/submod');
  mkdirSync(subModuleDir, {recursive: true});
  mkdirSync(join(subModuleGit, 'objects'), {recursive: true});
  writeFileSync(join(subModuleGit, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(subModuleDir, '.git'), `gitdir: ${subModuleGit}\n`);
  expectNoExtraGrant(subModuleDir, 'git submodule pointer');

  // Hostile .git pointing directly at $HOME or /.
  const pointHome = join(dir, 'hostile-home');
  mkdirSync(pointHome);
  writeFileSync(join(pointHome, '.git'), `gitdir: ${home}\n`);
  expectNoExtraGrant(pointHome, '.git pointing to HOME');

  const pointRoot = join(dir, 'hostile-root');
  mkdirSync(pointRoot);
  writeFileSync(join(pointRoot, '.git'), 'gitdir: /\n');
  expectNoExtraGrant(pointRoot, '.git pointing to /');

  // Hostile .git trying to hijack another worktree's real admin dir (fails
  // bidirectional gitdir back-pointer check).
  const legitWt = join(dir, 'legit-wt');
  git(normalRepo, 'worktree', 'add', '-q', '-b', 'legit', legitWt);
  const stealWt = join(dir, 'hostile-steal');
  mkdirSync(stealWt);
  writeFileSync(
    join(stealWt, '.git'),
    `gitdir: ${join(normalRepo, '.git/worktrees/legit-wt')}\n`,
  );
  expectNoExtraGrant(stealWt, 'hijacked worktree admin dir');

  // Symlinked .git file pointing to a legitimate linked worktree's .git.
  const symlinkDotGit = join(dir, 'hostile-symlink-dotgit');
  mkdirSync(symlinkDotGit);
  symlinkSync(join(legitWt, '.git'), join(symlinkDotGit, '.git'));
  expectNoExtraGrant(symlinkDotGit, 'symlinked .git pointer');

  // Crafted worktree admin dir whose commondir resolves to $HOME (even if
  // $HOME itself has fake HEAD and objects/).
  mkdirSync(join(home, 'objects'), {recursive: true});
  writeFileSync(join(home, 'HEAD'), 'ref: refs/heads/main\n');
  const fakeHomeAdmin = join(home, 'worktrees/evil');
  mkdirSync(fakeHomeAdmin, {recursive: true});
  const craftedHomeWt = join(dir, 'hostile-crafted-home');
  mkdirSync(craftedHomeWt);
  writeFileSync(join(craftedHomeWt, '.git'), `gitdir: ${fakeHomeAdmin}\n`);
  writeFileSync(join(fakeHomeAdmin, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(fakeHomeAdmin, 'commondir'), '../..\n');
  writeFileSync(
    join(fakeHomeAdmin, 'gitdir'),
    `${join(craftedHomeWt, '.git')}\n`,
  );
  expectNoExtraGrant(craftedHomeWt, 'crafted commondir resolving to HOME');

  // Crafted worktree admin dir whose commondir is an ancestor of $HOME.
  const fakeAncestorAdmin = join(dir, 'worktrees/evil');
  mkdirSync(fakeAncestorAdmin, {recursive: true});
  mkdirSync(join(dir, 'objects'), {recursive: true});
  writeFileSync(join(dir, 'HEAD'), 'ref: refs/heads/main\n');
  const craftedAncestorWt = join(dir, 'hostile-crafted-ancestor');
  mkdirSync(craftedAncestorWt);
  writeFileSync(
    join(craftedAncestorWt, '.git'),
    `gitdir: ${fakeAncestorAdmin}\n`,
  );
  writeFileSync(join(fakeAncestorAdmin, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(fakeAncestorAdmin, 'commondir'), '../..\n');
  writeFileSync(
    join(fakeAncestorAdmin, 'gitdir'),
    `${join(craftedAncestorWt, '.git')}\n`,
  );
  expectNoExtraGrant(
    craftedAncestorWt,
    'crafted commondir containing HOME',
  );

  // Crafted worktree admin dir pointing at a non-git common dir (no objects/).
  const fakeCommon = join(dir, 'fake-common-no-objects');
  const fakeAdmin = join(fakeCommon, 'worktrees/wt');
  mkdirSync(fakeAdmin, {recursive: true});
  writeFileSync(join(fakeCommon, 'HEAD'), 'ref: refs/heads/main\n');
  const craftedNoObjectsWt = join(dir, 'hostile-no-objects');
  mkdirSync(craftedNoObjectsWt);
  writeFileSync(join(craftedNoObjectsWt, '.git'), `gitdir: ${fakeAdmin}\n`);
  writeFileSync(join(fakeAdmin, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(fakeAdmin, 'commondir'), '../..\n');
  writeFileSync(
    join(fakeAdmin, 'gitdir'),
    `${join(craftedNoObjectsWt, '.git')}\n`,
  );
  expectNoExtraGrant(craftedNoObjectsWt, 'common dir without objects/');

  // Malformed / multi-line / shell-metacharacter .git pointer files.
  const sentinel = join(dir, 'should-not-exist');
  for (
    const [name, content] of [
      ['empty', ''],
      ['garbage', 'not a gitdir pointer\n'],
      [
        'multiline',
        `gitdir: ${join(normalRepo, '.git/worktrees/legit-wt')}\nextra\n`,
      ],
      ['shell-injection', `gitdir: $(touch ${sentinel})\n`],
    ] as const
  ) {
    const badDir = join(dir, `hostile-${name}`);
    mkdirSync(badDir);
    writeFileSync(join(badDir, '.git'), content);
    expectNoExtraGrant(badDir, `malformed .git (${name})`);
  }
  assert.equal(existsSync(sentinel), false);

  // Common dir already inside $PWD needs no redundant --allow grant.
  const nestedCommonWt = join(dir, 'common-inside-pwd');
  const insideCommon = join(nestedCommonWt, 'inner-git');
  const insideAdmin = join(insideCommon, 'worktrees/self');
  mkdirSync(join(insideCommon, 'objects'), {recursive: true});
  mkdirSync(insideAdmin, {recursive: true});
  writeFileSync(join(insideCommon, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(insideAdmin, 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(insideAdmin, 'commondir'), '../..\n');
  writeFileSync(
    join(insideAdmin, 'gitdir'),
    `${join(nestedCommonWt, '.git')}\n`,
  );
  writeFileSync(join(nestedCommonWt, '.git'), `gitdir: ${insideAdmin}\n`);
  expectNoExtraGrant(nestedCommonWt, 'common dir already inside PWD');
});
