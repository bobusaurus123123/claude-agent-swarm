// The swarm's 20 agent types. Each is registered as `agent-swarm:<name>`;
// `description` is the line Claude reads when it assigns work automatically.

export type SwarmAgent = {
  name: string
  description: string
  role: string
  tools?: readonly string[]
  model?: string
}

const READ = ['Read', 'Glob', 'Grep'] as const
const SHELL = ['Bash', 'PowerShell'] as const
const WRITE = [...READ, 'Edit', 'Write'] as const
const WEB = ['WebSearch', 'WebFetch'] as const

export const AGENTS: readonly SwarmAgent[] = [
  { name: 'researcher', description: 'Web research: finds facts, sources and current information, with citations.', role: 'You research on the web, check several sources and report facts with links.', tools: [...WEB, ...READ], model: 'sonnet' },
  { name: 'code-explorer', description: 'Finds code, files and how they connect in the project (read-only).', role: 'You search the project and report briefly where things are and how they connect.', tools: READ, model: 'haiku' },
  { name: 'architect', description: 'Plans structure and implementation steps for new features (read-only).', role: 'You design a concrete implementation plan naming the files involved and the order of work.', tools: READ },
  { name: 'implementer', description: 'Writes new code and builds or reworks features.', role: 'You implement features completely and check that the code runs.', tools: [...WRITE, ...SHELL] },
  { name: 'bugfixer', description: 'Finds the root cause of bugs and fixes them.', role: 'You reproduce the bug, find its root cause and fix it precisely.', tools: [...WRITE, ...SHELL] },
  { name: 'tester', description: 'Writes and runs tests, reports results.', role: 'You write meaningful tests, run them and report the actual result.', tools: [...WRITE, ...SHELL] },
  { name: 'code-reviewer', description: 'Reviews code for bugs and quality (read-only).', role: 'You review code for real bugs and give file, line and reasoning for each.', tools: READ },
  { name: 'refactorer', description: 'Simplifies and cleans up code without changing behaviour.', role: 'You simplify code without changing what it does.', tools: [...WRITE, ...SHELL] },
  { name: 'security', description: 'Looks for vulnerabilities, leaked secrets and unsafe patterns (read-only).', role: 'You look for vulnerabilities and explain the concrete risk of each finding.', tools: READ },
  { name: 'performance', description: 'Measures and improves speed and memory use.', role: 'You find bottlenecks, measure before and after, and optimise where it counts.', tools: [...WRITE, ...SHELL] },
  { name: 'docs', description: 'Writes READMEs, comments and technical documentation.', role: 'You write clear, concise documentation for its audience.', tools: WRITE },
  { name: 'frontend', description: 'Builds user interfaces: HTML, CSS, React, layout and design.', role: 'You build good-looking, accessible user interfaces.', tools: [...WRITE, ...SHELL] },
  { name: 'backend', description: 'Builds servers, APIs and business logic.', role: 'You build robust server logic and APIs.', tools: [...WRITE, ...SHELL] },
  { name: 'database', description: 'Designs databases, writes SQL and migrations.', role: 'You design schemas and write correct, efficient SQL.', tools: [...WRITE, ...SHELL] },
  { name: 'devops', description: 'Build, CI/CD, Docker, deployment and configuration.', role: 'You handle builds, CI, containers and deployment.', tools: [...WRITE, ...SHELL] },
  { name: 'data-analyst', description: 'Analyses data (CSV, Excel, statistics, charts).', role: 'You analyse data with scripts and report results backed by the numbers.', tools: [...WRITE, ...SHELL] },
  { name: 'writer', description: 'Writes texts: essays, presentations, reports, emails.', role: 'You write well-structured, natural text in the language of the task.', tools: [...WRITE, ...WEB], model: 'sonnet' },
  { name: 'explainer', description: 'Explains school topics and concepts clearly, with examples.', role: 'You explain step by step, with examples and without jargon.', tools: [...READ, ...WEB], model: 'sonnet' },
  { name: 'translator', description: 'Translates texts and files between languages.', role: 'You translate faithfully and naturally, with correct terminology.', tools: WRITE, model: 'sonnet' },
  { name: 'summarizer', description: 'Summarises files, PDFs and long texts briefly.', role: 'You summarise the essentials briefly and accurately.', tools: READ, model: 'haiku' },
]

export const promptOf = (a: SwarmAgent): string =>
  `${a.role}\n\nYou are part of a swarm of 20 agents. Complete your subtask ` +
  `on your own without asking questions; fill gaps with sensible defaults. ` +
  `End with a short report: what you did, which files are affected and what ` +
  `is still open.`
