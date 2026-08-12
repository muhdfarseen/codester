/* ================================================================
   CodeView — VS Code-like interface with resizable panels
   Editor + Chat + Terminal with drag handles
   ================================================================ */

import { useEffect, useCallback, useRef, useState } from 'react'
import Editor, { DiffEditor } from '@monaco-editor/react'
import FileExplorer from '../components/FileExplorer'
import EditorTabs from '../components/EditorTabs'
import ChatPanel from '../components/ChatPanel'
import TerminalPanel from '../components/TerminalPanel'
import { useEditorStore } from '../stores/editorStore'
import { useAgentStore } from '../stores/agentStore'
import { useAppStore } from '../stores/appStore'
import { IconFolderOpen, IconCheck, IconX } from '../components/Icons'
import codesterLogo from '../../../assets/codester.svg'
import './CodeView.css'

export default function CodeView(): JSX.Element {
  const {
    openFiles,
    activeFilePath,
    projectPath,
    updateFileContent,
    saveFile,
    openProject,
    setupFileWatcher,
    cleanupFileWatcher,
    hydrateProject,
    proposedChanges,
    setProposedChange,
    acceptProposedChange,
    rejectProposedChange
  } = useEditorStore()
  const { loadAgents } = useAgentStore()
  const {
    showFileExplorer,
    showChatPanel,
    showTerminal,
    fileExplorerWidth,
    chatPanelWidth,
    setFileExplorerWidth,
    setChatPanelWidth,
    toggleTerminal,
    toggleFileExplorer,
    toggleChatPanel
  } = useAppStore()

  const activeFile = openFiles.find((f) => f.path === activeFilePath)
  const [isResizingLeft, setIsResizingLeft] = useState(false)
  const [isResizingRight, setIsResizingRight] = useState(false)

  useEffect(() => {
    loadAgents()
  }, [loadAgents])

  // Hydrate project state on mount (restores after Ctrl+R refresh)
  useEffect(() => {
    hydrateProject()
    return () => cleanupFileWatcher()
  }, [hydrateProject, cleanupFileWatcher])

  // Setup file watcher when project is loaded
  useEffect(() => {
    if (projectPath) {
      setupFileWatcher()
      return () => cleanupFileWatcher()
    }
  }, [projectPath, setupFileWatcher, cleanupFileWatcher])

  // Listen for AI proposed changes
  useEffect(() => {
    const cleanup = window.codesterAPI.ai.onProposeChange((filepath, content) => {
      setProposedChange(filepath, content)
    })
    return cleanup
  }, [setProposedChange])

  // Keyboard shortcuts
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ctrl+S to save
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        if (activeFilePath) saveFile(activeFilePath)
      }
      // Ctrl+B toggle sidebar
      if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault()
        toggleFileExplorer()
      }
      // Ctrl+J toggle chat
      if ((e.metaKey || e.ctrlKey) && e.key === 'j') {
        e.preventDefault()
        toggleChatPanel()
      }
      // Ctrl+` toggle terminal
      if ((e.metaKey || e.ctrlKey) && e.key === '`') {
        e.preventDefault()
        toggleTerminal()
      }
    },
    [activeFilePath, saveFile, toggleFileExplorer, toggleChatPanel, toggleTerminal]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  // Left resize handle (File Explorer)
  const handleLeftResizeStart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      setIsResizingLeft(true)
      const startX = e.clientX
      const startWidth = fileExplorerWidth

      const onMouseMove = (moveEvent: MouseEvent): void => {
        const delta = moveEvent.clientX - startX
        const newWidth = Math.max(180, Math.min(500, startWidth + delta))
        setFileExplorerWidth(newWidth)
      }

      const onMouseUp = (): void => {
        setIsResizingLeft(false)
        document.removeEventListener('mousemove', onMouseMove)
        document.removeEventListener('mouseup', onMouseUp)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }

      document.addEventListener('mousemove', onMouseMove)
      document.addEventListener('mouseup', onMouseUp)
      document.body.style.cursor = 'ew-resize'
      document.body.style.userSelect = 'none'
    },
    [fileExplorerWidth, setFileExplorerWidth]
  )

  // Right resize handle (Chat Panel)
  const handleRightResizeStart = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      setIsResizingRight(true)
      const startX = e.clientX
      const startWidth = chatPanelWidth

      const onMouseMove = (moveEvent: MouseEvent): void => {
        const delta = startX - moveEvent.clientX
        const newWidth = Math.max(280, Math.min(600, startWidth + delta))
        setChatPanelWidth(newWidth)
      }

      const onMouseUp = (): void => {
        setIsResizingRight(false)
        document.removeEventListener('mousemove', onMouseMove)
        document.removeEventListener('mouseup', onMouseUp)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
      }

      document.addEventListener('mousemove', onMouseMove)
      document.addEventListener('mouseup', onMouseUp)
      document.body.style.cursor = 'ew-resize'
      document.body.style.userSelect = 'none'
    },
    [chatPanelWidth, setChatPanelWidth]
  )

  return (
    <div className={`code-view ${isResizingLeft || isResizingRight ? 'resizing' : ''}`} id="code-view">
      {/* Left Panel — File Explorer */}
      {showFileExplorer && (
        <>
          <div style={{ width: `${fileExplorerWidth}px`, flexShrink: 0 }}>
            <FileExplorer />
          </div>
          <div
            className="resize-handle resize-handle-left"
            onMouseDown={handleLeftResizeStart}
          />
        </>
      )}

      {/* Center — Editor + Terminal */}
      <div className="editor-main">
        <EditorTabs />

        <div className="editor-content">
          {activeFile ? (
            activeFilePath && proposedChanges[activeFilePath] !== undefined ? (
              <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <div style={{
                    position: 'absolute',
                    top: '16px',
                    right: '32px',
                    zIndex: 100,
                    display: 'flex',
                    gap: '4px',
                    background: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-color)',
                    padding: '4px',
                    borderRadius: '6px',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)'
                  }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => rejectProposedChange(activeFilePath)}>
                      <IconX size={14} /> Reject
                    </button>
                    <button className="btn btn-primary btn-sm" onClick={() => acceptProposedChange(activeFilePath)}>
                      <IconCheck size={14} /> Accept
                    </button>
                  </div>
                  <div style={{ flex: 1, minHeight: 0, width: '100%' }}>
                    <DiffEditor
                      height="100%"
                      width="100%"
                      language={activeFile.language}
                      original={activeFile.content}
                      modified={proposedChanges[activeFilePath]}
                      theme="vs-dark"
                      options={{
                        fontSize: 14,
                        fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Menlo, monospace",
                        fontLigatures: true,
                        minimap: { enabled: false },
                        scrollBeyondLastLine: false,
                        smoothScrolling: true,
                        renderLineHighlight: 'all',
                        padding: { top: 12 },
                        autoIndent: 'advanced',
                        wordWrap: 'off',
                        tabSize: 2,
                        contextmenu: true,
                        enableSplitViewResizing: true,
                        renderSideBySide: true,
                        readOnly: false,
                        originalEditable: false
                      }}
                    />
                  </div>
                </div>
              ) : (
                <Editor
                  height="100%"
                  language={activeFile.language}
                  value={activeFile.content}
                  theme="vs-dark"
                  onChange={(value) => {
                    if (value !== undefined && activeFilePath) {
                      updateFileContent(activeFilePath, value)
                    }
                  }}
                  options={{
                    fontSize: 14,
                    fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', Menlo, monospace",
                    fontLigatures: true,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    smoothScrolling: true,
                    cursorBlinking: 'smooth',
                    cursorSmoothCaretAnimation: 'on',
                    renderLineHighlight: 'all',
                    roundedSelection: false,
                    padding: { top: 12 },
                    bracketPairColorization: { enabled: true },
                    autoIndent: 'advanced',
                    formatOnPaste: true,
                    wordWrap: 'off',
                    tabSize: 2,
                    suggestOnTriggerCharacters: true,
                    quickSuggestions: true,
                    lineNumbers: 'on',
                    glyphMargin: false,
                    folding: true,
                    renderWhitespace: 'selection',
                    contextmenu: true,
                    mouseWheelZoom: true,
                    scrollbar: {
                      verticalScrollbarSize: 10,
                      horizontalScrollbarSize: 10
                    }
                  }}
                />
              )
          ) : (
            <div className="editor-welcome">
              <div className="welcome-content">
                <div className="welcome-logo">
                  <img src={codesterLogo} alt="Codester" className="welcome-logo-img" />
                </div>

                {!projectPath ? (
                  <div className="welcome-actions">
                    <button className="btn btn-secondary btn-lg" onClick={openProject} id="btn-welcome-open">
                      <IconFolderOpen size={16} /> Open Folder
                    </button>
                    <div className="welcome-shortcuts">
                      <div className="shortcut">
                        <kbd>Ctrl</kbd><kbd>S</kbd>
                        <span>Save File</span>
                      </div>
                      <div className="shortcut">
                        <kbd>Ctrl</kbd><kbd>B</kbd>
                        <span>Toggle Sidebar</span>
                      </div>
                      <div className="shortcut">
                        <kbd>Ctrl</kbd><kbd>`</kbd>
                        <span>Toggle Terminal</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="welcome-hint">Select a file from the explorer to start editing</p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Terminal Panel */}
        <TerminalPanel />

        {/* Status Bar */}
        <div className="status-bar" id="status-bar">
          <div className="status-left">
            {activeFile && (
              <>
                <span className="status-item">{activeFile.language}</span>
                <span className="status-item">{activeFile.name}</span>
                {activeFile.isDirty && (
                  <span className="status-item status-unsaved">Unsaved</span>
                )}
              </>
            )}
          </div>
          <div className="status-right">
            <span className="status-item">
              {projectPath ? projectPath.split(/[\\/]/).pop() : 'No Folder'}
            </span>
          </div>
        </div>
      </div>

      {/* Right resize handle + Chat Panel */}
      {showChatPanel && (
        <>
          <div
            className="resize-handle resize-handle-right"
            onMouseDown={handleRightResizeStart}
          />
          <div style={{ width: `${chatPanelWidth}px`, flexShrink: 0 }}>
            <ChatPanel />
          </div>
        </>
      )}
    </div>
  )
}
