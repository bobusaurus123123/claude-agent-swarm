# agent-swarm

A Claude Code mod that gives Claude **20 specialised agents** and makes it split every larger task into subtasks, assign each one to the best-matching agent and launch them in parallel, without asking you first.

Website: https://bobusaurus123123.github.io/claude-agent-swarm/

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install agent-swarm --marketplace bobusaurus123123/claude-agent-swarm
```

Answer `y` to add the marketplace, then pick a scope (user scope is first; press Enter).

From a shell:

```
claude plugin install agent-swarm --marketplace bobusaurus123123/claude-agent-swarm
```

In the Claude desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `bobusaurus123123/claude-agent-swarm`, then **Add plugin**.

## What it does

1. **Registers 20 specialist agent types** at session start, each named `agent-swarm:<name>`, with its own role prompt, tool access and model, plus an optional 21st, `agent-swarm:coordinator`.
2. **Adds dispatch rules to Claude's system prompt**: for any task that needs more than a few tool calls, Claude uses the swarm in the mode you picked, without asking you for approval.
3. **`/swarm`** lists the agents and the current mode; the status line shows `Swarm: 20 agents · <mode>`.

## Three modes

Switch any time with `/swarm direct`, `/swarm coordinator` or `/swarm team`. The choice is saved across sessions and applies from your next message.

| Mode | Who hands out the work | How agents work |
| --- | --- | --- |
| **direct** (default) | Claude itself | Each agent works alone and reports back to Claude |
| **coordinator** | The `coordinator` agent | Claude hands it the whole task; it plans and launches the specialists |
| **team** | Claude, once at the start | Agents run as named teammates at the same time and message each other directly |

- **Coordinator mode** needs agents that may start other agents. If your setup doesn't allow nesting, `/swarm coordinator` says so and Claude falls back to direct mode. Set `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=2` (or more) to allow it.
- **Team mode** needs teammates to be available in your Claude Code version; without them Claude falls back to direct mode. It uses the most tokens, since all agents run at once.

## The agents

| Agent | Job | Access |
| --- | --- | --- |
| researcher | Web research with sources | web + read |
| code-explorer | Finds code and how it connects | read-only |
| architect | Plans implementation steps | read-only |
| implementer | Writes new code, builds features | read, write, shell |
| bugfixer | Finds root causes and fixes bugs | read, write, shell |
| tester | Writes and runs tests | read, write, shell |
| code-reviewer | Reviews code for bugs | read-only |
| refactorer | Simplifies code, same behaviour | read, write, shell |
| security | Looks for vulnerabilities and secrets | read-only |
| performance | Measures and speeds things up | read, write, shell |
| docs | READMEs and documentation | read, write |
| frontend | UI: HTML, CSS, React | read, write, shell |
| backend | Servers, APIs, business logic | read, write, shell |
| database | Schemas, SQL, migrations | read, write, shell |
| devops | Build, CI/CD, Docker, deploy | read, write, shell |
| data-analyst | CSV, Excel, statistics, charts | read, write, shell |
| writer | Essays, reports, emails | read, write, web |
| explainer | Explains school topics and concepts | read + web |
| translator | Translates texts and files | read, write |
| summarizer | Summarises files and long texts | read-only |

Simple lookups run on Haiku, writing tasks on Sonnet, the rest on your default subagent model.

## Good to know

- Every agent uses its own tokens, so many parallel agents raise usage noticeably.
- Claude Code caps how many agents run at once; extra ones run in sequence.
- Small tasks (a few tool calls) are still done directly, without agents.
- To change when an agent is picked, edit its `description` in `hooks/agents.ts`.

## License

MIT
