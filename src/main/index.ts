/* ================================================================
   Codester — Main Process Entry Point
   Creates the BrowserWindow and registers all IPC handlers
   ================================================================ */

import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { spawn, ChildProcess } from 'child_process'
import { registerFileSystemHandlers } from './services/fileSystem'
import { registerAIHandlers } from './services/aiService'
import { registerAgentHandlers } from './services/agentStore'
import { registerSettingsHandlers } from './services/settingsStore'
import { IPC_CHANNELS } from '../shared/types'

// Track active terminal processes
const terminals: Map<string, any> = new Map()
let terminalIdCounter = 0

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    show: false,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0a0e1a',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  // Window control IPC
  ipcMain.handle(IPC_CHANNELS.APP_MINIMIZE, () => {
    mainWindow.minimize()
  })

  ipcMain.handle(IPC_CHANNELS.APP_MAXIMIZE, () => {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow.maximize()
    }
  })

  ipcMain.handle(IPC_CHANNELS.APP_CLOSE, () => {
    mainWindow.close()
  })

  ipcMain.handle(IPC_CHANNELS.APP_IS_MAXIMIZED, () => {
    return mainWindow.isMaximized()
  })

  // ── Terminal IPC ─────────────────────────────────────────────────
  ipcMain.handle(IPC_CHANNELS.TERMINAL_CREATE, (_event, cwd?: string) => {
    try {
      const pty = require('node-pty')
      const id = `term-${++terminalIdCounter}`
      const shellCmd = process.platform === 'win32' ? 'powershell.exe' : (process.env.SHELL || '/bin/bash')
      const shellArgs = process.platform === 'win32' ? ['-NoLogo'] : []

      const ptyProcess = pty.spawn(shellCmd, shellArgs, {
        name: 'xterm-color',
        cols: 80,
        rows: 24,
        cwd: cwd || process.env.HOME || process.env.USERPROFILE || '.',
        env: process.env,
        useConpty: process.platform === 'win32' ? false : undefined
      })

      terminals.set(id, ptyProcess)

      ptyProcess.onData((data: string) => {
        mainWindow.webContents.send(IPC_CHANNELS.TERMINAL_DATA, id, data)
      })

      ptyProcess.onExit(({ exitCode }: { exitCode: number }) => {
        terminals.delete(id)
        mainWindow.webContents.send(IPC_CHANNELS.TERMINAL_EXIT, id, exitCode)
      })

      return { success: true, data: id }
    } catch (error) {
      console.error('Failed to create terminal process:', error)
      return { success: false, error: String(error) }
    }
  })

  ipcMain.handle(IPC_CHANNELS.TERMINAL_INPUT, (_event, id: string, data: string) => {
    const ptyProcess = terminals.get(id)
    if (ptyProcess) {
      ptyProcess.write(data)
      return { success: true }
    }
    return { success: false, error: 'Terminal not found' }
  })

  ipcMain.handle(IPC_CHANNELS.TERMINAL_RESIZE, (_event, id: string, cols: number, rows: number) => {
    const ptyProcess = terminals.get(id)
    if (ptyProcess) {
      try {
        ptyProcess.resize(cols, rows)
        return { success: true }
      } catch (e) {
        return { success: false, error: String(e) }
      }
    }
    return { success: false, error: 'Terminal not found' }
  })

  ipcMain.handle(IPC_CHANNELS.TERMINAL_KILL, (_event, id: string) => {
    const ptyProcess = terminals.get(id)
    if (ptyProcess) {
      ptyProcess.kill()
      terminals.delete(id)
      return { success: true }
    }
    return { success: false, error: 'Terminal not found' }
  })

  // Load the renderer
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.codester.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Register all IPC handlers
  registerFileSystemHandlers()
  registerAIHandlers()
  registerAgentHandlers()
  registerSettingsHandlers()

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  // Kill all terminal processes on quit
  for (const [, proc] of terminals) {
    proc.kill()
  }
  terminals.clear()

  if (process.platform !== 'darwin') {
    app.quit()
  }
})
