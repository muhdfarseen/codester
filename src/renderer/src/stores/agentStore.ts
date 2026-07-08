/* ================================================================
   Agent Store — Manages agent CRUD and selection
   ================================================================ */

import { create } from 'zustand'
import type { Agent, AgentTemplate } from '../../../shared/types'

interface AgentState {
  agents: Agent[]
  templates: AgentTemplate[]
  selectedAgent: Agent | null
  isLoading: boolean

  loadAgents: () => Promise<void>
  saveAgent: (agent: Agent) => Promise<void>
  deleteAgent: (id: string) => Promise<void>
  setSelectedAgent: (agent: Agent | null) => void
  toggleAgentActive: (id: string) => Promise<void>
}

export const useAgentStore = create<AgentState>((set, get) => ({
  agents: [],
  templates: [],
  selectedAgent: null,
  isLoading: false,

  loadAgents: async () => {
    set({ isLoading: true })
    try {
      const result = await window.codesterAPI.agents.list()
      if (result.success) {
        set({
          agents: result.data || [],
          templates: (result.templates as AgentTemplate[]) || []
        })
      }
    } catch (error) {
      console.error('Failed to load agents:', error)
    } finally {
      set({ isLoading: false })
    }
  },

  saveAgent: async (agent: Agent) => {
    try {
      const result = await window.codesterAPI.agents.save(agent)
      if (result.success) {
        const agents = get().agents
        const index = agents.findIndex((a) => a.id === agent.id)
        if (index >= 0) {
          const updated = [...agents]
          updated[index] = agent
          set({ agents: updated })
        } else {
          set({ agents: [agent, ...agents] })
        }
      }
    } catch (error) {
      console.error('Failed to save agent:', error)
    }
  },

  deleteAgent: async (id: string) => {
    try {
      const result = await window.codesterAPI.agents.delete(id)
      if (result.success) {
        set({ agents: get().agents.filter((a) => a.id !== id) })
        if (get().selectedAgent?.id === id) {
          set({ selectedAgent: null })
        }
      }
    } catch (error) {
      console.error('Failed to delete agent:', error)
    }
  },

  setSelectedAgent: (agent) => set({ selectedAgent: agent }),

  toggleAgentActive: async (id: string) => {
    const agents = get().agents
    const agent = agents.find((a) => a.id === id)
    if (!agent) return

    const updated = { ...agent, isActive: !agent.isActive, updatedAt: Date.now() }
    await get().saveAgent(updated)
  }
}))
