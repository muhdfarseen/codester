/* ================================================================
   File System Service — Main Process
   Handles all file/directory operations via IPC
   ================================================================ */

import { ipcMain, dialog, BrowserWindow } from 'electron'
import * as fs from 'fs/promises'
import * as path from 'path'
import { IPC_CHANNELS, TreeNode } from '../../shared/types'

const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.vscode',
  'dist',
  'build',
  'out',
  '.cache',
  '.turbo',
  'coverage',
  '__pycache__'
])

function getLanguageFromExtension(ext: string): string {
  const map: Record<string, string> = {
    '.ts': 'typescript',
    '.tsx': 'typescriptreact',
    '.js': 'javascript',
    '.jsx': 'javascriptreact',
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
      if (entry.name.startsWith('.') && entry.name !== '.env') continue
      if (IGNORED_DIRS.has(entry.name)) continue

      const fullPath = path.join(dirPath, entry.name)
      const node: TreeNode = {
        name: entry.name,
        path: fullPath,
        isDirectory: entry.isDirectory(),
        isExpanded: false
      }

      if (entry.isDirectory() && depth < 1) {
        node.children = await readDirectoryTree(fullPath, depth + 1)
      } else if (entry.isDirectory()) {
        node.children = []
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
}
