/* ================================================================
   Chat Store — Manages AI chat state and streaming
   ================================================================ */

import { create } from 'zustand'
import type { ChatMessage, ModelProvider } from '../../../shared/types'
import { v4 as uuidv4 } from 'uuid'

interface ChatState {
  messages: ChatMessage[]
  isStreaming: boolean
  streamingContent: string
  selectedModel: ModelProvider
  error: string | null

  sendMessage: (content: string, agentId?: string, agentName?: string, systemPrompt?: string) => Promise<void>
  setSelectedModel: (model: ModelProvider) => void
  clearChat: () => void
  clearError: () => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  isStreaming: false,
  streamingContent: '',
  selectedModel: 'kimi-k2',
  error: null,

  sendMessage: async (content: string, agentId?: string, agentName?: string, systemPrompt?: string, workspacePath?: string | null) => {
    const { messages, selectedModel } = get()

    // Add user message
    const userMessage: ChatMessage = {
      id: uuidv4(),
      role: 'user',
      content,
      agentId,
      agentName,
      timestamp: Date.now()
    }

    const assistantMessage: ChatMessage = {
      id: uuidv4(),
      role: 'assistant',
      content: '',
      agentId,
      agentName,
      model: selectedModel,
      timestamp: Date.now(),
      isStreaming: true
    }

    set({
      messages: [...messages, userMessage, assistantMessage],
      isStreaming: true,
      streamingContent: '',
      error: null
    })

    // Set up streaming listeners
    const cleanupStream = window.codesterAPI.ai.onStream((chunk: string) => {
      set((state) => {
        const newContent = state.streamingContent + chunk
        return {
          streamingContent: newContent,
          messages: state.messages.map((m) =>
            m.id === assistantMessage.id
              ? { ...m, content: newContent }
              : m
          )
        }
      })
    })
    
    const cleanupAction = window.codesterAPI.ai.onAction((action: string) => {
      set((state) => {
        const actionText = `\n> ⚙️ **Agent Action:** ${action}\n\n`
        const newContent = state.streamingContent + actionText
        return {
          streamingContent: newContent,
          messages: state.messages.map((m) =>
            m.id === assistantMessage.id
              ? { ...m, content: newContent }
              : m
          )
        }
      })
    })

    const cleanupEnd = window.codesterAPI.ai.onStreamEnd((_fullContent: string) => {
      set((state) => ({
        isStreaming: false,
        messages: state.messages.map((m) =>
          m.id === assistantMessage.id
            ? { ...m, isStreaming: false }
            : m
        )
      }))
      cleanupStream()
      cleanupAction()
      cleanupEnd()
      cleanupError()
    })

    const cleanupError = window.codesterAPI.ai.onStreamError((error: string) => {
      set((state) => ({
        isStreaming: false,
        error,
        messages: state.messages.map((m) =>
          m.id === assistantMessage.id
            ? { ...m, content: `Error: ${error}`, isStreaming: false }
            : m
        )
      }))
      cleanupStream()
      cleanupAction()
      cleanupEnd()
      cleanupError()
    })

    // Build conversation history for API
    const apiMessages = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }))
    apiMessages.push({ role: 'user', content })

    try {
      const result = await window.codesterAPI.ai.chat(apiMessages, selectedModel, systemPrompt, workspacePath)
      if (!result.success && result.error) {
        set((state) => ({
          isStreaming: false,
          error: result.error || 'Unknown error',
          messages: state.messages.map((m) =>
            m.id === assistantMessage.id
              ? { ...m, content: `Error: ${result.error}`, isStreaming: false }
              : m
          )
        }))
      }
    } catch (error) {
      set((state) => ({
        isStreaming: false,
        error: String(error),
        messages: state.messages.map((m) =>
          m.id === assistantMessage.id
            ? { ...m, content: `Error: ${error}`, isStreaming: false }
            : m
        )
      }))
    }
  },

  setSelectedModel: (model) => set({ selectedModel: model }),
  clearChat: () => set({ messages: [], streamingContent: '', error: null }),
  clearError: () => set({ error: null })
}))
