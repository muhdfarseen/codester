/* ================================================================
   FileExplorer — VS Code style sidebar file tree
   ================================================================ */

import { useState } from 'react'
import { useEditorStore } from '../stores/editorStore'
import { IconChevronRight, IconChevronDown, IconFilePlus, IconFolderPlus, IconRefresh, IconTrash } from './Icons'
import { IconFolderOpen } from './Icons'
import type { TreeNode } from '../../../shared/types'
import './FileExplorer.css'

/* ---- Material Icon Theme – Colorful File Icons ---- */

function MaterialFileIcon({ name, size = 14 }: { name: string; size?: number }): JSX.Element {
  const ext = name.split('.').pop()?.toLowerCase() || ''
  const base = name.toLowerCase()

  // Special filenames
  if (base === 'package.json') return <svg width={size} height={size} viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2" fill="#8BC34A"/><text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold" fontFamily="sans-serif">N</text></svg>
  if (base === 'tsconfig.json' || base === 'tsconfig.node.json' || base === 'tsconfig.web.json') return <svg width={size} height={size} viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2" fill="#3178C6"/><text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold" fontFamily="sans-serif">TS</text></svg>
  if (base === '.gitignore' || base === '.gitattributes') return <svg width={size} height={size} viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#F05032"/><text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">G</text></svg>
  if (base === '.env' || base.startsWith('.env.')) return <svg width={size} height={size} viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2" fill="#ECD53F"/><text x="12" y="16" textAnchor="middle" fill="#333" fontSize="8" fontWeight="bold" fontFamily="sans-serif">ENV</text></svg>
  if (base === 'dockerfile' || base.startsWith('dockerfile.')) return <svg width={size} height={size} viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2" fill="#2496ED"/><text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="bold" fontFamily="sans-serif">🐳</text></svg>
  if (base === 'readme.md') return <svg width={size} height={size} viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2" fill="#42A5F5"/><text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="8" fontWeight="bold" fontFamily="sans-serif">MD</text></svg>
  if (base === 'license' || base === 'license.md') return <svg width={size} height={size} viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2" fill="#FF9800"/><text x="12" y="16" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="bold" fontFamily="sans-serif">⚖</text></svg>
  if (base === 'yarn.lock' || base === 'package-lock.json' || base === 'pnpm-lock.yaml') return <svg width={size} height={size} viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="2" fill="#78909C"/><path d="M12 7v4l2 2" stroke="#fff" strokeWidth="1.5" fill="none" strokeLinecap="round"/><circle cx="12" cy="12" r="5" stroke="#fff" strokeWidth="1.2" fill="none"/></svg>

  // By extension
  const iconMap: Record<string, { bg: string; fg: string; label: string }> = {
    ts: { bg: '#3178C6', fg: '#fff', label: 'TS' },
    tsx: { bg: '#3178C6', fg: '#fff', label: 'TX' },
    js: { bg: '#F7DF1E', fg: '#333', label: 'JS' },
    jsx: { bg: '#61DAFB', fg: '#333', label: 'JX' },
    json: { bg: '#F5C842', fg: '#333', label: '{ }' },
    html: { bg: '#E44D26', fg: '#fff', label: '<>' },
    css: { bg: '#2965F1', fg: '#fff', label: '#' },
    scss: { bg: '#CD6799', fg: '#fff', label: 'S' },
    less: { bg: '#1D365D', fg: '#fff', label: 'L' },
    md: { bg: '#42A5F5', fg: '#fff', label: 'M' },
    py: { bg: '#3776AB', fg: '#FFD43B', label: 'Py' },
    yaml: { bg: '#CB171E', fg: '#fff', label: 'Y' },
    yml: { bg: '#CB171E', fg: '#fff', label: 'Y' },
    xml: { bg: '#FF6600', fg: '#fff', label: 'X' },
    svg: { bg: '#FFB13B', fg: '#333', label: 'Sv' },
    sql: { bg: '#00758F', fg: '#fff', label: 'SQ' },
    sh: { bg: '#4EAA25', fg: '#fff', label: '$' },
    bash: { bg: '#4EAA25', fg: '#fff', label: '$' },
    graphql: { bg: '#E535AB', fg: '#fff', label: 'GQ' },
    prisma: { bg: '#2D3748', fg: '#5DE5D5', label: 'P' },
    toml: { bg: '#9C4121', fg: '#fff', label: 'T' },
    ini: { bg: '#8E8E8E', fg: '#fff', label: 'ini' },
    env: { bg: '#ECD53F', fg: '#333', label: '.e' },
    png: { bg: '#A5D6A7', fg: '#333', label: '🖼' },
    jpg: { bg: '#A5D6A7', fg: '#333', label: '🖼' },
    jpeg: { bg: '#A5D6A7', fg: '#333', label: '🖼' },
    gif: { bg: '#A5D6A7', fg: '#333', label: '🖼' },
    webp: { bg: '#A5D6A7', fg: '#333', label: '🖼' },
    ico: { bg: '#A5D6A7', fg: '#333', label: '🖼' },
    mp4: { bg: '#F44336', fg: '#fff', label: '▶' },
    mp3: { bg: '#AB47BC', fg: '#fff', label: '♪' },
    woff: { bg: '#F44336', fg: '#fff', label: 'W' },
    woff2: { bg: '#F44336', fg: '#fff', label: 'W2' },
    ttf: { bg: '#F44336', fg: '#fff', label: 'TT' },
    lock: { bg: '#78909C', fg: '#fff', label: '🔒' },
    log: { bg: '#90A4AE', fg: '#fff', label: 'log' },
    txt: { bg: '#90A4AE', fg: '#fff', label: 'txt' },
    conf: { bg: '#607D8B', fg: '#fff', label: '⚙' },
    cfg: { bg: '#607D8B', fg: '#fff', label: '⚙' },
  }

  const icon = iconMap[ext]
  if (icon) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24">
        <rect x="2" y="2" width="20" height="20" rx="3" fill={icon.bg} />
        <text x="12" y="16" textAnchor="middle" fill={icon.fg} fontSize={icon.label.length > 2 ? '7' : '9'} fontWeight="bold" fontFamily="sans-serif">{icon.label}</text>
      </svg>
    )
  }

  // Default file icon
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#8E8E93" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
    </svg>
  )
}

/* ---- Material Icon Theme – Colorful Folder Icons ---- */

function MaterialFolderIcon({ name, isOpen, size = 14 }: { name: string; isOpen?: boolean; size?: number }): JSX.Element {
  const lower = name.toLowerCase()

  // Map well-known folder names to colors
  const folderColors: Record<string, string> = {
    src: '#42A5F5',
    source: '#42A5F5',
    lib: '#7E57C2',
    dist: '#FF7043',
    build: '#FF7043',
    out: '#FF7043',
    public: '#66BB6A',
    assets: '#66BB6A',
    static: '#66BB6A',
    components: '#42A5F5',
    pages: '#EC407A',
    views: '#EC407A',
    hooks: '#AB47BC',
    utils: '#FFCA28',
    helpers: '#FFCA28',
    services: '#26C6DA',
    api: '#26C6DA',
    styles: '#CE93D8',
    css: '#CE93D8',
    config: '#78909C',
    configs: '#78909C',
    scripts: '#8BC34A',
    test: '#EF5350',
    tests: '#EF5350',
    __tests__: '#EF5350',
    spec: '#EF5350',
    node_modules: '#8BC34A',
    '.git': '#F05032',
    '.github': '#F05032',
    '.vscode': '#0078D7',
    types: '#3178C6',
    interfaces: '#3178C6',
    models: '#FF8A65',
    store: '#7E57C2',
    stores: '#7E57C2',
    state: '#7E57C2',
    middleware: '#FF8A65',
    routes: '#FFA726',
    router: '#FFA726',
    layouts: '#AB47BC',
    shared: '#78909C',
    common: '#78909C',
    images: '#66BB6A',
    icons: '#66BB6A',
    fonts: '#F44336',
    docs: '#42A5F5',
    main: '#42A5F5',
    renderer: '#66BB6A',
    preload: '#FFCA28',
  }

  const color = folderColors[lower] || '#90A4AE'

  if (isOpen) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <path d="M6 14l1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.55 6a2 2 0 0 1-1.94 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill={color} fillOpacity="0.15" />
      </svg>
    )
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill={color} fillOpacity="0.2" />
    </svg>
  )
}

function getFileIcon(name: string, isDirectory: boolean, isExpanded?: boolean) {
  if (isDirectory) return <MaterialFolderIcon name={name} isOpen={isExpanded} size={15} />
  return <MaterialFileIcon name={name} size={15} />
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
          <button className="btn btn-icon btn-ghost" onClick={openProject} title="Open Folder"><IconFolderOpen size={14} /></button>
          <button className="btn btn-icon btn-ghost" onClick={() => setShowNewInput('file')} title="New File"><IconFilePlus size={14} /></button>
          <button className="btn btn-icon btn-ghost" onClick={() => setShowNewInput('folder')} title="New Folder"><IconFolderPlus size={14} /></button>
          <button className="btn btn-icon btn-ghost" onClick={refreshTree} title="Refresh"><IconRefresh size={14} /></button>
        </div>
      </div>

      {projectPath && (
        <div className="project-name">{projectPath.split(/[\\/]/).pop()?.toUpperCase()}</div>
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
