/* ================================================================
   Preload Type Declarations
   Makes the codesterAPI available with full TypeScript support
   ================================================================ */

import type { Agent, AppSettings, ModelProvider, TreeNode } from '../shared/types'

interface IpcResult<T = unknown> {
  success: boolean
  data?: T
  error?: string
  templates?: unknown[]
  model?: string
}

interface FileData {
  content: string
  language: string
  name: string
}

export interface CodesterAPI {
  fs: {
    readDirectory: (dirPath: string) => Promise<IpcResult<TreeNode[]>>
    readFile: (filePath: string) => Promise<IpcResult<FileData>>
    writeFile: (filePath: string, content: string) => Promise<IpcResult>
    createFile: (filePath: string) => Promise<IpcResult>
    createDirectory: (dirPath: string) => Promise<IpcResult>
    deleteItem: (itemPath: string) => Promise<IpcResult>
    renameItem: (oldPath: string, newPath: string) => Promise<IpcResult>
    openProjectDialog: () => Promise<IpcResult<string>>
  }
  ai: {
    chat: (
      messages: Array<{ role: string; content: string }>,
      model: ModelProvider,
      systemPrompt?: string
    ) => Promise<IpcResult<string>>
    onStream: (callback: (chunk: string) => void) => () => void
    onStreamEnd: (callback: (fullContent: string) => void) => () => void
    onStreamError: (callback: (error: string) => void) => () => void
  }
  agents: {
    list: () => Promise<IpcResult<Agent[]>>
    get: (id: string) => Promise<IpcResult<Agent>>
    save: (agent: Agent) => Promise<IpcResult<Agent>>
    delete: (id: string) => Promise<IpcResult>
  }
  settings: {
    get: () => Promise<IpcResult<AppSettings>>
    save: (settings: AppSettings) => Promise<IpcResult>
  }
  app: {
    minimize: () => Promise<void>
    maximize: () => Promise<void>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
  }
}

declare global {
  interface Window {
    codesterAPI: CodesterAPI
  }
}
