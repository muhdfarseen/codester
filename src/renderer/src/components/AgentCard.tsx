/* ================================================================
   AgentCard — Clean card for agent display
   ================================================================ */

import type { Agent } from '../../../shared/types'
import { IconEdit, IconTrash, AgentIcon } from './Icons'
import './AgentCard.css'

interface AgentCardProps {
  agent: Agent
  onEdit: (agent: Agent) => void
  onDelete: (id: string) => void
  onToggleActive: (id: string) => void
}

export default function AgentCard({ agent, onEdit, onDelete, onToggleActive }: AgentCardProps): JSX.Element {
  return (
    <div className={`agent-card ${agent.isActive ? 'active' : ''}`}>
      <div className="agent-card-header">
        <div className="agent-card-icon">
          <AgentIcon icon={agent.icon} size={18} />
        </div>
        <button
          className={`status-toggle ${agent.isActive ? 'on' : 'off'}`}
          onClick={() => onToggleActive(agent.id)}
          title={agent.isActive ? 'Deactivate' : 'Activate'}
        >
          <div className="toggle-track">
            <div className="toggle-thumb" />
          </div>
        </button>
      </div>

      <div className="agent-card-body">
        <h3 className="agent-card-name">{agent.name}</h3>
        <p className="agent-card-description">{agent.description}</p>
        <div className="agent-card-tags">
          {agent.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="badge badge-accent">{tag}</span>
          ))}
        </div>
      </div>

      <div className="agent-card-footer">
        <span className="agent-card-model">
          {agent.model === 'kimi-k2' ? 'Kimi K2' : 
           agent.model === 'glm' ? 'GLM' : 
           agent.model === 'openrouter' ? 'OpenRouter' :
           agent.model === 'nvidia' ? 'NVIDIA' :
           agent.model === 'groq' ? 'Groq' :
           agent.model === 'gemini' ? 'Gemini' : 'Auto'}
        </span>
        <div className="agent-card-actions">
          <button className="btn btn-ghost btn-sm" onClick={() => onEdit(agent)}>
            <IconEdit size={12} /> Edit
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => onDelete(agent.id)}>
            <IconTrash size={12} />
          </button>
        </div>
      </div>
    </div>
  )
}
