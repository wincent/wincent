import * as assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {type TestContext, test} from 'node:test';

const template = readFileSync(
  new URL('../../templates/.zsh/bin/sb.erb', import.meta.url),
  'utf8',
);
const functions = [
  ['bootstrap_vm() {', '# Allow public-key access'],
  ['cmd_create() {', 'cmd_ssh() {'],
  ['cmd_reset() {', 'cmd_stop() {'],
].map(([start, end]) =>
  template.slice(template.indexOf(start), template.indexOf(end))
).join('\n');

function fixture(t: TestContext, failHook = false) {
  const home = mkdtempSync(join(tmpdir(), 'sb-lifecycle-'));
  t.after(() => rmSync(home, {recursive: true, force: true}));
  const checkout = join(home, 'code/wincent/aspects/dotfiles/files/.pi');
  mkdirSync(join(checkout, 'agent'), {recursive: true});
  symlinkSync(checkout, join(home, '.pi'), 'dir');
  const settings = join(home, '.pi/agent/settings.json');
  writeFileSync(settings, '{"old":true}\n');
  const log = join(home, 'calls');
  function run(command: 'create' | 'reset') {
    return spawnSync('/bin/bash', [
      '-c',
      `set -euo pipefail
${functions}
VM_NAME=fixture
PROJECT_ROOT="$HOME/code/wincent"
SB_VM_IMAGE=registry.example/base:latest
SB_VM_CPU=4
SB_VM_MEMORY=8192
VM_USER=fixture
USE_REGISTRY=false
record() { printf '%s\\n' "$1" >> "$CALLS"; }
tart() { :; }
vm_exists() { return 1; }
wait_for_ip() { printf '127.0.0.1\\n'; }
wait_for_ssh() { record wait; }
install_ssh_key() { record key; }
git() { printf 'fixture\\n'; }
sb_ssh() { if [[ "$2" == hostname ]]; then printf 'fixture\\n'; else record identity; fi; }
init_repo() { record init; }
cmd_destroy() { record destroy; }
cmd_inject() {
  [[ "$1" == --force ]]
  record inject
  # Reproduce cleanup of ignored generated files behind the ~/.pi symlink.
  rm -f "$SETTINGS"
}
sb_provision() {
  [[ "$1" == 127.0.0.1 ]]
  record hook
  ${
    failHook
      ? 'return 27'
      : 'printf \'{"enabledModels":["fixture/*"]}\\n\' > "$SETTINGS"'
  }
}
cmd_${command}
`,
    ], {
      encoding: 'utf8',
      env: {HOME: home, PATH: process.env.PATH, CALLS: log, SETTINGS: settings},
    });
  }
  return {settings, log, run};
}

for (const command of ['create', 'reset'] as const) {
  test(`sb ${command} applies custom settings after injection cleans the linked dotfiles tree`, (t) => {
    const {settings, log, run} = fixture(t);
    const result = run(command);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readFileSync(log, 'utf8').trim().split('\n'), [
      ...(command === 'reset' ? ['destroy'] : []),
      'wait',
      'key',
      'identity',
      'init',
      'inject',
      'hook',
    ]);
    assert.deepEqual(JSON.parse(readFileSync(settings, 'utf8')), {
      enabledModels: ['fixture/*'],
    });
    assert.match(result.stdout, /VM 'fixture' is ready/);
  });
}

const installSshKeyFunction = template.slice(
  template.indexOf('install_ssh_key() {'),
  template.indexOf('init_repo() {'),
);

test('a failed post-injection hook aborts creation before reporting readiness', (t) => {
  const {log, run} = fixture(t, true);
  const result = run('create');
  assert.equal(result.status, 27);
  assert.match(readFileSync(log, 'utf8'), /inject\nhook\n$/);
  assert.doesNotMatch(result.stdout, /is ready/);
});

test('install_ssh_key installs existing public keys reported by ssh -G', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'sb-ssh-key-'));
  t.after(() => rmSync(root, {recursive: true, force: true}));
  const hostHome = join(root, 'host');
  const guestHome = join(root, 'guest');
  mkdirSync(join(hostHome, '.ssh'), {recursive: true});
  mkdirSync(guestHome, {recursive: true});
  const ecdsaKey =
    'ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTY= test@host';
  const customKey = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAITest custom@host';
  writeFileSync(join(hostHome, '.ssh/id_ecdsa.pub'), `${ecdsaKey}\n`);
  writeFileSync(join(hostHome, '.ssh/custom.pub'), customKey);

  const runInstall = () =>
    spawnSync('/bin/bash', [
      '-c',
      `set -euo pipefail
${installSshKeyFunction}
VM_USER=admin
SSH_OPTS=()
ssh() {
  [[ "$1" == -G ]]
  printf 'identityfile ~/.ssh/id_rsa\\n'
  printf 'identityfile ~/.ssh/id_ecdsa\\n'
  printf 'identityfile %s\\n' "$HOME/.ssh/custom.pub"
  printf 'identityfile ~/.ssh/id_ed25519\\n'
}
sb_ssh_password() {
  shift
  (export HOME="$GUEST_HOME"; eval "$*")
}
install_ssh_key 127.0.0.1
`,
    ], {
      encoding: 'utf8',
      env: {HOME: hostHome, GUEST_HOME: guestHome, PATH: process.env.PATH},
    });

  const first = runInstall();
  assert.equal(first.status, 0, first.stderr);
  const authorized = join(guestHome, '.ssh/authorized_keys');
  assert.equal(readFileSync(authorized, 'utf8'), `${ecdsaKey}\n${customKey}\n`);

  // Rerunning deduplicates already-installed keys.
  const second = runInstall();
  assert.equal(second.status, 0, second.stderr);
  assert.equal(readFileSync(authorized, 'utf8'), `${ecdsaKey}\n${customKey}\n`);
});

test('install_ssh_key warns when no configured public key exists', (t) => {
  const hostHome = mkdtempSync(join(tmpdir(), 'sb-ssh-nokey-'));
  t.after(() => rmSync(hostHome, {recursive: true, force: true}));

  const result = spawnSync('/bin/bash', [
    '-c',
    `set -euo pipefail
${installSshKeyFunction}
VM_USER=admin
SSH_OPTS=()
ssh() {
  printf 'identityfile ~/.ssh/id_ed25519\\n'
}
sb_ssh_password() {
  echo "unexpected ssh call" >&2
  exit 1
}
install_ssh_key 127.0.0.1
`,
  ], {
    encoding: 'utf8',
    env: {HOME: hostHome, PATH: process.env.PATH},
  });

  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stderr,
    /Warning: no SSH public key found for admin@127\.0\.0\.1/,
  );
});
