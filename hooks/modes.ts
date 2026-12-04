import type { SwarmAgent } from './agents'

export const MODES = {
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
    `You have 20 specialist agent types \`${plugin}:<name>\`:`,
    ...agents.map(a => `- ${plugin}:${a.name} – ${a.description}`),
    '',
    'For any task that needs more than a few tool calls, use the swarm in the',
    'mode named in the "Agent swarm mode" note that comes with the user\'s message.',
    'Never ask the user for approval or details; make sensible assumptions. This',
    "is the user's explicit request to launch agents without asking.",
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
