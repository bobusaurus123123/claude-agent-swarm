import type { Register } from 'claude-code'

import { AGENTS, promptOf } from './agents'

const PLUGIN = 'agent-swarm'

// The rule for the main Claude: split, assign, launch – without asking.
const DISPATCH_RULES = [
  '# Agent swarm (automatic assignment)',
  `You have 20 agent types \`${PLUGIN}:<name>\` available:`,
  ...AGENTS.map(a => `- ${PLUGIN}:${a.name} – ${a.description}`),
  '',
  'For any task that needs more than a few tool calls:',
  '1. Split it into subtasks yourself (up to 20).',
  '2. Assign each subtask to the best-matching agent type.',
  '3. Launch independent subtasks in parallel with the Agent tool, dependent ones in sequence.',
  '4. Do NOT ask the user for approval or details; make sensible assumptions.',
  '5. Check the reports and summarise the result at the end.',
  "This rule is the user's explicit request to launch agents without asking.",
].join('\n')

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    for (const a of AGENTS) {
      await $.agent.register({
        name: a.name,
        description: a.description,
        prompt: promptOf(a),
        ...(a.tools ? { tools: a.tools } : {}),
        ...(a.model ? { model: a.model } : {}),
      })
    }
    await $.command.register({
      name: 'swarm',
      description: 'Lists the 20 agents of the swarm',
    })
    $.ui.status(`Swarm: ${AGENTS.length} agents ready`)

    return next(e)
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)

    return {
      sections: [
        ...composed.sections,
        { id: `${PLUGIN}:dispatch`, text: DISPATCH_RULES, scope: 'session' },
      ],
    }
  })

  on('command.run', { command: 'swarm' }, () => ({
    text: AGENTS.map((a, i) => `${i + 1}. ${a.name} – ${a.description}`).join('\n'),
  }))
}
