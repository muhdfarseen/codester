/* ================================================================
   ChatPanel — Clean chat interface
   ================================================================ */

import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useChatStore } from '../stores/chatStore'
import { useAgentStore } from '../stores/agentStore'
import { useEditorStore } from '../stores/editorStore'
import { IconSend, IconTrash, IconUser, IconBot, IconChevronDown, IconX, IconAlertTriangle, IconCheck, AgentIcon, IconPlus, IconCode, IconSquare } from './Icons'
import type { ModelProvider, TreeNode } from '../../../shared/types'
import './ChatPanel.css'

const MODEL_NAMES: Record<ModelProvider, string> = {
  auto: 'Auto Model',
  gemini: 'Gemini 2.5 Flash',
  'nvidia-glm': 'GLM 5.2',
  'nvidia-minimax': 'MiniMax M3',
  'nvidia-nemotron': 'NVIDIA Nemotron 3 Ultra 550B',
  'nvidia-deepseek-flash': 'NVIDIA DeepSeek V4 Flash',
  'nvidia-deepseek-pro': 'NVIDIA DeepSeek V4 Pro',
  'nvidia-qwen': 'NVIDIA Qwen 3.5 122B',
  groq: 'Llama 3.3 70B',
  'gemini-2.5-pro': 'Gemini 2.5 Pro',
  'gemini-3.1-flash-lite': 'Gemini 3.1 Flash Lite',
  'gemini-3.5-flash': 'Gemini 3.5 Flash',
  'gemini-3-flash-preview': 'Gemini 3 Flash Preview',

  glm: 'GLM-4 Plus'
}

function formatFileTree(nodes: TreeNode[], depth = 0): string {
  let result = ''
  const indent = '  '.repeat(depth)
  for (const node of nodes) {
    if (node.name === 'node_modules' || node.name === '.git') continue
    result += `${indent}${node.isDirectory ? '📁 ' : '📄 '}${node.name}\n`
    if (node.isDirectory && node.children) {
      result += formatFileTree(node.children, depth + 1)
    }
  }
  return result
}

export default function ChatPanel(): JSX.Element {
  const { messages, isStreaming, selectedModel, setSelectedModel, sendMessage, cancelResponse, clearChat, error, clearError } =
    useChatStore()
  const { agents, selectedAgent, setSelectedAgent } = useAgentStore()
  const { 
    activeFilePath, 
    openFiles, 
    updateFileContent, 
    projectPath, 
    refreshTree, 
    openFile, 
    setProposedChange, 
    fileTree,
    proposedChanges,
    acceptAllProposedChanges,
    rejectAllProposedChanges
  } = useEditorStore()
  
  const [input, setInput] = useState('')
  const [attachedImages, setAttachedImages] = useState<string[]>([])
  const [showAgentPicker, setShowAgentPicker] = useState(false)
  const [showModelDropdown, setShowModelDropdown] = useState(false)
  const [includeContext, setIncludeContext] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const previousStreamingRef = useRef(isStreaming)

  const activeFile = openFiles.find(f => f.path === activeFilePath)

  const activeAgents = agents.filter((a) => a.isActive)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    const content = input.trim()
    if (!content || isStreaming) return
    setInput('')
    
    // Only pass agent system prompt + active file context.
    // The backend now handles deep file tree + agentic instructions.
    let sysPrompt = selectedAgent?.systemPrompt || ''
    if (includeContext && activeFile) {
      sysPrompt += `\n\n# Current File Context\nThe user is currently looking at the file: ${activeFile.path}\n\`\`\`${activeFile.language}\n${activeFile.content}\n\`\`\``
    }
    
    await sendMessage(content, selectedAgent?.id, selectedAgent?.name, sysPrompt, projectPath, attachedImages.length > 0 ? attachedImages : undefined)
    setAttachedImages([])
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items
    if (!items) return

    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile()
        if (file) {
          const reader = new FileReader()
          reader.onload = (event) => {
            if (event.target?.result) {
              setAttachedImages(prev => [...prev, event.target!.result as string])
            }
          }
          reader.readAsDataURL(file)
        }
      }
    }
  }

  const handleApplyCode = (code: string) => {
    if (activeFilePath) {
      setProposedChange(activeFilePath, code)
    }
  }

  const handleApplyAll = () => {
    const lastMsg = [...messages].reverse().find(m => m.role === 'assistant')
    if (!lastMsg || !lastMsg.content) return

    const codeBlockRegex = /```([a-zA-Z]+)?(?::([^\n]+))?\n([\s\S]*?)```/g
    let match
    let count = 0
    while ((match = codeBlockRegex.exec(lastMsg.content)) !== null) {
      let filepath = match[2]?.trim()
      let code = match[3].replace(/\n$/, '')
      
      let targetPath = activeFilePath
      if (filepath && projectPath) {
         targetPath = filepath.startsWith('/') ? filepath : `${projectPath}/${filepath}`
      }
      
      if (targetPath) {
        setProposedChange(targetPath, code)
        openFile(targetPath)
        count++
      }
    }
    
    if (count === 0 && activeFilePath) {
      const fallbackRegex = /```[a-zA-Z]*\n([\s\S]*?)```/g
      while ((match = fallbackRegex.exec(lastMsg.content)) !== null) {
        let code = match[1].replace(/\n$/, '')
        setProposedChange(activeFilePath, code)
      }
    }
  }

  useEffect(() => {
    if (previousStreamingRef.current === true && isStreaming === false) {
      // AI just finished responding
      handleApplyAll()
    }
    previousStreamingRef.current = isStreaming
  }, [isStreaming])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <aside className="chat-panel" id="chat-panel">
      <div className="chat-header">
        <div className="chat-header-top">
          <h3 className="chat-title">Chat</h3>
          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
            <button className="btn btn-secondary btn-xs" onClick={handleApplyAll} title="Apply all code from last message">
              <IconCheck size={12} /> Apply All
            </button>
            <button className="btn btn-ghost btn-icon" onClick={clearChat} title="Clear chat">
              <IconTrash size={14} />
            </button>
          </div>
        </div>

        <div className="chat-controls">
          <div className="agent-selector-wrapper">
            <button
              className={`btn btn-secondary agent-picker-btn ${selectedAgent ? 'has-agent' : ''}`}
              onClick={() => setShowAgentPicker(!showAgentPicker)}
              id="agent-picker-btn"
            >
              {selectedAgent ? (
                <>
                  <AgentIcon icon={selectedAgent.icon} size={13} />
                  <span className="agent-picker-name">{selectedAgent.name}</span>
                </>
              ) : (
                <>
                  <IconBot size={13} />
                  <span>No agent</span>
                </>
              )}
              <IconChevronDown size={12} />
            </button>

            {showAgentPicker && (
              <>
                <div className="picker-backdrop" onClick={() => setShowAgentPicker(false)} />
                <div className="agent-picker-dropdown" id="agent-picker-dropdown">
                  <button
                    className={`picker-item ${!selectedAgent ? 'active' : ''}`}
                    onClick={() => { setSelectedAgent(null); setShowAgentPicker(false) }}
                  >
                    <IconX size={13} />
                    <span>No Agent</span>
                  </button>
                  {activeAgents.length > 0 && (
                    <>
                      <div className="picker-divider" />
                      <div className="picker-label">Active Agents</div>
                      {activeAgents.map((agent) => (
                        <button
                          key={agent.id}
                          className={`picker-item ${selectedAgent?.id === agent.id ? 'active' : ''}`}
                          onClick={() => { setSelectedAgent(agent); setShowAgentPicker(false) }}
                        >
                          <AgentIcon icon={agent.icon} size={13} />
                          <div className="picker-item-info">
                            <span className="picker-item-name">{agent.name}</span>
                          </div>
                        </button>
                      ))}
                    </>
                  )}
                  {activeAgents.length === 0 && (
                    <div className="picker-empty">No active agents</div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="chat-error">
          <span><IconAlertTriangle size={12} /> {error}</span>
          <button className="btn btn-ghost btn-sm" onClick={clearError}>Dismiss</button>
        </div>
      )}

      <div className="chat-messages" id="chat-messages">
        {messages.length === 0 ? (
          <div className="chat-welcome">
            <p className="welcome-text">Send a message to start a conversation.</p>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className={`chat-message ${msg.role}`}>
              <div className="message-header">
                <span className="message-icon">
                  {msg.role === 'user' ? <IconUser size={13} /> : <IconBot size={13} />}
                </span>
                <span className="message-role">
                  {msg.role === 'user' ? 'You' : msg.agentName || 'Assistant'}
                </span>
                {msg.model && <span className="badge badge-accent">{msg.model}</span>}
              </div>
              <div className="message-content markdown-content">
                {msg.role === 'assistant' ? (
                  <>
                  {msg.agentActions && msg.agentActions.length > 0 && (
                    <details className="agent-actions-accordion" style={{ marginBottom: '12px', background: 'var(--bg-tertiary)', borderRadius: '6px', border: '1px solid var(--border-color)', overflow: 'hidden' }}>
                      <summary style={{ padding: '8px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)', userSelect: 'none', outline: 'none' }}>
                        <IconBot size={12} />
                        Exploring {msg.agentActions.length} action{msg.agentActions.length !== 1 ? 's' : ''}
                      </summary>
                      <div style={{ padding: '8px 12px', borderTop: '1px solid var(--border-color)', fontSize: '12px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                        {msg.agentActions.map(action => (
                          <div key={action.id} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                            <span style={{ color: 'var(--accent-color)' }}>➜</span>
                            {action.action}
                          </div>
                        ))}
                      </div>
                    </details>
                  )}
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      components={{
                        code({ node, inline, className, children, ...props }: any) {
                          const match = /language-([a-zA-Z]+)(?::(.+))?/.exec(className || '')
                          const lang = match ? match[1] : ''
                          const filepath = match && match[2] ? match[2].trim() : null
                          const codeString = String(children).replace(/\n$/, '')
                          
                          const isNewFile = !!filepath;
                          
                          const handleCreateFile = async () => {
                            if (!projectPath || !filepath) return
                            const fullPath = filepath.startsWith('/') ? filepath : `${projectPath}/${filepath}`
                            try {
                              const result = await window.codesterAPI.fs.writeFile(fullPath, codeString)
                              if (result.success) {
                                await refreshTree()
                                await openFile(fullPath)
                              }
                            } catch(e) {
                              console.error("Failed to create file", e)
                            }
                          }

                          return !inline && match ? (
                            <div className="code-block-wrapper">
                              <div className="code-block-header">
                                <span className="code-lang">{lang}{filepath ? ` - ${filepath}` : ''}</span>
                                {isNewFile ? (
                                  <button 
                                    className="btn btn-ghost btn-xs code-apply-btn" 
                                    onClick={handleCreateFile}
                                    title={`Create ${filepath}`}
                                    disabled={!projectPath}
                                  >
                                    <IconCheck size={12} /> Create File
                                  </button>
                                ) : activeFilePath ? (
                                  <button 
                                    className="btn btn-ghost btn-xs code-apply-btn" 
                                    onClick={() => setProposedChange(activeFilePath, codeString)}
                                    title={`Apply to ${activeFile?.name}`}
                                  >
                                    <IconCheck size={12} /> Apply
                                  </button>
                                ) : null}
                              </div>
                              <code className={className} {...props}>{children}</code>
                            </div>
                          ) : (
                            <code className={className} {...props}>{children}</code>
                          )
                        }
                      }}
                    >
                      {msg.content || ''}
                    </ReactMarkdown>
                    {msg.images && msg.images.length > 0 && (
                      <div className="message-images">
                        {msg.images.map((img, i) => (
                          <img key={i} src={img} alt="Attached image" className="message-image" />
                        ))}
                      </div>
                    )}
                    {msg.isStreaming && (
                      <span className="typing-indicator">
                        <span className="dot" /><span className="dot" /><span className="dot" />
                      </span>
                    )}
                  </>
                ) : (
                  <p>{msg.content}</p>
                )}
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="chat-input-area" id="chat-input-area">
        {Object.keys(proposedChanges).length > 0 && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            padding: '8px 12px',
            background: 'var(--bg-tertiary)',
            borderBottom: '1px solid var(--border-color)',
            borderTopLeftRadius: '8px',
            borderTopRightRadius: '8px',
            marginBottom: '8px',
            gap: '8px'
          }}>
            <IconCode size={14} style={{ color: 'var(--accent-color)' }} />
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)', flex: 1 }}>
              {Object.keys(proposedChanges).length} File{Object.keys(proposedChanges).length > 1 ? 's' : ''} With Changes
            </span>
            <button className="btn btn-ghost btn-sm" onClick={rejectAllProposedChanges}>
              Reject all
            </button>
            <button className="btn btn-primary btn-sm" onClick={acceptAllProposedChanges}>
              Accept all
            </button>
          </div>
        )}

        {selectedAgent && (
          <div className="active-agent-badge">
            <AgentIcon icon={selectedAgent.icon} size={12} />
            <span>{selectedAgent.name}</span>
            <button className="badge-close" onClick={() => setSelectedAgent(null)}>
              <IconX size={10} />
            </button>
          </div>
        )}
        
        <div className="context-toggle">
          <label className="context-label">
            <input 
              type="checkbox" 
              checked={includeContext} 
              onChange={(e) => setIncludeContext(e.target.checked)} 
            />
            {activeFile ? (
              <>Include <code>{activeFile.name}</code> &amp; File Tree</>
            ) : (
              <>Include File Tree Context</>
            )}
          </label>
        </div>

        <div className="chat-input-box">
          {attachedImages.length > 0 && (
            <div className="attached-images-container">
              {attachedImages.map((img, idx) => (
                <div key={idx} className="attached-image-wrapper">
                  <img src={img} alt="Attached" className="attached-image-preview" />
                  <button 
                    className="remove-image-btn" 
                    onClick={() => setAttachedImages(prev => prev.filter((_, i) => i !== idx))}
                  >
                    <IconX size={10} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <textarea
            ref={inputRef}
            className="chat-input-textarea"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder={isStreaming ? 'Generating...' : 'Ask anything, @ to mention, / for actions'}
            disabled={isStreaming}
            rows={2}
            id="chat-input"
          />

          <div className="chat-input-footer">
            <div className="chat-input-footer-left">
              <button className="btn-chat-action" title="Attach file or context">
                <IconPlus size={14} />
              </button>

              <div className="model-selector-wrapper">
                <button
                  className="model-selector-btn"
                  onClick={() => setShowModelDropdown(!showModelDropdown)}
                  disabled={isStreaming}
                >
                  <span>{MODEL_NAMES[selectedModel] || selectedModel}</span>
                  <span style={{ fontSize: '7px', marginLeft: '4px', opacity: 0.6 }}>▲</span>
                </button>

                {showModelDropdown && (
                  <>
                    <div className="dropdown-backdrop" onClick={() => setShowModelDropdown(false)} />
                    <div className="model-dropdown-list">
                      {(Object.keys(MODEL_NAMES) as ModelProvider[])
                        .filter((m) => m !== 'glm' && m !== 'gemini')
                        .map((m) => (
                          <button
                            key={m}
                            className={`model-dropdown-item ${selectedModel === m ? 'active' : ''}`}
                            onClick={() => {
                              setSelectedModel(m)
                              setShowModelDropdown(false)
                            }}
                          >
                            {MODEL_NAMES[m]}
                          </button>
                        ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="chat-input-footer-right">
              {isStreaming ? (
                <button
                  className="chat-send-btn stop"
                  onClick={cancelResponse}
                  title="Stop generating"
                  id="btn-stop"
                >
                  <IconSquare size={10} />
                </button>
              ) : (
                <button
                  className="chat-send-btn"
                  onClick={handleSend}
                  disabled={!input.trim()}
                  title="Send message"
                  id="btn-send"
                >
                  <IconSend size={12} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}
