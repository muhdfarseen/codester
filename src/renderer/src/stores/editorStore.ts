/* ================================================================
   Editor Store — File tree, open files, and project state
   Persists project path across refreshes
   ================================================================ */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { TreeNode, OpenFile } from '../../../shared/types'

interface EditorState {
  projectPath: string | null
  fileTree: TreeNode[]
  openFiles: OpenFile[]
  activeFilePath: string | null
  proposedChanges: Record<string, string>
  isLoadingTree: boolean
  _fileWatcherCleanup: (() => void) | null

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
  setProposedChange: (path: string, content: string) => void
  acceptProposedChange: (path: string) => Promise<void>
  rejectProposedChange: (path: string) => void
  acceptAllProposedChanges: () => Promise<void>
  rejectAllProposedChanges: () => void

  // File operations
  createFile: (parentPath: string, name: string) => Promise<void>
  createDirectory: (parentPath: string, name: string) => Promise<void>
  deleteItem: (path: string) => Promise<void>
  renameItem: (oldPath: string, newName: string) => Promise<void>

  // File watcher
  setupFileWatcher: () => void
  cleanupFileWatcher: () => void

  // Hydration
  hydrateProject: () => Promise<void>
}

function getLanguageFromPath(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() || ''
  const map: Record<string, string> = {
    ts: 'typescript', tsx: 'typescript',
    js: 'javascript', jsx: 'javascript',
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

function removeNodeFromTree(nodes: TreeNode[], targetPath: string): TreeNode[] {
  return nodes.filter(n => n.path !== targetPath).map(n => ({
    ...n,
    children: n.children ? removeNodeFromTree(n.children, targetPath) : undefined
  }))
}

function addNodeToTree(nodes: TreeNode[], parentPath: string, newNode: TreeNode): TreeNode[] {
  return nodes.map(n => {
    if (n.path === parentPath) {
      if (n.isExpanded && n.children) {
        if (!n.children.find(c => c.path === newNode.path)) {
          const updatedChildren = [...n.children, newNode].sort((a, b) => {
            if (a.isDirectory && !b.isDirectory) return -1
            if (!a.isDirectory && b.isDirectory) return 1
            return a.name.localeCompare(b.name)
          })
          return { ...n, children: updatedChildren }
        }
      }
      return n
    }
    if (n.children) {
      return { ...n, children: addNodeToTree(n.children, parentPath, newNode) }
    }
    return n
  })
}

export const useEditorStore = create<EditorState>()(
  persist(
    (set, get) => ({
      projectPath: null,
      fileTree: [],
      openFiles: [],
      activeFilePath: null,
      isLoadingTree: false,
      _fileWatcherCleanup: null,
      proposedChanges: {},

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
        const { projectPath, fileTree } = get()
        if (!projectPath) return

        // Gather all currently expanded folder paths in the UI
        const expandedPaths = new Set<string>()
        const traverse = (nodes: TreeNode[]) => {
          for (const node of nodes) {
            if (node.isDirectory && node.isExpanded) {
              expandedPaths.add(node.path)
              if (node.children) traverse(node.children)
            }
          }
        }
        traverse(fileTree)

        set({ isLoadingTree: true })
        try {
          // Helper to recursively reload directories that are expanded
          const reloadDir = async (dirPath: string): Promise<TreeNode[]> => {
            const result = await window.codesterAPI.fs.readDirectory(dirPath)
            if (!result.success || !result.data) return []

            const nodes = result.data as TreeNode[]
            for (const node of nodes) {
              if (node.isDirectory) {
                if (expandedPaths.has(node.path)) {
                  node.isExpanded = true
                  node.children = await reloadDir(node.path)
                } else {
                  node.isExpanded = false
                  node.children = []
                }
              }
            }
            return nodes
          }

          const freshTree = await reloadDir(projectPath)
          set({ fileTree: freshTree })
        } catch (error) {
          console.error('Failed to refresh tree recursively:', error)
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
        set((state) => {
          const files = state.openFiles.map((f) =>
            f.path === filePath ? { ...f, content, isDirty: true } : f
          )
          return { openFiles: files }
        })
      },

      setProposedChange: (path, content) => {
        set((state) => ({
          proposedChanges: {
            ...state.proposedChanges,
            [path]: content
          }
        }))
      },

      acceptProposedChange: async (path) => {
        const state = get()
        const proposed = state.proposedChanges[path]
        if (proposed !== undefined) {
          state.updateFileContent(path, proposed)
          await state.saveFile(path)
          state.rejectProposedChange(path) // clear it
        }
      },

      rejectProposedChange: (path) => {
        set((state) => {
          const newProposed = { ...state.proposedChanges }
          delete newProposed[path]
          return { proposedChanges: newProposed }
        })
      },

      acceptAllProposedChanges: async () => {
        const state = get()
        const paths = Object.keys(state.proposedChanges)
        for (const path of paths) {
          await state.acceptProposedChange(path)
        }
      },

      rejectAllProposedChanges: () => {
        set({ proposedChanges: {} })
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
      },

      // Native file watcher — uses fs.watch in main process to detect
      // ALL file system changes regardless of source
      setupFileWatcher: () => {
        const { projectPath } = get()
        if (!projectPath) return

        // Start native watcher on the project directory
        window.codesterAPI.fs.watchDirectory(projectPath)

        // Listen for granular change events from the watcher (chokidar)
        const cleanup = window.codesterAPI.fs.onFileEvent((payload) => {
          const { action, path: eventPath } = payload
          const { fileTree } = get()
          
          if (action === 'unlink' || action === 'unlinkDir') {
            set({ fileTree: removeNodeFromTree(fileTree, eventPath) })
          } else if (action === 'add' || action === 'addDir') {
            // Determine parent path and name
            const normalizedPath = eventPath.replace(/\\/g, '/')
            const parentPath = normalizedPath.substring(0, normalizedPath.lastIndexOf('/'))
            const name = normalizedPath.substring(normalizedPath.lastIndexOf('/') + 1)
            
            const newNode: TreeNode = {
              name,
              path: eventPath,
              isDirectory: action === 'addDir',
              isExpanded: false,
              children: action === 'addDir' ? [] : undefined
            }

            // Normalize projectPath for comparison
            const normProjectPath = projectPath.replace(/\\/g, '/')
            
            if (parentPath === normProjectPath) {
              // Add to root level
              if (!fileTree.find(n => n.path === eventPath)) {
                const newTree = [...fileTree, newNode].sort((a, b) => {
                  if (a.isDirectory && !b.isDirectory) return -1
                  if (!a.isDirectory && b.isDirectory) return 1
                  return a.name.localeCompare(b.name)
                })
                set({ fileTree: newTree })
              }
            } else {
              // Add to nested directory (will only add if parent is expanded)
              // Restore original backslashes if the project path uses them
              const originalParentPath = eventPath.substring(0, Math.max(eventPath.lastIndexOf('/'), eventPath.lastIndexOf('\\')))
              set({ fileTree: addNodeToTree(fileTree, originalParentPath, newNode) })
            }
          }
        })
        set({ _fileWatcherCleanup: cleanup })
      },

      cleanupFileWatcher: () => {
        const cleanup = get()._fileWatcherCleanup
        if (cleanup) {
          cleanup()
          set({ _fileWatcherCleanup: null })
        }
        // Stop the native watcher in main process
        window.codesterAPI.fs.unwatchDirectory()
      },

      // Restore project on hydration (after page refresh)
      hydrateProject: async () => {
        const { projectPath } = get()
        if (projectPath) {
          await get().refreshTree()
          get().setupFileWatcher()
        }
      }
    }),
    {
      name: 'codester-editor-state',
      partialize: (state) => ({
        projectPath: state.projectPath,
        activeFilePath: state.activeFilePath
        // NOTE: We don't persist openFiles or fileTree — they're reloaded from disk
      })
    }
  )
)
