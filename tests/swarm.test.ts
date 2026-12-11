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
