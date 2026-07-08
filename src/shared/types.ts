/* ================================================================
   Codester — Shared Type Definitions
   ================================================================ */

// ── Agent Types ──────────────────────────────────────────────────

export interface Agent {
  id: string
  name: string
  description: string
  icon: string
  systemPrompt: string
  model: ModelProvider
  tags: string[]
  isActive: boolean
  createdAt: number
  updatedAt: number
}

export type ModelProvider = 'kimi-k2' | 'glm' | 'openrouter' | 'groq' | 'gemini' | 'nvidia' | 'auto'

export interface AgentTemplate {
  name: string
  description: string
  icon: string
  systemPrompt: string
  model: ModelProvider
  tags: string[]
}

// ── Chat Types ───────────────────────────────────────────────────

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  agentId?: string
  agentName?: string
  model?: string
  timestamp: number
  isStreaming?: boolean
}

export interface ChatRequest {
  messages: Array<{ role: string; content: string }>
  model: ModelProvider
  systemPrompt?: string
  workspacePath?: string | null
}

// ── File System Types ────────────────────────────────────────────

export interface TreeNode {
  name: string
  path: string
  isDirectory: boolean
  children?: TreeNode[]
  isExpanded?: boolean
}

export interface OpenFile {
  path: string
  name: string
  content: string
  language: string
  isDirty: boolean
}

// ── Settings Types ───────────────────────────────────────────────

export interface AppSettings {
  kimiApiKey: string
  glmApiKey: string
  openrouterApiKey: string
  groqApiKey: string
  geminiApiKey: string
  nvidiaApiKey: string
  defaultModel: ModelProvider
  theme: 'dark' | 'light'
  fontSize: number
  lastProjectPath?: string
}

// ── IPC Channel Names ────────────────────────────────────────────

export const IPC_CHANNELS = {
  // File System
  FS_READ_DIRECTORY: 'fs:readDirectory',
  FS_READ_FILE: 'fs:readFile',
  FS_WRITE_FILE: 'fs:writeFile',
  FS_CREATE_FILE: 'fs:createFile',
  FS_CREATE_DIRECTORY: 'fs:createDirectory',
  FS_DELETE_ITEM: 'fs:deleteItem',
  FS_RENAME_ITEM: 'fs:renameItem',
  FS_OPEN_PROJECT: 'fs:openProjectDialog',

  // AI
  AI_CHAT: 'ai:chat',
  AI_CHAT_STREAM: 'ai:chatStream',
  AI_CHAT_STREAM_END: 'ai:chatStreamEnd',
  AI_CHAT_STREAM_ERROR: 'ai:chatStreamError',
  AI_CHAT_ACTION: 'ai:chatAction',

  // Agents
  AGENTS_LIST: 'agents:list',
  AGENTS_GET: 'agents:get',
  AGENTS_SAVE: 'agents:save',
  AGENTS_DELETE: 'agents:delete',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SAVE: 'settings:save',

  // App
  APP_MINIMIZE: 'app:minimize',
  APP_MAXIMIZE: 'app:maximize',
  APP_CLOSE: 'app:close',
  APP_IS_MAXIMIZED: 'app:isMaximized'
} as const
