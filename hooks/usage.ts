import type { AgentInfo } from 'claude-code'

import type { AgentUsage } from '../types'

const PREFIX = 'agent-swarm:'

// Reads one agent's totals off the engine's record of it.
export const usageOf = (agent: AgentInfo): AgentUsage => {
  let input = 0
  let cacheRead = 0
  let output = 0
  for (const u of agent.usage ?? []) {
    input += u.input_tokens + u.cache_creation_input_tokens
    cacheRead += u.cache_read_input_tokens
    output += u.output_tokens
  }

  return { type: agent.type, input, cacheRead, output, usd: agent.cost?.usd ?? 0 }
}

type Row = { label: string; runs: number; input: number; cacheRead: number; output: number; usd: number }

const fmt = (n: number): string => n.toLocaleString('en-US')
const usd = (n: number): string => (n < 0.01 && n > 0 ? '<$0.01' : `$${n.toFixed(2)}`)
const pad = (s: string, w: number, right = false): string =>
  right ? s.padStart(w) : s.padEnd(w)

// The /swarm usage table: one row per swarm agent type, one for other agents,
// totals, and the main conversation's cost for comparison.
export const usageReport = (
  agents: Readonly<Record<string, AgentUsage>>,
  sessionUsd: number | undefined,
): string => {
  const byType = new Map<string, Row>()
  for (const a of Object.values(agents)) {
    const label = a.type.startsWith(PREFIX) ? a.type.slice(PREFIX.length) : 'other agents'
    const row = byType.get(label) ?? { label, runs: 0, input: 0, cacheRead: 0, output: 0, usd: 0 }
    row.runs += 1
    row.input += a.input
    row.cacheRead += a.cacheRead
    row.output += a.output
    row.usd += a.usd
    byType.set(label, row)
  }

  const swarm = [...byType.values()]
    .filter(r => r.label !== 'other agents')
    .sort((a, b) => b.usd - a.usd || b.output - a.output)
  if (swarm.length === 0) {
    return 'No swarm agent has run in this session yet. (Counting starts at session start; /clear or a restart resets it.)'
  }

  const other = byType.get('other agents')
  const sum = (rows: Row[], label: string): Row =>
    rows.reduce(
      (t, r) => ({
        label,
        runs: t.runs + r.runs,
        input: t.input + r.input,
        cacheRead: t.cacheRead + r.cacheRead,
        output: t.output + r.output,
        usd: t.usd + r.usd,
      }),
      { label, runs: 0, input: 0, cacheRead: 0, output: 0, usd: 0 },
    )
  const total = sum(swarm, 'Swarm total')
  const allAgentsUsd = total.usd + (other?.usd ?? 0)

  const rows = [...swarm, total, ...(other ? [other] : [])]
  const w = Math.max(12, ...rows.map(r => r.label.length))
  const line = (r: Row): string =>
    [
      pad(r.label, w),
      pad(String(r.runs), 4, true),
      pad(fmt(r.input), 11, true),
      pad(fmt(r.cacheRead), 12, true),
      pad(fmt(r.output), 9, true),
      pad(usd(r.usd), 8, true),
    ].join('  ')
  const header = [
    pad('Agent', w), pad('Runs', 4, true), pad('Input', 11, true),
    pad('Cache read', 12, true), pad('Output', 9, true), pad('~Cost', 8, true),
  ].join('  ')

  const out = [header, '-'.repeat(header.length), ...swarm.map(line), '-'.repeat(header.length), line(total)]
  if (other) out.push(line(other))
  if (sessionUsd !== undefined) {
    out.push('', `Main conversation: ~${usd(Math.max(0, sessionUsd - allAgentsUsd))}   Whole session: ~${usd(sessionUsd)}`)
  }
  out.push('', 'Costs are /cost estimates. Cache reads cost about a tenth of fresh input. Counting starts at session start.')

  return out.join('\n')
}
