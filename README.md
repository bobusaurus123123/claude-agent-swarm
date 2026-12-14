# agent-swarm

A Claude Code mod that gives Claude **25 specialised agents**. When a task is big enough to pay off, Claude splits it into subtasks, assigns each one to the best-matching agent and runs them in parallel. By default it asks you first; small tasks it keeps doing on its own.

![A task with four independent parts: Claude asks first, runs four agents in parallel, then /swarm usage shows what each one cost](docs/demo.gif)

*Animated illustration of a session; the numbers are examples.*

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

1. **Registers 25 specialist agent types** at session start, each named `agent-swarm:<name>`, with its own role prompt, tool access and model, plus an optional extra one, `agent-swarm:coordinator`.
2. **Adds swarm rules to Claude's system prompt**: when to use the swarm, and how, in the mode you picked.
3. **`/swarm`** lists the agents and the current mode; the status line shows `Swarm: 25 agents · <mode>`.
4. **`/swarm usage`** shows what the swarm cost this session: runs, input, cache reads, output and estimated cost per agent type, the swarm total, other agents, and the main conversation for comparison. Finished agents are kept, so the table covers the whole session (until `/clear` or a restart).

## When to use it, and when not

The swarm runs several agents at once. That makes big tasks faster, but every agent starts without the conversation's context and uses its own tokens. So it is worth it only for some tasks.

**It pays off when all of these hold:**

- the task has **at least 3 parts that can be done independently** (backend + frontend + tests + docs, or research on several topics);
- doing it alone would take **many steps** (roughly 15 tool calls or more) or touch several files or areas;
- the parts need **little of the conversation's context** to be done well.

| Task | Use the swarm? |
| --- | --- |
| A project with many independent parts (an app with frontend, backend, tests and docs) | **Yes**: parallel work is where it shines |
| Research on several topics at once | **Yes**: several researchers in parallel are fast |
| Auditing a codebase from several angles (security, performance, review) | **Yes**: each agent takes one angle |
| One essay, talk or letter | **No**: a text that reads as one piece is better written by one writer who knows the conversation |
| A question, an explanation, a small fix | **No**: starting agents costs more than it saves |
| Anything that hinges on details only the conversation knows | **No**: agents only see the brief Claude writes for them |

**Pros**

- **Faster on big tasks**: independent parts run at the same time.
- **Focused roles**: each agent has one job and only the access it needs; reviewers can't edit your code by accident.
- **A cleaner main conversation**: agents read files in their own context and send back a summary.
- **Cheaper models where they're enough**: lookups and summaries run on Haiku.

**Cons**

- **More tokens**: each agent starts from scratch and re-reads what it needs; team mode costs the most.
- **Lost context**: agents only know their brief, not your earlier messages.
- **Wrong guesses multiply**: in a mode that doesn't ask, a misunderstood task sends several agents the wrong way.
- **Conflicts**: two agents can touch the same file; Claude checks for this at the end.
- **Slower on small tasks**: splitting, starting and merging take longer than just doing it.

That's why the default mode, **ask**, uses these rules to spot a task that pays off and asks you before starting the swarm. When unsure, Claude counts a task as not paying off.

## Modes

Switch any time with `/swarm <mode>`. The choice is saved across sessions and applies from your next message.

**When Claude uses the swarm:**

| Mode | On a task that pays off | On a small task |
| --- | --- | --- |
| **ask** (default) | Asks you first: swarm, coordinator, team, or alone | Works alone |
| **auto** | Uses the swarm right away and says why in one line | Works alone |
| **off** | Works alone, unless you ask for the swarm in your message | Works alone |

**How the swarm runs** (these also switch it on for every larger task, without asking):

| Mode | Who hands out the work | How agents work |
| --- | --- | --- |
| **direct** | Claude itself | Each agent works alone and reports back to Claude |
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
| fact-checker | Checks claims, numbers and sources; marks each as confirmed, wrong or unverifiable | read-only + web |
| proofreader | Fixes spelling, grammar and style without changing the content | read, write |
| math-solver | Solves math and physics problems step by step and verifies the result | read, write, shell |
| study-coach | Turns notes into flashcards, quiz questions or a study plan | read, write, web |
| verifier | Runs the finished app or site, clicks through it in the browser and reports what breaks | read, shell, browser |

Simple lookups run on Haiku, writing tasks on Sonnet, the rest on your default subagent model. The fact-checker and verifier only report and never change anything, so they act as an independent check on the other agents. The verifier's browser tools exist only in the Claude desktop app; elsewhere it checks with shell commands alone.

## Good to know

- Every agent uses its own tokens, so many parallel agents raise usage noticeably.
- Claude Code caps how many agents run at once; extra ones run in sequence.
- Whether a task pays off is Claude's own judgement against the rules above, so it can misjudge one. In ask mode you can always pick "No, do it alone".
- To change when the swarm counts as worth it, edit the rules in `hooks/modes.ts`; to change when an agent is picked, edit its `description` in `hooks/agents.ts`.

## License

MIT
