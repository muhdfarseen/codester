/* ================================================================
   Editor Store — File tree, open files, and project state
   ================================================================ */

import { create } from 'zustand'
import type { TreeNode, OpenFile } from '../../../shared/types'

interface EditorState {
  projectPath: string | null
  fileTree: TreeNode[]
  openFiles: OpenFile[]
  activeFilePath: string | null
  isLoadingTree: boolean

  // Project
  openProject: () => Promise<void>
  setProjectPath: (path: string) => Promise<void>
  refreshTree: () => Promise<void>

  // File tree
  toggleDirectory: (path: string) => Promise<void>

  // Editor
  openFile: (path: string) => Promise<void>
  closeFile: (path: string) => void
  setActiveFile: (path: string) => void
  updateFileContent: (path: string, content: string) => void
  saveFile: (path: string) => Promise<void>

  // File operations
  createFile: (parentPath: string, name: string) => Promise<void>
  createDirectory: (parentPath: string, name: string) => Promise<void>
  deleteItem: (path: string) => Promise<void>
  renameItem: (oldPath: string, newName: string) => Promise<void>
}

function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() || ''
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescriptreact',
    js: 'javascript', jsx: 'javascriptreact',
    json: 'json', html: 'html', css: 'css',
    scss: 'scss', less: 'less', md: 'markdown',
    py: 'python', yaml: 'yaml', yml: 'yaml',
    xml: 'xml', sql: 'sql', sh: 'shell',
    env: 'plaintext', svg: 'xml', graphql: 'graphql',
    prisma: 'prisma'
  }
  return map[ext] || 'plaintext'
}

function updateTreeNode(
  nodes: TreeNode[],
  targetPath: string,
  updater: (node: TreeNode) => TreeNode
): TreeNode[] {
  return nodes.map((node) => {
    if (node.path === targetPath) {
      return updater(node)
    }
    if (node.children) {
      return { ...node, children: updateTreeNode(node.children, targetPath, updater) }
    }
    return node
  })
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectPath: null,
  fileTree: [],
  openFiles: [],
  activeFilePath: null,
  isLoadingTree: false,

  openProject: async () => {
    const result = await window.codesterAPI.fs.openProjectDialog()
    if (result.success && result.data) {
      await get().setProjectPath(result.data)
    }
  },

  setProjectPath: async (path: string) => {
    set({ projectPath: path, isLoadingTree: true, openFiles: [], activeFilePath: null })
    try {
      const result = await window.codesterAPI.fs.readDirectory(path)
      if (result.success) {
        set({ fileTree: result.data || [] })
      }
    } catch (error) {
      console.error('Failed to read directory:', error)
    } finally {
      set({ isLoadingTree: false })
    }
  },

  refreshTree: async () => {
    const { projectPath } = get()
    if (!projectPath) return

    set({ isLoadingTree: true })
    try {
      const result = await window.codesterAPI.fs.readDirectory(projectPath)
      if (result.success) {
        set({ fileTree: result.data || [] })
      }
    } finally {
      set({ isLoadingTree: false })
    }
  },

  toggleDirectory: async (dirPath: string) => {
    const { fileTree } = get()

    // Find the node
    const findNode = (nodes: TreeNode[]): TreeNode | null => {
      for (const n of nodes) {
        if (n.path === dirPath) return n
        if (n.children) {
          const found = findNode(n.children)
          if (found) return found
        }
      }
      return null
    }

    const node = findNode(fileTree)
    if (!node) return

    if (node.isExpanded) {
      // Collapse
      set({
        fileTree: updateTreeNode(fileTree, dirPath, (n) => ({
          ...n,
          isExpanded: false
        }))
      })
    } else {
      // Expand and load children
      try {
        const result = await window.codesterAPI.fs.readDirectory(dirPath)
        if (result.success) {
          set({
            fileTree: updateTreeNode(fileTree, dirPath, (n) => ({
              ...n,
              isExpanded: true,
              children: result.data || []
            }))
          })
        }
      } catch (error) {
        console.error('Failed to expand directory:', error)
      }
    }
  },

  openFile: async (filePath: string) => {
    const { openFiles } = get()

    // Check if already open
    const existing = openFiles.find((f) => f.path === filePath)
    if (existing) {
      set({ activeFilePath: filePath })
      return
    }

    try {
      const result = await window.codesterAPI.fs.readFile(filePath)
      if (result.success && result.data) {
        const fileData = result.data as { content: string; language: string; name: string }
        const newFile: OpenFile = {
          path: filePath,
          name: fileData.name,
          content: fileData.content,
          language: fileData.language || getLanguageFromPath(filePath),
          isDirty: false
        }
        set({
          openFiles: [...openFiles, newFile],
          activeFilePath: filePath
        })
      }
    } catch (error) {
      console.error('Failed to open file:', error)
    }
  },

  closeFile: (filePath: string) => {
    const { openFiles, activeFilePath } = get()
    const filtered = openFiles.filter((f) => f.path !== filePath)
    let newActive = activeFilePath

    if (activeFilePath === filePath) {
      const idx = openFiles.findIndex((f) => f.path === filePath)
      if (filtered.length > 0) {
        newActive = filtered[Math.min(idx, filtered.length - 1)].path
      } else {
        newActive = null
      }
    }

    set({ openFiles: filtered, activeFilePath: newActive })
  },

  setActiveFile: (filePath: string) => {
    set({ activeFilePath: filePath })
  },

  updateFileContent: (filePath: string, content: string) => {
    set({
      openFiles: get().openFiles.map((f) =>
        f.path === filePath ? { ...f, content, isDirty: true } : f
      )
    })
  },

  saveFile: async (filePath: string) => {
    const file = get().openFiles.find((f) => f.path === filePath)
    if (!file) return

    try {
      const result = await window.codesterAPI.fs.writeFile(filePath, file.content)
      if (result.success) {
        set({
          openFiles: get().openFiles.map((f) =>
            f.path === filePath ? { ...f, isDirty: false } : f
          )
        })
      }
    } catch (error) {
      console.error('Failed to save file:', error)
    }
  },

  createFile: async (parentPath: string, name: string) => {
    const filePath = `${parentPath}/${name}`
    try {
      const result = await window.codesterAPI.fs.createFile(filePath)
      if (result.success) {
        await get().refreshTree()
        await get().openFile(filePath)
      }
    } catch (error) {
      console.error('Failed to create file:', error)
    }
  },

  createDirectory: async (parentPath: string, name: string) => {
    const dirPath = `${parentPath}/${name}`
    try {
      const result = await window.codesterAPI.fs.createDirectory(dirPath)
      if (result.success) {
        await get().refreshTree()
      }
    } catch (error) {
      console.error('Failed to create directory:', error)
    }
  },

  deleteItem: async (itemPath: string) => {
    try {
      const result = await window.codesterAPI.fs.deleteItem(itemPath)
      if (result.success) {
        // Close if open
        get().closeFile(itemPath)
        await get().refreshTree()
      }
    } catch (error) {
      console.error('Failed to delete item:', error)
    }
  },

  renameItem: async (oldPath: string, newName: string) => {
    const parts = oldPath.split('/')
    parts[parts.length - 1] = newName
    const newPath = parts.join('/')

    try {
      const result = await window.codesterAPI.fs.renameItem(oldPath, newPath)
      if (result.success) {
        await get().refreshTree()
      }
    } catch (error) {
      console.error('Failed to rename:', error)
    }
  }
}))
