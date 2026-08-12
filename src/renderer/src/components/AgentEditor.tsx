/* ================================================================
   AgentEditor — Clean modal for creating/editing agents
   ================================================================ */

import { useState, useEffect } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { AgentIcon, IconX, AGENT_ICON_KEYS } from './Icons'
import type { Agent, ModelProvider } from '../../../shared/types'
import './AgentEditor.css'

interface AgentEditorProps {
  agent: Agent | null
  onSave: (agent: Agent) => void
  onClose: () => void
}

export default function AgentEditor({ agent, onSave, onClose }: AgentEditorProps): JSX.Element {
  const [name, setName] = useState(agent?.name || '')
  const [description, setDescription] = useState(agent?.description || '')
  const [icon, setIcon] = useState(agent?.icon || 'bot')
  const [systemPrompt, setSystemPrompt] = useState(agent?.systemPrompt || '')
  const [model, setModel] = useState<ModelProvider>(agent?.model || 'auto')
  const [tagsInput, setTagsInput] = useState(agent?.tags.join(', ') || '')
  const [showIconPicker, setShowIconPicker] = useState(false)

  useEffect(() => {
    if (agent) {
      setName(agent.name)
      setDescription(agent.description)
      setIcon(agent.icon)
      setSystemPrompt(agent.systemPrompt)
      setModel(agent.model)
      setTagsInput(agent.tags.join(', '))
    }
  }, [agent])

  const handleSave = () => {
    if (!name.trim() || !systemPrompt.trim()) return
    const tags = tagsInput.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean)
    const saved: Agent = {
      id: agent?.id || uuidv4(),
      name: name.trim(),
      description: description.trim(),
      icon,
      systemPrompt: systemPrompt.trim(),
      model,
      tags,
      isActive: agent?.isActive ?? true,
      createdAt: agent?.createdAt || Date.now(),
      updatedAt: Date.now()
    }
    onSave(saved)
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content agent-editor-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{agent ? 'Edit Agent' : 'Create Agent'}</h2>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><IconX size={14} /></button>
        </div>

        <div className="modal-body">
          <div className="editor-row">
            <div className="icon-picker-wrapper">
              <button className="icon-picker-btn" onClick={() => setShowIconPicker(!showIconPicker)}>
                <AgentIcon icon={icon} size={18} />
              </button>
              {showIconPicker && (
                <div className="icon-picker-grid">
                  {AGENT_ICON_KEYS.map((k) => (
                    <button
                      key={k}
                      className={`icon-option ${icon === k ? 'selected' : ''}`}
                      onClick={() => { setIcon(k); setShowIconPicker(false) }}
                    >
                      <AgentIcon icon={k} size={16} />
                    </button>
                  ))}
                </div>
              )}
            </div>
            <input
              className="input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Agent name"
              id="agent-name-input"
            />
          </div>

          <div className="editor-field">
            <label className="editor-label">Description</label>
            <input
              className="input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of this agent's specialization"
              id="agent-description-input"
            />
          </div>

          <div className="editor-field">
            <label className="editor-label">System Prompt</label>
            <textarea
              className="input system-prompt-input"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Define the agent's behavior, expertise, and guidelines..."
              rows={10}
              id="agent-prompt-input"
            />
          </div>

          <div className="editor-two-col">
            <div className="editor-field">
              <label className="editor-label">Model</label>
              <select
                className="input"
                value={model}
                onChange={(e) => setModel(e.target.value as ModelProvider)}
                id="agent-model-select"
              >
                <option value="auto">Auto</option>
                <option value="groq">Groq</option>
                <option value="gemini-2.5-pro">Gemini (2.5 Pro)</option>
                <option value="gemini-3.1-flash-lite">Gemini (3.1 Flash Lite)</option>
                <option value="gemini-3.5-flash">Gemini (3.5 Flash)</option>
                <option value="gemini-3-flash-preview">Gemini (3 Flash Preview)</option>
                <option value="nvidia-glm">NVIDIA (GLM 5.2)</option>
                <option value="nvidia-minimax">NVIDIA (MiniMax M3)</option>
                <option value="nvidia-nemotron">NVIDIA (Nemotron 3 Ultra 550B)</option>
                <option value="nvidia-deepseek-flash">NVIDIA (DeepSeek V4 Flash)</option>
                <option value="nvidia-deepseek-pro">NVIDIA (DeepSeek V4 Pro)</option>
                <option value="nvidia-qwen">NVIDIA (Qwen 3.5 122B)</option>
                <option value="glm">GLM</option>
              </select>
            </div>
            <div className="editor-field">
              <label className="editor-label">Tags</label>
              <input
                className="input"
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="react, frontend (comma separated)"
                id="agent-tags-input"
              />
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn btn-primary"
            onClick={handleSave}
            disabled={!name.trim() || !systemPrompt.trim()}
            id="btn-save-agent"
          >
            {agent ? 'Save Changes' : 'Create Agent'}
          </button>
        </div>
      </div>
    </div>
  )
}
