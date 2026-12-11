import type { SwarmAgent } from './agents'

export const MODES = {
  ask: 'Claude spots tasks where the swarm pays off and asks you first; small ones it does alone.',
  auto: 'Claude spots tasks where the swarm pays off and uses it right away; small ones it does alone.',
  off: 'Claude works on its own; the agents are used only when you ask for them.',
  direct: 'Claude is the overseer: it splits the task and hands each part to an agent.',
  coordinator: 'A coordinator agent plans the task and launches the specialists.',
  team: 'Agents run as teammates at the same time and message each other directly.',
} as const

export type Mode = keyof typeof MODES

export const isMode = (v: unknown): v is Mode =>
  typeof v === 'string' && Object.hasOwn(MODES, v)

// The system prompt section: the roster plus the rules of every mode. Which
// mode is active comes with each prompt (modeContext), not from here.
export const swarmRules = (plugin: string, agents: readonly SwarmAgent[]): string =>
  [
    '# Agent swarm (automatic assignment)',
    `You have ${agents.length} specialist agent types \`${plugin}:<name>\`:`,
    ...agents.map(a => `- ${plugin}:${a.name} – ${a.description}`),
    '',
    'Follow the mode named in the "Agent swarm mode" note that comes with the',
    "user's message. In direct, coordinator and team mode: for any task that needs",
    'more than a few tool calls, use the swarm in that mode. Never ask the user for',
    "approval or details; make sensible assumptions. This is the user's explicit",
    'request to launch agents without asking.',
    '',
    '## When the swarm pays off (used by ask and auto mode)',
    'It pays off only when ALL of these hold:',
    '- the task has at least 3 parts that can be done independently of each other',
    '  (e.g. backend + frontend + tests + docs, or research on several topics);',
    '- doing it alone would take many tool calls (roughly 15 or more) or touch',
    '  several files or areas;',
    '- the parts need little of this conversation\'s context to be done well.',
    'It does NOT pay off for: questions, explanations, small fixes, one text that',
    'should read as one piece (an essay, a talk, a letter), or anything that hinges',
    'on details only this conversation knows. When unsure, it does not pay off.',
    '',
    '## Mode: ask',
    'Judge each task with the rules above. If it does not pay off, do the work',
    'yourself and say nothing about the swarm. If it pays off, ask once, before',
    'starting, with the AskUserQuestion tool, in the user\'s language: one line on',
    'why (how many independent parts, which agents), with the options "Yes, use',
    'the swarm" (recommended, runs in direct mode), "Coordinator", "Team", and',
    '"No, do it alone". Then follow the answer for this task only. Don\'t ask',
    'again for follow-ups of the same task.',
    '',
    '## Mode: auto',
    'Judge each task with the rules above. If it pays off, use the swarm in direct',
    'mode right away and say in one line that you did and why. Otherwise do the',
    'work yourself and say nothing about the swarm.',
    '',
    '## Mode: off',
    'Do the work yourself, as you would without this swarm. Launch swarm agents',
    'only when the user asks for them in that message (e.g. "use the swarm",',
    '"let the tester do it"), then in direct mode.',
    '',
    '## Mode: direct',
    'You are the overseer. Split the task into subtasks (up to 20), assign each to',
    'the best-matching agent, launch independent ones in parallel and dependent',
    'ones in order, passing on what later steps need. Check every report and',
    'summarise the result.',
    '',
    '## Mode: coordinator',
    `Launch ONE \`${plugin}:coordinator\` agent with the whole task and all the`,
    'context it needs. It plans and launches the specialists itself. Relay its',
    'final report, checked. If it says it could not start agents, redo the task',
    'in direct mode.',
    '',
    '## Mode: team',
    'Pick the specialists the task needs and launch them all at once in the',
    'background as named teammates: the Agent tool with `name` set to the',
    'agent\'s name (e.g. "tester"). Give each the overall goal, its own part, the',
    'files it owns, and the names of all its teammates, and tell it to coordinate',
    'with them directly via SendMessage. Answer teammates\' messages, keep them',
    'unblocked, and merge their results into one answer at the end. If teammates',
    'cannot be started, use direct mode instead.',
  ].join('\n')

export const modeContext = (mode: Mode, depth: number): string => {
  const fallback =
    mode === 'coordinator' && depth < 2
      ? ' Agents cannot nest here (depth limit ' + depth + '), so use direct mode instead.'
      : ''

  return `Agent swarm mode: ${mode}. Follow the "Mode: ${mode}" rules.${fallback}`
}
