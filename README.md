<h3 align="center">
  <img src="docs/assets/logo.svg" width="80" alt="Kanban" /><br />
  Kanban
</h3>

<p align="center">A ticket board for kagan.</p>

<p align="center">
  <a href="#install">Install</a> · <a href="#usage">Guide</a> · <a href="https://kagan.sh">kagan.sh</a>
</p>

<p align="center">
  <img src="docs/assets/demo.gif" alt="Kanban in kagan" width="900" />
</p>

---

Kanban adds a ticket board to [kagan](https://kagan.sh). A ticket holds one or more threads and moves
through four stages: Backlog, In progress, Review and Done. The board keeps the tickets of each
project in its own SQLite file. A ticket is separate from the status of its threads.

| The board | |
| --- | --- |
| Stages | Backlog, In progress, Review and Done. |
| Cards | The whole card opens the ticket. Drag a card to move it. |
| Ranking | Drop a card on the top or bottom edge of a Backlog card. The order is the priority. |
| Sub-tickets | Drop a card on the middle of another card. |
| Threads | Drag a thread onto a card to attach it. A thread on no ticket is loose. |
| Start gates | A story needs acceptance criteria. A bug needs steps to reproduce. |
| Handoff | Ask a thread for a handoff. Start the next thread from the handoff. |
| GitHub | Link a repository. Import open issues once. Read the pull request of a branch. |
| History | Each ticket keeps its comments, blockers, sub-tickets and stage history. |

## Install

```sh
kg plugin install git:https://github.com/kagan-sh/kanban@main
```

Approve the powers on the install screen. Open **Board** on the rail, or press Command-Shift-K.
Click **New ticket**, type a title and press Enter.

The plugin asks for the `gh` power, the `threads` area, the `database` area and the `process` area.
[SECURITY.md](SECURITY.md) says what they reach.

## Usage

| Task | How |
| --- | --- |
| Move a ticket | Drag the card onto a column, or run `kg kanban move <stage> [ticket]`. |
| Open the ticket of the thread on screen | Press Command-I. |
| Hand off to a new thread | Open the ticket, select **Hand off**, then choose a persona. |
| Assign a persona | Set **Default persona** for a stage. Start a thread in that stage. |
| Work with a personas repository | Set **Personas folder**. The plugin reads this folder and never writes to it. |

```sh
kg kanban list --json
kg kanban ticket add "Title" --desc "Text" --kind story
kg kanban ticket show '#1'
kg kanban ticket comment '#1' "A decision"
kg kanban move review '#1'
kg kanban move done '#1' --wont-do
kg kanban repos link owner/name
kg kanban repos import owner/name 123
```

- `#N` is a ticket number in the project. A ticket id and a thread id also work.
- Add `--json` for one JSON document.
- Run `kg kanban --help` for every command.

Settings:

| Setting | Effect |
| --- | --- |
| Program for new threads | The program a thread starts with. |
| Personas folder | One markdown file for each persona. The plugin ships no persona. |
| Default persona | The persona for a thread started in Backlog, In progress or Review. |
| Auto-link GitHub remote | Link the remote of the project. |
| Show the pull request of a ticket's branch | Turn this off to stop the `gh pr list` read. |
| Agents add tickets | Turn this off to make an agent ticket a proposal. |
| Agents move tickets | Turn this off to make an agent move a proposal. |
| Agents can move to Done | Allow an agent to move to Done, delete a ticket or archive a thread. Done archives every live thread. |

## For agents

An agent reads the ticket before it starts, and again before a move:

```sh
kg kanban ticket show
```

The plugin ships the `kanban` skill and the `kg kanban` commands. Agent instructions are in the
manifest. An agent does not create a ticket without the person, and it does not move a ticket to Done
while **Agents can move to Done** is off.

## Platforms

| System | Status |
| --- | --- |
| macOS | Works. CI runs the tests and `kg plugin check`. |
| Windows | Works. CI runs the tests and `kg plugin check`. |
| Linux | Works. CI runs the tests and `kg plugin check`. |

The board needs kagan, and kagan draws it. The GitHub features need `gh` on the PATH and a login.
Without `gh`, link, import and the pull request read stop with a message.

## Docs

- [Host gaps](GAPS.md): what the plugin API does not do yet.
- [Changelog](CHANGELOG.md)
- [Security and powers](SECURITY.md)
- [Agent skill](skills/kanban/SKILL.md)
- [kagan](https://kagan.sh)

## License

MIT. See [LICENSE](LICENSE).
