// What one agent has used so far this session, as last read from the engine.
export type AgentUsage = {
  /** The agent type, e.g. `agent-swarm:tester` or `Explore`. */
  type: string
  /** Fresh input tokens, written to the cache or not. */
  input: number
  /** Input tokens read from the prompt cache (much cheaper). */
  cacheRead: number
  output: number
  /** What `/cost` credited for this agent, in US dollars (an estimate). */
  usd: number
}

declare module 'claude-code' {
  interface PluginState {
    'agent-swarm': { usage: Shaped<Record<string, AgentUsage>> }
  }
}
