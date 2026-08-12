/* ================================================================
   File System Service — Main Process
   Handles all file/directory operations via IPC
   ================================================================ */

import { ipcMain, dialog, BrowserWindow } from 'electron'
import * as fs from 'fs/promises'
import * as fsSync from 'fs'
import * as path from 'path'
import * as chokidar from 'chokidar'
import { IPC_CHANNELS, TreeNode } from '../../shared/types'

// ── File System Watcher ─────────────────────────────────────────
let activeWatcher: chokidar.FSWatcher | null = null

const WATCH_IGNORED = new Set([
  'node_modules', '.git', '.next', 'dist', 'build', 'out',
  '.cache', '.turbo', 'coverage', '__pycache__'
])

function shouldIgnoreWatchPath(filePath: string): boolean {
  const parts = filePath.split(path.sep)
  return parts.some(part => WATCH_IGNORED.has(part))
}

// Directories that are shown in the tree but NOT pre-loaded (lazy-load on expand)
const LAZY_LOAD_DIRS = new Set([
  
  '.git',
  '.next',
  'dist',
  'build',
  'out',
  '.cache',
  '.turbo',
  'coverage',
  '__pycache__',
  '.vscode'
])

function getLanguageFromExtension(ext: string): string {
  const map: Record<string, string> = {
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.json': 'json',
    '.html': 'html',
    '.css': 'css',
    '.scss': 'scss',
    '.less': 'less',
    '.md': 'markdown',
    '.py': 'python',
    '.yaml': 'yaml',
    '.yml': 'yaml',
    '.xml': 'xml',
    '.sql': 'sql',
    '.sh': 'shell',
    '.bash': 'shell',
    '.env': 'plaintext',
    '.gitignore': 'plaintext',
    '.svg': 'xml',
    '.graphql': 'graphql',
    '.prisma': 'prisma',
    '.dockerfile': 'dockerfile',
    '.toml': 'toml',
    '.ini': 'ini',
    '.conf': 'plaintext'
  }
  return map[ext.toLowerCase()] || 'plaintext'
}

async function readDirectoryTree(dirPath: string, depth = 0): Promise<TreeNode[]> {
  if (depth > 2) return []

  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true })
    const nodes: TreeNode[] = []

    // Sort: directories first, then files, both alphabetical
    const sorted = entries.sort((a, b) => {
      if (a.isDirectory() && !b.isDirectory()) return -1
      if (!a.isDirectory() && b.isDirectory()) return 1
      return a.name.localeCompare(b.name)
    })

    for (const entry of sorted) {
      const fullPath = path.join(dirPath, entry.name)
      const node: TreeNode = {
        name: entry.name,
        path: fullPath,
        isDirectory: entry.isDirectory(),
        isExpanded: false
      }

      if (entry.isDirectory()) {
        if (LAZY_LOAD_DIRS.has(entry.name)) {
          // Show in tree but don't pre-load children (load on click)
          node.children = []
        } else if (depth < 1) {
          node.children = await readDirectoryTree(fullPath, depth + 1)
        } else {
          node.children = []
        }
      }

      nodes.push(node)
    }

    return nodes
  } catch {
    return []
  }
}

export function registerFileSystemHandlers(): void {
  // Read directory tree
  ipcMain.handle(IPC_CHANNELS.FS_READ_DIRECTORY, async (_event, dirPath: string) => {
    try {
      const tree = await readDirectoryTree(dirPath)
      return { success: true, data: tree }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // Read file content
  ipcMain.handle(IPC_CHANNELS.FS_READ_FILE, async (_event, filePath: string) => {
    try {
      const content = await fs.readFile(filePath, 'utf-8')
      const ext = path.extname(filePath)
      const language = getLanguageFromExtension(ext)
      return { success: true, data: { content, language, name: path.basename(filePath) } }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // Write file content
  ipcMain.handle(
    IPC_CHANNELS.FS_WRITE_FILE,
    async (_event, filePath: string, content: string) => {
      try {
        await fs.mkdir(path.dirname(filePath), { recursive: true })
        await fs.writeFile(filePath, content, 'utf-8')
        return { success: true }
      } catch (error) {
        return { success: false, error: String(error) }
      }
    }
  )

  // Create file
  ipcMain.handle(
    IPC_CHANNELS.FS_CREATE_FILE,
    async (_event, filePath: string) => {
      try {
        await fs.mkdir(path.dirname(filePath), { recursive: true })
        await fs.writeFile(filePath, '', 'utf-8')
        return { success: true }
      } catch (error) {
        return { success: false, error: String(error) }
      }
    }
  )

  // Create directory
  ipcMain.handle(
    IPC_CHANNELS.FS_CREATE_DIRECTORY,
    async (_event, dirPath: string) => {
      try {
        await fs.mkdir(dirPath, { recursive: true })
        return { success: true }
      } catch (error) {
        return { success: false, error: String(error) }
      }
    }
  )

  // Delete file or directory
  ipcMain.handle(IPC_CHANNELS.FS_DELETE_ITEM, async (_event, itemPath: string) => {
    try {
      const stat = await fs.stat(itemPath)
      if (stat.isDirectory()) {
        await fs.rm(itemPath, { recursive: true, force: true })
      } else {
        await fs.unlink(itemPath)
      }
      return { success: true }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // Rename file or directory
  ipcMain.handle(
    IPC_CHANNELS.FS_RENAME_ITEM,
    async (_event, oldPath: string, newPath: string) => {
      try {
        await fs.rename(oldPath, newPath)
        return { success: true }
      } catch (error) {
        return { success: false, error: String(error) }
      }
    }
  )

  // Open project dialog
  ipcMain.handle(IPC_CHANNELS.FS_OPEN_PROJECT, async () => {
    const win = BrowserWindow.getFocusedWindow()
    if (!win) return { success: false, error: 'No window' }

    const result = await dialog.showOpenDialog(win, {
      properties: ['openDirectory'],
      title: 'Open Project Folder'
    })

    if (result.canceled || result.filePaths.length === 0) {
      return { success: false, error: 'Cancelled' }
    }

    return { success: true, data: result.filePaths[0] }
  })

  // ── Native File Watcher ──────────────────────────────────────
  // Watches a directory recursively using fs.watch and sends
  // debounced change events to the renderer. Detects changes from
  // ANY source: OS file explorer, external terminals, git, etc.

  ipcMain.handle(IPC_CHANNELS.FS_WATCH, async (_event, dirPath: string) => {
    try {
      // Stop any existing watcher
      if (activeWatcher) {
        await activeWatcher.close()
        activeWatcher = null
      }

      const win = BrowserWindow.getAllWindows()[0]
      if (!win) return { success: false, error: 'No window' }

      activeWatcher = chokidar.watch(dirPath, {
        ignored: (testPath: string) => shouldIgnoreWatchPath(testPath),
        persistent: true,
        ignoreInitial: true, // Don't emit 'add' for existing files on startup
        awaitWriteFinish: {
          stabilityThreshold: 100,
          pollInterval: 100
        }
      })

      const emitEvent = (action: string, filePath: string) => {
        if (!win.isDestroyed()) {
          win.webContents.send(IPC_CHANNELS.FS_FILE_EVENT, { action, path: filePath })
        }
      }

      activeWatcher
        .on('add', path => emitEvent('add', path))
        .on('unlink', path => emitEvent('unlink', path))
        .on('change', path => emitEvent('change', path))
        .on('addDir', path => emitEvent('addDir', path))
        .on('unlinkDir', path => emitEvent('unlinkDir', path))
        .on('error', error => console.error(`Watcher error: ${error}`))

      return { success: true }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  ipcMain.handle(IPC_CHANNELS.FS_UNWATCH, async () => {
    if (activeWatcher) {
      await activeWatcher.close()
      activeWatcher = null
    }
    return { success: true }
  })
}
