# Security

Report a vulnerability in a [security advisory](https://github.com/kagan-sh/kanban/security/advisories/new).
Do not open a public issue.

## Powers

The plugin asks for these powers at install:

| Power | What it can do |
|---|---|
| `gh` | Runs the GitHub CLI as your user. It can read, push, merge, comment and change repository settings. The board only runs read commands (`gh repo view`, `gh issue`, `gh search`, `gh pr list`). |
| `threads` | Reads the threads kagan lists, archives and unarchives a thread, starts a thread. |
| `database` | Reads and writes the plugin's own SQLite file under `<kagan data>/plugins/dev.kagan.kanban/`. |
| `process` | Runs the `gh` program above. |

The plugin reads one folder you choose, the personas folder, and never writes to it.
It reads thread output and events to make handoffs and the briefing. It sends no network request.

Turn off **Show the pull request of a ticket's branch** to stop the `gh pr list` read.
