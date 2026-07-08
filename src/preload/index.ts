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
    ipcRenderer.invoke(IPC_CHANNELS.FS_OPEN_PROJECT)
}

// AI API
const aiAPI = {
  chat: (
    messages: Array<{ role: string; content: string }>,
    model: ModelProvider,
    systemPrompt?: string,
    workspacePath?: string | null
  ) => ipcRenderer.invoke(IPC_CHANNELS.AI_CHAT, messages, model, systemPrompt, workspacePath),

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
      app: appAPI
    })
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.codesterAPI = { fs: fsAPI, ai: aiAPI, agents: agentsAPI, settings: settingsAPI, app: appAPI }
}
