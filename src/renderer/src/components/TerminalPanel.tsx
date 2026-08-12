/* ================================================================
   TerminalPanel — VS Code-style Terminal using xterm.js
   Streams interactive shell and agent command output
   ================================================================ */

import { useEffect, useRef, useState, useCallback } from 'react'
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { useAppStore } from '../stores/appStore'
import { useEditorStore } from '../stores/editorStore'
import { IconX, IconPlus, IconTrash } from './Icons'
import '@xterm/xterm/css/xterm.css'
import './TerminalPanel.css'

export default function TerminalPanel(): JSX.Element {
  const { showTerminal, terminalHeight, setTerminalHeight, toggleTerminal } = useAppStore()
  const { projectPath } = useEditorStore()
  const containerRef = useRef<HTMLDivElement>(null)
  const resizeRef = useRef<HTMLDivElement>(null)
  
  const [terminalId, setTerminalId] = useState<string | null>(null)
  const [isResizing, setIsResizing] = useState(false)
  
  const terminalRef = useRef<Terminal | null>(null)
  const fitAddonRef = useRef<FitAddon | null>(null)

  const cleanupDataRef = useRef<(() => void) | null>(null)
  const cleanupExitRef = useRef<(() => void) | null>(null)
  const cleanupCmdRef = useRef<(() => void) | null>(null)

  // Initialize and create terminal
  const createTerminal = useCallback(async () => {
    if (!containerRef.current) return

    // Cleanup previous process
    if (terminalId) {
      await window.codesterAPI.terminal.kill(terminalId)
      setTerminalId(null)
    }

    cleanupDataRef.current?.()
    cleanupExitRef.current?.()

    // Create terminal UI
    containerRef.current.innerHTML = ''
    
    const term = new Terminal({
      cursorBlink: true,
      cursorStyle: 'block',
      fontSize: 13,
      fontFamily: 'Consolas, "Courier New", monospace, "JetBrains Mono"',
      theme: {
        background: '#1e1e1e',
        foreground: '#cccccc',
        cursor: '#aeafad',
        black: '#000000',
        red: '#cd3131',
        green: '#0dbc79',
        yellow: '#e5e510',
        blue: '#2472c8',
        magenta: '#bc3fbc',
        cyan: '#11a8cd',
        white: '#e5e5e5',
        brightBlack: '#666666',
        brightRed: '#f14c4c',
        brightGreen: '#23d18b',
        brightYellow: '#f5f543',
        brightBlue: '#3b8eea',
        brightMagenta: '#d670d6',
        brightCyan: '#29b8db',
        brightWhite: '#e5e5e5'
      },
      convertEol: true,
      rows: 15
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(containerRef.current)
    fitAddon.fit()

    terminalRef.current = term
    fitAddonRef.current = fitAddon

    // Spawn native shell via Electron PTY emulator
    const result = await window.codesterAPI.terminal.create(projectPath || undefined)
    if (result.success && result.data) {
      const id = result.data as string
      setTerminalId(id)

      // Send initial sizing
      window.codesterAPI.terminal.resize(id, term.cols, term.rows)

      // Sync resize events
      term.onResize(({ cols, rows }) => {
        window.codesterAPI.terminal.resize(id, cols, rows)
      })

      // Feed backend terminal data into xterm.js
      const cleanupData = window.codesterAPI.terminal.onData((termId, data) => {
        if (termId === id) {
          term.write(data)
        }
      })
      cleanupDataRef.current = cleanupData

      // Handle user key inputs and send to shell stdin
      term.onData((data) => {
        window.codesterAPI.terminal.write(id, data)
      })

      // Listen for process exit
      const cleanupExit = window.codesterAPI.terminal.onExit((termId, code) => {
        if (termId === id) {
          term.write(`\r\n\x1b[90m— Terminal process exited with code ${code} —\x1b[0m\r\n`)
          setTerminalId(null)
        }
      })
      cleanupExitRef.current = cleanupExit
    } else {
      term.write(`\r\n\x1b[31mFailed to start terminal shell: ${result.error}\x1b[0m\r\n`)
    }
  }, [projectPath])

  // Resize handling
  useEffect(() => {
    if (showTerminal && fitAddonRef.current) {
      // Small timeout to ensure DOM layout is updated
      const timer = setTimeout(() => {
        fitAddonRef.current?.fit()
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [showTerminal, terminalHeight])

  // Handle window resizing
  useEffect(() => {
    const handleResize = () => {
      fitAddonRef.current?.fit()
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Listen for agent command output (streams real-time logs to terminal view)
  useEffect(() => {
    const cleanup = window.codesterAPI.ai.onCommandOutput((cmdOutput) => {
      if (terminalRef.current) {
        terminalRef.current.write(cmdOutput)
      }
    })
    cleanupCmdRef.current = cleanup
    return () => cleanup()
  }, [])

  // Create terminal when shown
  useEffect(() => {
    if (showTerminal && !terminalId && containerRef.current) {
      createTerminal()
    }
  }, [showTerminal, terminalId, createTerminal])

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupDataRef.current?.()
      cleanupExitRef.current?.()
      cleanupCmdRef.current?.()
      if (terminalRef.current) {
        terminalRef.current.dispose()
      }
    }
  }, [])

  // Resize panel height logic
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
    const startY = e.clientY
    const startHeight = terminalHeight

    const onMouseMove = (moveEvent: MouseEvent): void => {
      const delta = startY - moveEvent.clientY
      const newHeight = Math.max(120, Math.min(600, startHeight + delta))
      setTerminalHeight(newHeight)
    }

    const onMouseUp = (): void => {
      setIsResizing(false)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      fitAddonRef.current?.fit()
    }

    document.addEventListener('mousemove', onMouseMove)
    document.addEventListener('mouseup', onMouseUp)
    document.body.style.cursor = 'ns-resize'
    document.body.style.userSelect = 'none'
  }, [terminalHeight, setTerminalHeight])

  if (!showTerminal) return <></>

  return (
    <div
      className={`terminal-panel ${isResizing ? 'resizing' : ''}`}
      style={{ height: `${terminalHeight}px` }}
      id="terminal-panel"
    >
      {/* Drag handle */}
      <div
        ref={resizeRef}
        className="terminal-resize-handle"
        onMouseDown={handleResizeStart}
      />

      {/* Header */}
      <div className="terminal-header">
        <div className="terminal-tabs">
          <div className="terminal-tab active">
            <span className="terminal-tab-icon">❯_</span>
            <span>Terminal</span>
          </div>
        </div>
        <div className="terminal-actions">
          <button
            className="btn btn-icon btn-ghost"
            onClick={createTerminal}
            title="New Terminal"
          >
            <IconPlus size={13} />
          </button>
          <button
            className="btn btn-icon btn-ghost"
            onClick={() => {
              terminalRef.current?.clear()
            }}
            title="Clear Terminal"
          >
            <IconTrash size={13} />
          </button>
          <button
            className="btn btn-icon btn-ghost"
            onClick={toggleTerminal}
            title="Close Terminal"
          >
            <IconX size={13} />
          </button>
        </div>
      </div>

      {/* Real xterm.js terminal mount point */}
      <div className="terminal-body-wrapper">
        <div ref={containerRef} className="terminal-xterm-container" />
      </div>
    </div>
  )
}
