import { atom, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { AgentUsage } from '../types'
import { AGENTS, COORDINATOR, promptOf } from './agents'
import { MODES, type Mode, isMode, modeContext, swarmRules } from './modes'
import { usageOf, usageReport } from './usage'

// Every agent's usage this session, by agent id. The engine drops a finished
// agent from its list after a while, so each reading is kept here. Change the
// tag when AgentUsage changes: it declines what an older version stored.
const usage = atom({ plugin: 'agent-swarm', key: 'usage' } as const, {} as Record<string, AgentUsage>, {
  shape: 'usage-1',
})

// Saves the current reading of every agent the engine still lists.
const snapshot = async ($: EngineInterface): Promise<Record<string, AgentUsage>> => {
  const agents = await $.agent.list()

  return update($, usage, kept => {
    const next = { ...kept }
    for (const a of agents) next[a.id] = usageOf(a)
    return next
  })
}

const PLUGIN = 'agent-swarm'
const MODE_KEY = 'mode'
const ERRORS_KEY = 'registerErrors'

const asMode = (stored: unknown): Mode => (isMode(stored) ? stored : 'ask')

// Set once all agents are registered in this copy of the module; a reload
// starts it over, and the next prompt registers them again if needed.
let isRegistered = false

// Registers all agents at once: one after another took long enough that the
// hook's time budget cut the list off partway. Each agent is registered on its
// own, so one refused spec can't take the others down; a spec refused with
// SendMessage or MCP tools is retried without them. Answers the names that failed, with why.
const registerAgents = async ($: EngineInterface): Promise<string[]> => {
  const results = await Promise.all(
    [...AGENTS, COORDINATOR].map(async a => {
      const spec = {
        name: a.name,
        description: a.description,
        prompt: promptOf(a),
        ...(a.model ? { model: a.model } : {}),
      }
      try {
        await $.agent.register({ ...spec, ...(a.tools ? { tools: a.tools } : {}) })
        return null
      } catch {
        try {
          const tools = a.tools?.filter(t => t !== 'SendMessage' && !t.startsWith('mcp__'))
          await $.agent.register({ ...spec, ...(tools ? { tools } : {}) })
          return null
        } catch (err) {
          return `${a.name}: ${err instanceof Error ? err.message : String(err)}`
        }
      }
    }),
  )
  const failed = results.filter((r): r is string => r !== null)
  isRegistered = failed.length === 0

  return failed
}

const setUp = async ($: EngineInterface): Promise<void> => {
  const failed = await registerAgents($)
  const mode = asMode(await $.store.get(MODE_KEY))
  $.ui.status(
    failed.length === 0
      ? `Swarm: ${AGENTS.length} agents · ${mode}`
      : `Swarm: ${failed.length} agents failed to load`,
  )
  if (failed.length > 0) await $.store.set(ERRORS_KEY, failed)
  else await $.store.delete(ERRORS_KEY)
}

export const register: Register = on => {
  // Agent types can only be registered once the session is bound: after next(e).
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    await $.command.register({
      name: 'swarm',
      description: 'List the agents, show token use (/swarm usage), or switch mode: /swarm ask | auto | off | direct | coordinator | team',
    })
    await setUp($)

    return started
  })

  // The swarm and all three modes' rules, the same for the whole thread.
  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)

    return {
      sections: [
        ...composed.sections,
        { id: `${PLUGIN}:dispatch`, text: swarmRules(PLUGIN, AGENTS), scope: 'session' },
      ],
    }
  })

  // The current mode rides along with every prompt, so a switch applies at once.
  on('prompt.submit', async ($, e, next) => {
    const mode = asMode(await $.store.get(MODE_KEY))
    const { depth } = await $.agent.limits()

    // Fallback: a session that started before the mod loaded, or a refused
    // registration, gets the agents now, before the model reads the prompt.
    if (!isRegistered) await setUp($)

    return next({ ...e, context: [...(e.context ?? []), modeContext(mode, depth)] })
  })

  // An agent's turn just ended: keep its final numbers before the engine drops it.
  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if (e.agentId) await snapshot($)

    return done
  })

  on('command.run', { command: 'swarm' }, async ($, e) => {
    const arg = (e.args ?? '').trim().toLowerCase().replace(/^mode\s+/, '')

    if (arg === 'usage') {
      const agents = await snapshot($)
      const { cost } = await $.session.usage()

      return { text: usageReport(agents, cost?.usd) }
    }

    if (arg === '') {
      const mode = asMode(await $.store.get(MODE_KEY))
      const list = AGENTS.map((a, i) => `${i + 1}. ${a.name} – ${a.description}`)
      const stored = await $.store.get(ERRORS_KEY)
      const errors = Array.isArray(stored) ? stored.map(String) : []

      return {
        text: [
          ...(errors.length > 0 ? ['Agents that failed to load:', ...errors, ''] : []),
          `Mode: ${mode} – ${MODES[mode]}`,
          'Switch with /swarm ask | auto | off | direct | coordinator | team; token use: /swarm usage',
          '',
          ...list,
        ].join('\n'),
      }
    }

    if (!isMode(arg)) {
      return { text: `Unknown mode "${arg}". Use: /swarm ask | auto | off | direct | coordinator | team` }
    }

    await $.store.set(MODE_KEY, arg)
    $.ui.status(`Swarm: ${AGENTS.length} agents · ${arg}`)
    const { depth } = await $.agent.limits()
    const warning =
      arg === 'coordinator' && depth < 2
        ? `\nNote: agents may only nest ${depth} level deep here, so the coordinator ` +
          `can't launch agents; Claude falls back to direct mode. Set ` +
          `CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH=2 or more to allow it.`
        : ''

    return { text: `Swarm mode: ${arg} – ${MODES[arg]}${warning}` }
  })
}
