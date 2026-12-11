import { expect, mock, test } from 'claude-code/testing'

test('registers 26 agents and the /swarm command', async ($, on) => {
  const agents: string[] = []
  mock.store(on)
  on('agent.register', (_, e) => {
    agents.push(e.name)
    return { value: { agent: `agent-swarm:${e.name}` } }
  })
  on('command.register', () => ({ value: { command: 'swarm' } }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect(agents.length).toBe(26)
  expect(agents).toContain('coordinator')
})

test('a spec refused for SendMessage is retried without it', async ($, on) => {
  const agents: string[] = []
  mock.store(on)
  on('agent.register', (_, e) => {
    if (e.tools?.includes('SendMessage')) throw new Error('unknown tool SendMessage')
    agents.push(e.name)
    return { value: { agent: `agent-swarm:${e.name}` } }
  })
  on('command.register', () => ({ value: { command: 'swarm' } }))
  on('ui.status', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))

  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  expect(agents.length).toBe(26)
})

test('a prompt registers the agents if the session start did not', async ($, on) => {
  const agents: string[] = []
  mock.store(on)
  on('agent.register', (_, e) => {
    agents.push(e.name)
    return { value: { agent: `agent-swarm:${e.name}` } }
  })
  on('ui.status', () => ({ value: undefined }))
  on('agent.limits', () => ({ value: { concurrent: 20, depth: 3, isBackgroundEnabled: true } }))
  on('prompt.submit', (_, e) => ({ text: e.text }))

  await $.prompt.submit({ text: 'hello' } as never)

  expect(agents.length).toBe(26)
})

test('a mode switch reaches the next prompt', async ($, on) => {
  let seen: readonly string[] = []
  mock.store(on)
  on('ui.status', () => ({ value: undefined }))
  on('agent.limits', () => ({ value: { concurrent: 20, depth: 3, isBackgroundEnabled: true } }))
  on('prompt.submit', (_, e) => {
    seen = e.context ?? []
    return { text: e.text }
  })

  const before = await $.command.run({ command: 'swarm' } as never)
  expect(before.text).toContain('Mode: ask')

  const switched = await $.command.run({ command: 'swarm', args: 'team' } as never)
  expect(switched.text).toContain('Swarm mode: team')

  await $.prompt.submit({ text: 'build a quiz app' } as never)
  expect(seen.join(' ')).toContain('Agent swarm mode: team')

  const bad = await $.command.run({ command: 'swarm', args: 'chaos' } as never)
  expect(bad.text).toContain('Unknown mode')
})

test('coordinator mode falls back when agents cannot nest', async ($, on) => {
  let seen: readonly string[] = []
  mock.store(on, { mode: 'coordinator' })
  on('agent.limits', () => ({ value: { concurrent: 20, depth: 1, isBackgroundEnabled: true } }))
  on('prompt.submit', (_, e) => {
    seen = e.context ?? []
    return { text: e.text }
  })

  await $.prompt.submit({ text: 'refactor everything' } as never)
  expect(seen.join(' ')).toContain('use direct mode instead')
})

test('ask is the default, and switching to off works', async ($, on) => {
  let seen: readonly string[] = []
  mock.store(on)
  on('ui.status', () => ({ value: undefined }))
  on('agent.limits', () => ({ value: { concurrent: 20, depth: 3, isBackgroundEnabled: true } }))
  on('prompt.submit', (_, e) => {
    seen = e.context ?? []
    return { text: e.text }
  })

  await $.prompt.submit({ text: 'fix a typo' } as never)
  expect(seen.join(' ')).toContain('Agent swarm mode: ask')

  await $.command.run({ command: 'swarm', args: 'direct' } as never)
  const back = await $.command.run({ command: 'swarm', args: 'off' } as never)
  expect(back.text).toContain('Swarm mode: off')

  await $.prompt.submit({ text: 'fix another typo' } as never)
  expect(seen.join(' ')).toContain('Agent swarm mode: off')
})

const agent = (id: string, type: string, input: number, output: number, usd: number) => ({
  id, type, description: '', status: 'idle', kind: 'local_agent', taskStatus: 'completed',
  label: '', startTime: 0, cwd: '/', tokenCount: 0, tokenSamples: [],
  usage: [{ model: 'm', input_tokens: input, output_tokens: output, cache_read_input_tokens: 1000, cache_creation_input_tokens: 0 }],
  cost: { usd },
})

test('/swarm usage sums tokens per swarm agent and keeps finished ones', async ($, on) => {
  mock.store(on)
  let listed: unknown[] = [
    agent('a1', 'agent-swarm:tester', 5000, 800, 0.4),
    agent('a2', 'agent-swarm:tester', 3000, 200, 0.2),
    agent('a3', 'agent-swarm:writer', 2000, 1500, 0.1),
    agent('a4', 'Explore', 1000, 100, 0.05),
  ]
  on('agent.list', () => ({ value: listed }) as never)
  on('session.usage', () => ({ value: { startedAt: 0, context: {}, rateLimits: [], cost: { usd: 2 } } }) as never)

  // A first look saves every listed agent; later the engine drops the finished ones.
  await $.command.run({ command: 'swarm', args: 'usage' } as never)
  listed = []

  const report = (await $.command.run({ command: 'swarm', args: 'usage' } as never)).text ?? ''
  expect(report).toContain('tester')
  expect(report).toContain('8,000')
  expect(report).toContain('writer')
  expect(report).toContain('Swarm total')
  expect(report).toContain('other agents')
  expect(report).toContain('Main conversation: ~$1.25')
})

test('/swarm usage says so when no swarm agent ran', async ($, on) => {
  mock.store(on)
  on('agent.list', () => ({ value: [] }) as never)
  on('session.usage', () => ({ value: { startedAt: 0, context: {}, rateLimits: [] } }) as never)

  const report = (await $.command.run({ command: 'swarm', args: 'usage' } as never)).text ?? ''
  expect(report).toContain('No swarm agent has run')
})
