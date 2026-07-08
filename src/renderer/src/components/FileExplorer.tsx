/* ================================================================
   FileExplorer — VS Code style sidebar file tree
   ================================================================ */

import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import { IconFolder, IconFolderOpen, IconFile, IconFileCode, IconChevronRight, IconChevronDown, IconFilePlus, IconFolderPlus, IconRefresh, IconTrash } from './Icons'
import type { TreeNode } from '../../../shared/types'
import './FileExplorer.css'

function getFileIcon(name: string, isDirectory: boolean, isExpanded?: boolean) {
  if (isDirectory) return isExpanded ? <IconFolderOpen size={14} /> : <IconFolder size={14} />
  const ext = name.split('.').pop()?.toLowerCase() || ''
  const codeExts = ['ts', 'tsx', 'js', 'jsx', 'py', 'html', 'css', 'scss', 'json', 'yaml', 'yml', 'xml', 'sql', 'graphql', 'prisma', 'sh']
  if (codeExts.includes(ext)) return <IconFileCode size={14} />
  return <IconFile size={14} />
}

interface TreeItemProps {
  node: TreeNode
  depth: number
}

function TreeItem({ node, depth }: TreeItemProps): JSX.Element {
  const { toggleDirectory, openFile, activeFilePath, deleteItem, createFile, createDirectory } = useEditorStore()
  const [showContext, setShowContext] = useState(false)
  const [showNewInput, setShowNewInput] = useState<'file' | 'folder' | null>(null)
  const [newName, setNewName] = useState('')

  const handleClick = () => {
    if (node.isDirectory) {
      toggleDirectory(node.path)
    } else {
      openFile(node.path)
    }
  }

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setShowContext(!showContext)
  }

  const handleNewSubmit = async () => {
    if (!newName.trim()) return
    const parentPath = node.isDirectory ? node.path : node.path.split('/').slice(0, -1).join('/')
    if (showNewInput === 'file') {
      await createFile(parentPath, newName)
    } else {
      await createDirectory(parentPath, newName)
    }
    setShowNewInput(null)
    setNewName('')
  }

  return (
    <div className="tree-item-wrapper">
      <div
        className={`tree-item ${activeFilePath === node.path ? 'active' : ''}`}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
        onClick={handleClick}
        onContextMenu={handleContextMenu}
        title={node.path}
      >
        {node.isDirectory && (
          <span className="tree-chevron">
            {node.isExpanded ? <IconChevronDown size={12} /> : <IconChevronRight size={12} />}
          </span>
        )}
        {!node.isDirectory && <span className="tree-indent" />}
        <span className="tree-icon">{getFileIcon(node.name, node.isDirectory, node.isExpanded)}</span>
        <span className="tree-name">{node.name}</span>
      </div>

      {showContext && (
        <>
          <div className="context-backdrop" onClick={() => setShowContext(false)} />
          <div className="context-menu" style={{ left: `${depth * 16 + 24}px` }}>
            {node.isDirectory && (
              <>
                <button className="context-item" onClick={() => { setShowNewInput('file'); setShowContext(false) }}>
                  <IconFilePlus size={14} /> New File
                </button>
                <button className="context-item" onClick={() => { setShowNewInput('folder'); setShowContext(false) }}>
                  <IconFolderPlus size={14} /> New Folder
                </button>
                <div className="context-divider" />
              </>
            )}
            <button className="context-item danger" onClick={() => { deleteItem(node.path); setShowContext(false) }}>
              <IconTrash size={14} /> Delete
            </button>
          </div>
        </>
      )}

      {showNewInput && (
        <div className="new-item-input" style={{ paddingLeft: `${(depth + 1) * 16 + 8}px` }}>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleNewSubmit()
              if (e.key === 'Escape') { setShowNewInput(null); setNewName('') }
            }}
            placeholder={showNewInput === 'file' ? 'filename' : 'folder name'}
            autoFocus
            className="new-item-field"
          />
        </div>
      )}

      {node.isDirectory && node.isExpanded && node.children && (
        <div className="tree-children">
          {node.children.map((child) => (
            <TreeItem key={child.path} node={child} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  )
}

export default function FileExplorer(): JSX.Element {
  const { fileTree, projectPath, openProject, isLoadingTree, refreshTree, createFile, createDirectory } = useEditorStore()
  const [showNewInput, setShowNewInput] = useState<'file' | 'folder' | null>(null)
  const [newName, setNewName] = useState('')

  const handleNewSubmit = async () => {
    if (!newName.trim() || !projectPath) return
    if (showNewInput === 'file') await createFile(projectPath, newName)
    else await createDirectory(projectPath, newName)
    setShowNewInput(null)
    setNewName('')
  }

  return (
    <aside className="file-explorer" id="file-explorer">
      <div className="explorer-header">
        <span className="explorer-title">EXPLORER</span>
        <div className="explorer-actions">
          <button className="btn btn-icon btn-ghost" onClick={() => setShowNewInput('file')} title="New File"><IconFilePlus size={14} /></button>
          <button className="btn btn-icon btn-ghost" onClick={() => setShowNewInput('folder')} title="New Folder"><IconFolderPlus size={14} /></button>
          <button className="btn btn-icon btn-ghost" onClick={refreshTree} title="Refresh"><IconRefresh size={14} /></button>
        </div>
      </div>

      {projectPath && (
        <div className="project-name">{projectPath.split('/').pop()?.toUpperCase()}</div>
      )}

      <div className="explorer-tree">
        {!projectPath ? (
          <div className="explorer-empty">
            <p>No folder opened</p>
            <button className="btn btn-primary" onClick={openProject} id="btn-open-project">
              Open Folder
            </button>
          </div>
        ) : isLoadingTree ? (
          <div className="explorer-loading">
            <div className="loading-spinner" />
          </div>
        ) : (
          <>
            {showNewInput && (
              <div className="new-item-input" style={{ paddingLeft: '8px' }}>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleNewSubmit()
                    if (e.key === 'Escape') { setShowNewInput(null); setNewName('') }
                  }}
                  placeholder={showNewInput === 'file' ? 'filename' : 'folder name'}
                  autoFocus
                  className="new-item-field"
                />
              </div>
            )}
            {fileTree.map((node) => (
              <TreeItem key={node.path} node={node} depth={0} />
            ))}
          </>
        )}
      </div>
    </aside>
  )
}
