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

  sendMessage: (content: string, agentId?: string, agentName?: string, systemPrompt?: string, workspacePath?: string | null, images?: string[]) => Promise<void>
  cancelResponse: () => Promise<void>
  setSelectedModel: (model: ModelProvider) => void
  clearChat: () => void
  clearError: () => void
}

export const useChatStore = create<ChatState>((set, get) => ({
  messages: [],
  isStreaming: false,
  streamingContent: '',
  selectedModel: 'gemini-3.1-flash-lite',
  error: null,

  sendMessage: async (content: string, agentId?: string, agentName?: string, systemPrompt?: string, workspacePath?: string | null, images?: string[]) => {
    const { messages, selectedModel } = get()

    // Add user message
    const userMessage: ChatMessage = {
      id: uuidv4(),
      role: 'user',
      content,
      agentId,
      agentName,
      timestamp: Date.now(),
      images
    }

    const assistantMessage: ChatMessage = {
      id: uuidv4(),
      role: 'assistant',
      content: '',
      agentId,
      agentName,
      model: selectedModel,
      timestamp: Date.now(),
      isStreaming: true,
      agentActions: []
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
        return {
          messages: state.messages.map((m) => {
            if (m.id === assistantMessage.id) {
              const newAction = { id: uuidv4(), action, status: 'completed' as const }
              return { ...m, agentActions: [...(m.agentActions || []), newAction] }
            }
            return m
          })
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
      .map((m) => ({ role: m.role, content: m.content, images: m.images }))
    apiMessages.push({ role: 'user', content, images })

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
  clearError: () => set({ error: null }),
  cancelResponse: async () => {
    try {
      await window.codesterAPI.ai.cancelChat()
      set({ isStreaming: false })
    } catch (e) {
      console.error('Failed to cancel chat response:', e)
    }
  }
}))
