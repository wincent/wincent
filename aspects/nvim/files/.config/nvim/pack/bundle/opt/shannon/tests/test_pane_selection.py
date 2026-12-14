import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[1]
NVIM = shutil.which("nvim")

LUA_HARNESS = r"""
vim.opt.rtp:prepend(vim.env.SHANNON_ROOT)
local spec = vim.json.decode(vim.env.SHANNON_SPEC)

vim.env.TMUX_PANE = spec.current_pane ~= vim.NIL and spec.current_pane or nil

if spec.nvim_cwd ~= vim.NIL then
  vim.fn.getcwd = function()
    return spec.nvim_cwd
  end
end

vim.fn.system = function(cmd)
  if type(cmd) ~= 'table' then
    error('expected list command, got: ' .. tostring(cmd))
  end
  if cmd[1] == 'tmux' and cmd[2] == 'list-panes' then
    return spec.panes
  elseif cmd[1] == 'ps' then
    return spec.ps
  elseif cmd[1] == 'pgrep' and cmd[2] == '-x' then
    return spec.pgrep[cmd[3]] or ''
  end
  error('unexpected command: ' .. table.concat(cmd, ' '))
end

local private = require('wincent.shannon.private')
if spec.agents ~= vim.NIL then
  private.set_agents(spec.agents)
end
local result = private.get_pane()
io.stdout:write(vim.json.encode({ pane = result or vim.NIL }))
"""


def format_ps(rows):
    return "\n".join(
        "{:>5} {:>5} {:<4} {}".format(pid, ppid, stat, tty)
        for pid, ppid, stat, tty in rows
    ) + "\n"


def format_panes(rows):
    lines = []
    for row in rows:
        if len(row) == 2:
            pane_id, pane_pid = row
            pane_last, pane_cwd = 0, "/workspace"
        else:
            pane_id, pane_pid, pane_last, pane_cwd = row
        lines.append("{}\t{}\t{}\t{}".format(pane_id, pane_pid, pane_last, pane_cwd))
    return "\n".join(lines) + "\n"


@unittest.skipUnless(NVIM, "requires nvim")
class PaneSelectionTests(unittest.TestCase):
    def get_pane(self, *, current_pane, panes, ps, pgrep, agents=None, nvim_cwd="/workspace"):
        spec = {
            "current_pane": current_pane,
            "panes": format_panes(panes),
            "ps": format_ps(ps),
            "pgrep": {
                name: "\n".join(str(p) for p in pids) + ("\n" if pids else "")
                for name, pids in pgrep.items()
            },
            "agents": agents,
            "nvim_cwd": nvim_cwd,
        }
        env = dict(os.environ)
        env.pop("TMUX_PANE", None)
        env["SHANNON_ROOT"] = str(ROOT)
        env["SHANNON_SPEC"] = json.dumps(spec)
        result = subprocess.run(
            [NVIM, "--headless", "-u", "NONE", "-c", "lua " + LUA_HARNESS, "-c", "qa!"],
            env=env,
            capture_output=True,
            text=True,
            timeout=10,
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        return json.loads(result.stdout).get("pane")

    def test_skips_headless_tasks_pi_and_selects_interactive_pi(self):
        # Headless `pi` spawned by `tasks run` has a lower PID than the
        # interactive `pi` pane so `pgrep` returns it first.
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200), ("%3", 300)],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),
                (201, 200, "S+", "ttys002"),   # tasks run --parallel
                (202, 201, "Ss", "??"),        # headless pi worker (macOS)
                (300, 1, "Ss", "ttys003"),
                (301, 300, "S+", "ttys003"),   # interactive pi
            ],
            pgrep={"pi": [202, 301]},
        )
        self.assertEqual(pane, "%3")

    def test_matches_nono_wrapped_interactive_pi(self):
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200)],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),
                (201, 200, "S+", "ttys002"),   # nono on pane tty
                (202, 201, "Ss+", "ttys010"),  # interactive pi on nono's PTY
                (203, 202, "Ss", "??"),        # headless subagent pi
            ],
            pgrep={"pi": [203, 202]},
        )
        self.assertEqual(pane, "%2")

    def test_rejects_linux_headless_and_matches_linux_pts(self):
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200), ("%3", 300)],
            ps=[
                (100, 1, "Ss", "pts/0"),
                (200, 1, "Ss", "pts/1"),
                (201, 200, "Sl+", "pts/1"),
                (202, 201, "Ssl", "?"),        # headless pi on Linux
                (300, 1, "Ss", "pts/2"),
                (301, 300, "Sl+", "pts/2"),    # interactive pi on Linux
            ],
            pgrep={"pi": [202, 301]},
        )
        self.assertEqual(pane, "%3")

    def test_rejects_suspended_or_backgrounded_agent(self):
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200), ("%3", 300)],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss+", "ttys002"),
                (201, 200, "T", "ttys002"),    # Ctrl-Z suspended pi
                (300, 1, "Ss+", "ttys003"),
                (301, 300, "S", "ttys003"),    # backgrounded pi &
            ],
            pgrep={"pi": [201, 301]},
        )
        self.assertIsNone(pane)

    def test_rejects_suspended_nono_wrapper(self):
        # Even if pi inside nono's private PTY still shows '+', nono itself is
        # stopped on the pane's TTY so zsh is in the foreground.
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200)],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss+", "ttys002"),
                (201, 200, "T", "ttys002"),    # suspended nono
                (202, 201, "Ss+", "ttys010"),  # pi on nono's PTY
            ],
            pgrep={"pi": [202]},
        )
        self.assertIsNone(pane)

    def test_matches_direct_pane_command_when_foreground(self):
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200)],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss+", "ttys002"),    # tmux split-window pi
            ],
            pgrep={"pi": [200]},
        )
        self.assertEqual(pane, "%2")

    def test_rejects_direct_pane_command_when_not_foreground(self):
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200)],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),     # pi yielded tty to $EDITOR
                (201, 200, "S+", "ttys002"),
            ],
            pgrep={"pi": [200]},
        )
        self.assertIsNone(pane)

    def test_falls_back_to_next_agent_when_first_is_headless(self):
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100), ("%2", 200), ("%3", 300)],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),
                (201, 200, "S+", "ttys002"),
                (202, 201, "Ss", "??"),        # headless pi
                (300, 1, "Ss", "ttys003"),
                (301, 300, "S+", "ttys003"),   # interactive claude
            ],
            pgrep={"pi": [202], "claude": [301]},
            agents=["pi", "claude"],
        )
        self.assertEqual(pane, "%3")

    def test_excludes_current_pane_and_handles_missing_tmux(self):
        pane = self.get_pane(
            current_pane="%1",
            panes=[("%1", 100)],
            ps=[(100, 1, "Ss", "ttys001"), (101, 100, "S+", "ttys001")],
            pgrep={"pi": [101]},
        )
        self.assertIsNone(pane)

        pane = self.get_pane(
            current_pane=None,
            panes=[("%1", 100), ("%2", 200)],
            ps=[(200, 1, "Ss", "ttys002"), (201, 200, "S+", "ttys002")],
            pgrep={"pi": [201]},
        )
        self.assertIsNone(pane)

    def test_prefers_exact_cwd_match_over_unrelated_last_pane(self):
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/shannon",
            panes=[
                ("%1", 100, 0, "/code/shannon"),
                ("%2", 200, 1, "/code/tasks"),
                ("%3", 300, 0, "/code/shannon"),
            ],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),
                (201, 200, "S+", "ttys002"),
                (300, 1, "Ss", "ttys003"),
                (301, 300, "S+", "ttys003"),
            ],
            pgrep={"pi": [201, 301]},
        )
        self.assertEqual(pane, "%3")

    def test_prefers_exact_cwd_over_ancestor_and_closer_ancestor_over_distant(self):
        ps = [
            (100, 1, "Ss", "ttys001"),
            (200, 1, "Ss", "ttys002"),
            (201, 200, "S+", "ttys002"),
            (300, 1, "Ss", "ttys003"),
            (301, 300, "S+", "ttys003"),
            (400, 1, "Ss", "ttys004"),
            (401, 400, "S+", "ttys004"),
        ]

        # Exact match beats ancestor.
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/mono/pkg",
            panes=[
                ("%1", 100, 0, "/code/mono/pkg"),
                ("%2", 200, 1, "/code/mono"),
                ("%3", 300, 0, "/code/mono/pkg"),
                ("%4", 400, 0, "/code"),
            ],
            ps=ps,
            pgrep={"pi": [201, 301, 401]},
        )
        self.assertEqual(pane, "%3")

        # Closer ancestor beats distant ancestor, and both beat unrelated.
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/mono/pkg/sub",
            panes=[
                ("%1", 100, 0, "/code/mono/pkg/sub"),
                ("%2", 200, 0, "/code"),
                ("%3", 300, 0, "/code/mono"),
                ("%4", 400, 1, "/other"),
            ],
            ps=ps,
            pgrep={"pi": [201, 301, 401]},
        )
        self.assertEqual(pane, "%3")

        # Neovim at repo root matches agent in subdirectory over unrelated.
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/mono",
            panes=[
                ("%1", 100, 0, "/code/mono"),
                ("%2", 200, 1, "/other"),
                ("%3", 300, 0, "/code/mono/pkg"),
                ("%4", 400, 0, "/"),
            ],
            ps=ps,
            pgrep={"pi": [201, 301, 401]},
        )
        self.assertEqual(pane, "%3")

    def test_cwd_prefix_requires_path_boundary_and_ignores_root(self):
        ps = [
            (100, 1, "Ss", "ttys001"),
            (200, 1, "Ss", "ttys002"),
            (201, 200, "S+", "ttys002"),
            (300, 1, "Ss", "ttys003"),
            (301, 300, "S+", "ttys003"),
        ]
        # `/code/repo` must not match `/code/repo-other`, and `/` must not
        # count as a nested match; `pane_last` therefore breaks the tie.
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/repo-other",
            panes=[
                ("%1", 100, 0, "/code/repo-other"),
                ("%2", 200, 0, "/code/repo"),
                ("%3", 300, 1, "/other"),
            ],
            ps=ps,
            pgrep={"pi": [201, 301]},
        )
        self.assertEqual(pane, "%3")

        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/repo",
            panes=[
                ("%1", 100, 0, "/code/repo"),
                ("%2", 200, 0, "/"),
                ("%3", 300, 1, "/other"),
            ],
            ps=ps,
            pgrep={"pi": [201, 301]},
        )
        self.assertEqual(pane, "%3")

    def test_handles_spaces_trailing_slashes_and_symlinks_in_cwd(self):
        with tempfile.TemporaryDirectory() as tmp:
            real_dir = Path(tmp) / "My Project"
            real_dir.mkdir()
            link_dir = Path(tmp) / "link"
            link_dir.symlink_to(real_dir)

            pane = self.get_pane(
                current_pane="%1",
                nvim_cwd=str(link_dir) + "/",
                panes=[
                    ("%1", 100, 0, str(link_dir)),
                    ("%2", 200, 1, "/other"),
                    ("%3", 300, 0, str(real_dir)),
                ],
                ps=[
                    (100, 1, "Ss", "ttys001"),
                    (200, 1, "Ss", "ttys002"),
                    (201, 200, "S+", "ttys002"),
                    (300, 1, "Ss", "ttys003"),
                    (301, 300, "S+", "ttys003"),
                ],
                pgrep={"pi": [201, 301]},
            )
            self.assertEqual(pane, "%3")

    def test_prefers_last_visited_pane_on_cwd_tie(self):
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/tasks",
            panes=[
                ("%1", 100, 0, "/code/tasks"),
                ("%2", 200, 0, "/code/tasks"),
                ("%3", 300, 1, "/code/tasks"),
            ],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),
                (201, 200, "S+", "ttys002"),
                (300, 1, "Ss", "ttys003"),
                (301, 300, "S+", "ttys003"),
            ],
            pgrep={"pi": [201, 301]},
        )
        self.assertEqual(pane, "%3")

    def test_prefers_shallower_depth_on_cwd_and_last_tie(self):
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/tasks",
            panes=[
                ("%1", 100, 0, "/code/tasks"),
                ("%2", 200, 0, "/code/tasks"),
                ("%3", 300, 0, "/code/tasks"),
            ],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),
                (201, 200, "S+", "ttys002"),   # wrapper 1
                (202, 201, "Ss+", "ttys010"),  # wrapper 2
                (203, 202, "Ss+", "ttys011"),  # pi at depth 3
                (300, 1, "Ss", "ttys003"),
                (301, 300, "S+", "ttys003"),   # pi at depth 1
            ],
            pgrep={"pi": [203, 301]},
        )
        self.assertEqual(pane, "%3")

    def test_preserves_agent_priority_over_cwd_and_last(self):
        pane = self.get_pane(
            current_pane="%1",
            nvim_cwd="/code/shannon",
            panes=[
                ("%1", 100, 0, "/code/shannon"),
                ("%2", 200, 0, "/code/other"),
                ("%3", 300, 1, "/code/shannon"),
            ],
            ps=[
                (100, 1, "Ss", "ttys001"),
                (200, 1, "Ss", "ttys002"),
                (201, 200, "S+", "ttys002"),   # pi in another dir
                (300, 1, "Ss", "ttys003"),
                (301, 300, "S+", "ttys003"),   # claude in same dir & last
            ],
            pgrep={"pi": [201], "claude": [301]},
            agents=["pi", "claude"],
        )
        self.assertEqual(pane, "%2")


if __name__ == "__main__":
    unittest.main()
