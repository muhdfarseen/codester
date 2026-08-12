/* ================================================================
   Preload Script — Secure Bridge
   Exposes typed API to renderer via contextBridge
   ================================================================ */

import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/types'
import type { Agent, AppSettings, ModelProvider } from '../shared/types'

// File System API
const fsAPI = {
  readDirectory: (dirPath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_READ_DIRECTORY, dirPath),
  readFile: (filePath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_READ_FILE, filePath),
  writeFile: (filePath: string, content: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_WRITE_FILE, filePath, content),
  createFile: (filePath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_CREATE_FILE, filePath),
  createDirectory: (dirPath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_CREATE_DIRECTORY, dirPath),
  deleteItem: (itemPath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_DELETE_ITEM, itemPath),
  renameItem: (oldPath: string, newPath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_RENAME_ITEM, oldPath, newPath),
  openProjectDialog: () =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_OPEN_PROJECT),
  onFileChanged: (callback: (path: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, path: string): void => {
      callback(path)
    }
    ipcRenderer.on(IPC_CHANNELS.FS_FILE_CHANGED, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.FS_FILE_CHANGED, handler)
  },
  onFileEvent: (callback: (payload: { action: string, path: string }) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: { action: string, path: string }): void => {
      callback(payload)
    }
    ipcRenderer.on(IPC_CHANNELS.FS_FILE_EVENT, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.FS_FILE_EVENT, handler)
  },
  watchDirectory: (dirPath: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_WATCH, dirPath),
  unwatchDirectory: () =>
    ipcRenderer.invoke(IPC_CHANNELS.FS_UNWATCH)
}

// AI API
const aiAPI = {
  chat: (
    messages: Array<{ role: string; content: string; images?: string[] }>,
    model: ModelProvider,
    systemPrompt?: string,
    workspacePath?: string | null
  ) => ipcRenderer.invoke(IPC_CHANNELS.AI_CHAT, messages, model, systemPrompt, workspacePath),

  cancelChat: () => ipcRenderer.invoke(IPC_CHANNELS.AI_CHAT_CANCEL),

  onAction: (callback: (action: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, action: string): void => {
      callback(action)
    }
    ipcRenderer.on(IPC_CHANNELS.AI_CHAT_ACTION, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_CHAT_ACTION, handler)
  },

  onStream: (callback: (chunk: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, chunk: string): void => {
      callback(chunk)
    }
    ipcRenderer.on(IPC_CHANNELS.AI_CHAT_STREAM, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_CHAT_STREAM, handler)
  },

  onStreamEnd: (callback: (fullContent: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, content: string): void => {
      callback(content)
    }
    ipcRenderer.on(IPC_CHANNELS.AI_CHAT_STREAM_END, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_CHAT_STREAM_END, handler)
  },

  onStreamError: (callback: (error: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, error: string): void => {
      callback(error)
    }
    ipcRenderer.on(IPC_CHANNELS.AI_CHAT_STREAM_ERROR, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_CHAT_STREAM_ERROR, handler)
  },

  onCommandOutput: (callback: (output: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, output: string): void => {
      callback(output)
    }
    ipcRenderer.on(IPC_CHANNELS.AI_COMMAND_OUTPUT, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_COMMAND_OUTPUT, handler)
  },

  onProposeChange: (callback: (filepath: string, content: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: { filepath: string; content: string }): void => {
      callback(data.filepath, data.content)
    }
    ipcRenderer.on(IPC_CHANNELS.AI_PROPOSE_CHANGE, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.AI_PROPOSE_CHANGE, handler)
  }
}

// Agents API
const agentsAPI = {
  list: () => ipcRenderer.invoke(IPC_CHANNELS.AGENTS_LIST),
  get: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.AGENTS_GET, id),
  save: (agent: Agent) => ipcRenderer.invoke(IPC_CHANNELS.AGENTS_SAVE, agent),
  delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.AGENTS_DELETE, id)
}

// Settings API
const settingsAPI = {
  get: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET),
  save: (settings: AppSettings) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SAVE, settings)
}

// Terminal API
const terminalAPI = {
  create: (cwd?: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.TERMINAL_CREATE, cwd),
  write: (id: string, data: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.TERMINAL_INPUT, id, data),
  resize: (id: string, cols: number, rows: number) =>
    ipcRenderer.invoke(IPC_CHANNELS.TERMINAL_RESIZE, id, cols, rows),
  kill: (id: string) =>
    ipcRenderer.invoke(IPC_CHANNELS.TERMINAL_KILL, id),
  onData: (callback: (id: string, data: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, id: string, data: string): void => {
      callback(id, data)
    }
    ipcRenderer.on(IPC_CHANNELS.TERMINAL_DATA, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TERMINAL_DATA, handler)
  },
  onExit: (callback: (id: string, code: number) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, id: string, code: number): void => {
      callback(id, code)
    }
    ipcRenderer.on(IPC_CHANNELS.TERMINAL_EXIT, handler)
    return () => ipcRenderer.removeListener(IPC_CHANNELS.TERMINAL_EXIT, handler)
  }
}

// App API
const appAPI = {
  minimize: () => ipcRenderer.invoke(IPC_CHANNELS.APP_MINIMIZE),
  maximize: () => ipcRenderer.invoke(IPC_CHANNELS.APP_MAXIMIZE),
  close: () => ipcRenderer.invoke(IPC_CHANNELS.APP_CLOSE),
  isMaximized: () => ipcRenderer.invoke(IPC_CHANNELS.APP_IS_MAXIMIZED)
}

// Expose to renderer
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('codesterAPI', {
      fs: fsAPI,
      ai: aiAPI,
      agents: agentsAPI,
      settings: settingsAPI,
      terminal: terminalAPI,
      app: appAPI
    })
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.codesterAPI = { fs: fsAPI, ai: aiAPI, agents: agentsAPI, settings: settingsAPI, terminal: terminalAPI, app: appAPI }
}
