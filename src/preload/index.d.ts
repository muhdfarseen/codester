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
    onFileChanged: (callback: (path: string) => void) => () => void
    watchDirectory: (dirPath: string) => Promise<IpcResult>
    unwatchDirectory: () => Promise<IpcResult>
  }
  ai: {
    chat: (
      messages: Array<{ role: string; content: string }>,
      model: ModelProvider,
      systemPrompt?: string,
      workspacePath?: string | null
    ) => Promise<IpcResult<string>>
    cancelChat: () => Promise<IpcResult>
    onAction: (callback: (action: string) => void) => () => void
    onStream: (callback: (chunk: string) => void) => () => void
    onStreamEnd: (callback: (fullContent: string) => void) => () => void
    onStreamError: (callback: (error: string) => void) => () => void
    onCommandOutput: (callback: (output: string) => void) => () => void
    onProposeChange: (callback: (filepath: string, content: string) => void) => () => void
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
  terminal: {
    create: (cwd?: string) => Promise<IpcResult<string>>
    write: (id: string, data: string) => Promise<IpcResult>
    resize: (id: string, cols: number, rows: number) => Promise<IpcResult>
    kill: (id: string) => Promise<IpcResult>
    onData: (callback: (id: string, data: string) => void) => () => void
    onExit: (callback: (id: string, code: number) => void) => () => void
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
