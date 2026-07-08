/* ================================================================
   ChatPanel — Clean chat interface
   ================================================================ */

import { useState, useRef, useEffect } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useChatStore } from '../stores/chatStore'
import { useAgentStore } from '../stores/agentStore'
import { useEditorStore } from '../stores/editorStore'
import { IconSend, IconTrash, IconUser, IconBot, IconChevronDown, IconX, IconAlertTriangle, IconCheck, AgentIcon } from './Icons'
import type { ModelProvider } from '../../../shared/types'
import './ChatPanel.css'

export default function ChatPanel(): JSX.Element {
  const { messages, isStreaming, selectedModel, setSelectedModel, sendMessage, clearChat, error, clearError } =
    useChatStore()
  const { agents, selectedAgent, setSelectedAgent } = useAgentStore()
  const { activeFilePath, openFiles, updateFileContent, projectPath, refreshTree, openFile } = useEditorStore()
  
  const [input, setInput] = useState('')
  const [showAgentPicker, setShowAgentPicker] = useState(false)
  const [includeContext, setIncludeContext] = useState(true)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  const activeFile = openFiles.find(f => f.path === activeFilePath)

  const activeAgents = agents.filter((a) => a.isActive)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    const content = input.trim()
    if (!content || isStreaming) return
    setInput('')
    
    let sysPrompt = selectedAgent?.systemPrompt || ''
    if (includeContext && activeFile) {
      sysPrompt += `\n\n# Current File Context\nThe user is currently looking at the file: ${activeFile.path}\n\`\`\`${activeFile.language}\n${activeFile.content}\n\`\`\`\n\nUse this context to answer their question or provide code that replaces the current file content.`
    }
    
    sysPrompt += '\n\n# Agentic File Operations\nIf you want to create a new file or completely rewrite an existing file, wrap the content in a code block and append the filepath to the language tag like this:\n```tsx:src/components/NewComponent.tsx\n// code\n```'
    
    await sendMessage(content, selectedAgent?.id, selectedAgent?.name, sysPrompt, projectPath)
  }

  const handleApplyCode = (code: string) => {
    if (activeFilePath) {
      updateFileContent(activeFilePath, code)
    }
  }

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
          <button className="btn btn-ghost btn-icon" onClick={clearChat} title="Clear chat">
            <IconTrash size={14} />
          </button>
        </div>

        <div className="chat-controls">
          <select
            className="input model-select"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value as ModelProvider)}
            id="model-selector"
          >
            <option value="auto">Auto</option>
            <option value="openrouter">OpenRouter (Llama 3.3)</option>
            <option value="nvidia">NVIDIA (Kimi K2.5)</option>
            <option value="groq">Groq (Llama 3.3)</option>
            <option value="gemini">Gemini (2.0 Flash)</option>
            <option value="kimi-k2">Kimi K2</option>
            <option value="glm">GLM</option>
          </select>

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
                                    onClick={() => handleApplyCode(codeString)}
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
        {selectedAgent && (
          <div className="active-agent-badge">
            <AgentIcon icon={selectedAgent.icon} size={12} />
            <span>{selectedAgent.name}</span>
            <button className="badge-close" onClick={() => setSelectedAgent(null)}>
              <IconX size={10} />
            </button>
          </div>
        )}
        
        {activeFilePath && (
          <div className="context-toggle">
            <label className="context-label">
              <input 
                type="checkbox" 
                checked={includeContext} 
                onChange={(e) => setIncludeContext(e.target.checked)} 
              />
              Include <code>{activeFile?.name}</code>
            </label>
          </div>
        )}

        <div className="input-row">
          <textarea
            ref={inputRef}
            className="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isStreaming ? 'Generating...' : 'Type a message...'}
            disabled={isStreaming}
            rows={1}
            id="chat-input"
          />
          <button
            className={`btn btn-primary send-btn ${isStreaming ? 'disabled' : ''}`}
            onClick={handleSend}
            disabled={isStreaming || !input.trim()}
            id="btn-send"
          >
            {isStreaming ? (
              <div className="loading-spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
            ) : (
              <IconSend size={14} />
            )}
          </button>
        </div>
      </div>
    </aside>
  )
}
