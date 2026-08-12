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

export type ModelProvider = 'glm' | 'groq' | 'gemini' | 'gemini-2.5-pro' | 'gemini-3.1-flash-lite' | 'gemini-3.5-flash' | 'gemini-3-flash-preview' | 'nvidia-glm' | 'nvidia-minimax' | 'nvidia-nemotron' | 'nvidia-deepseek-flash' | 'nvidia-deepseek-pro' | 'nvidia-qwen' | 'auto'

export interface AgentTemplate {
  name: string
  description: string
  icon: string
  systemPrompt: string
  model: ModelProvider
  tags: string[]
}

// ── Chat Types ───────────────────────────────────────────────────

export interface AgentAction {
  id: string
  action: string
  status: 'running' | 'completed' | 'error'
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  agentId?: string
  agentName?: string
  model?: string
  timestamp: number
  isStreaming?: boolean
  agentActions?: AgentAction[]
  images?: string[]
}

export interface ChatRequest {
  messages: Array<{ role: string; content: string; images?: string[] }>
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

export type FileEventAction = 'add' | 'unlink' | 'change' | 'addDir' | 'unlinkDir'

export interface FileEventPayload {
  action: FileEventAction
  path: string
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
  AI_PROPOSE_CHANGE: 'ai:proposeChange',
  AI_CHAT_CANCEL: 'ai:chatCancel',

  // Agents
  AGENTS_LIST: 'agents:list',
  AGENTS_GET: 'agents:get',
  AGENTS_SAVE: 'agents:save',
  AGENTS_DELETE: 'agents:delete',

  // Settings
  SETTINGS_GET: 'settings:get',
  SETTINGS_SAVE: 'settings:save',

  // File System Events
  FS_FILE_CHANGED: 'fs:fileChanged',
  FS_FILE_EVENT: 'fs:fileEvent',
  FS_WATCH: 'fs:watch',
  FS_UNWATCH: 'fs:unwatch',

  // AI
  AI_COMMAND_OUTPUT: 'ai:commandOutput',

  // Terminal
  TERMINAL_CREATE: 'terminal:create',
  TERMINAL_DATA: 'terminal:data',
  TERMINAL_RESIZE: 'terminal:resize',
  TERMINAL_INPUT: 'terminal:input',
  TERMINAL_EXIT: 'terminal:exit',
  TERMINAL_KILL: 'terminal:kill',

  // App
  APP_MINIMIZE: 'app:minimize',
  APP_MAXIMIZE: 'app:maximize',
  APP_CLOSE: 'app:close',
  APP_IS_MAXIMIZED: 'app:isMaximized'
} as const
