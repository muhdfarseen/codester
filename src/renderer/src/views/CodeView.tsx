/* ================================================================
   CodeView — VS Code-like interface with editor + chat
   ================================================================ */

import { useEffect, useCallback } from 'react'
import Editor from '@monaco-editor/react'
import FileExplorer from '../components/FileExplorer'
import EditorTabs from '../components/EditorTabs'
import ChatPanel from '../components/ChatPanel'
import { useEditorStore } from '../stores/editorStore'
import { useAgentStore } from '../stores/agentStore'
import { IconFolderOpen, IconCode } from '../components/Icons'
import './CodeView.css'

export default function CodeView(): JSX.Element {
  const {
    openFiles,
    activeFilePath,
    projectPath,
    updateFileContent,
    saveFile,
    openProject
  } = useEditorStore()
  const { loadAgents } = useAgentStore()

  const activeFile = openFiles.find((f) => f.path === activeFilePath)

  useEffect(() => {
    loadAgents()
  }, [loadAgents])

  // Keyboard shortcut: Cmd/Ctrl + S to save
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        if (activeFilePath) saveFile(activeFilePath)
      }
    },
    [activeFilePath, saveFile]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return (
    <div className="code-view" id="code-view">
      <FileExplorer />

      <div className="editor-main">
        <EditorTabs />

        <div className="editor-content">
          {activeFile ? (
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
                minimap: { enabled: true, scale: 0.75 },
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
          ) : (
            <div className="editor-welcome">
              <div className="welcome-content">
                <div className="welcome-logo">
                  <IconCode size={48} className="welcome-icon" />
                  <span className="welcome-text">Codester</span>
                </div>

                {!projectPath ? (
                  <div className="welcome-actions">
                    <button className="btn btn-secondary btn-lg" onClick={openProject} id="btn-welcome-open">
                      <IconFolderOpen size={16} /> Open Folder
                    </button>
                    <div className="welcome-shortcuts">
                      <div className="shortcut">
                        <kbd>⌘</kbd><kbd>S</kbd>
                        <span>Save File</span>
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
              {projectPath ? projectPath.split('/').pop() : 'No Folder'}
            </span>
          </div>
        </div>
      </div>

      <ChatPanel />
    </div>
  )
}
