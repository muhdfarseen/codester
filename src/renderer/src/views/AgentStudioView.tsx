/* ================================================================
   AgentStudioView — Clean agent management interface
   ================================================================ */

import { useState, useEffect } from 'react'
import { v4 as uuidv4 } from 'uuid'
import { useAgentStore } from '../stores/agentStore'
import AgentCard from '../components/AgentCard'
import AgentEditor from '../components/AgentEditor'
import { IconPlus, IconSearch, AgentIcon } from '../components/Icons'
import type { Agent, AgentTemplate } from '../../../shared/types'
import './AgentStudioView.css'

export default function AgentStudioView(): JSX.Element {
  const { agents, templates, loadAgents, saveAgent, deleteAgent, toggleAgentActive } = useAgentStore()
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null)
  const [showEditor, setShowEditor] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => { loadAgents() }, [loadAgents])

  const activeAgents = agents.filter((a) => a.isActive)
  const filteredAgents = agents.filter(
    (a) => a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
           a.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const handleCreateFromTemplate = (template: AgentTemplate) => {
    const agent: Agent = {
      id: uuidv4(), name: template.name, description: template.description,
      icon: template.icon, systemPrompt: template.systemPrompt, model: template.model,
      tags: template.tags, isActive: true, createdAt: Date.now(), updatedAt: Date.now()
    }
    setEditingAgent(agent)
    setShowEditor(true)
  }

  const handleSave = async (agent: Agent) => {
    await saveAgent(agent)
    setShowEditor(false)
    setEditingAgent(null)
  }

  return (
    <div className="agent-studio" id="agent-studio">
      {/* Toolbar */}
      <div className="studio-toolbar">
        <div className="toolbar-left">
          <h2 className="studio-title">Agent Studio</h2>
          <span className="agent-count">{agents.length} agents</span>
        </div>
        <div className="toolbar-right">
          <div className="search-wrapper">
            <IconSearch size={13} className="search-icon" />
            <input
              className="input studio-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search agents..."
              id="agent-search"
            />
          </div>
          <button className="btn btn-primary" onClick={() => { setEditingAgent(null); setShowEditor(true) }} id="btn-create-agent">
            <IconPlus size={14} /> New Agent
          </button>
        </div>
      </div>

      <div className="studio-content">
        {/* Templates (when no agents) */}
        {agents.length === 0 && templates.length > 0 && (
          <div className="studio-section">
            <h3 className="section-title">Templates</h3>
            <div className="templates-grid">
              {templates.map((template, idx) => (
                <button key={idx} className="template-card" onClick={() => handleCreateFromTemplate(template)}>
                  <AgentIcon icon={template.icon} size={16} className="template-icon" />
                  <div className="template-info">
                    <span className="template-name">{template.name}</span>
                    <span className="template-desc">{template.description.slice(0, 60)}...</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Active Agents */}
        {activeAgents.length > 0 && !searchQuery && (
          <div className="studio-section">
            <h3 className="section-title">Active <span className="section-count">{activeAgents.length}</span></h3>
            <div className="agents-grid">
              {activeAgents.map((agent) => (
                <AgentCard key={agent.id} agent={agent} onEdit={(a) => { setEditingAgent(a); setShowEditor(true) }} onDelete={deleteAgent} onToggleActive={toggleAgentActive} />
              ))}
            </div>
          </div>
        )}

        {/* All Agents */}
        <div className="studio-section">
          <h3 className="section-title">All Agents</h3>
          {filteredAgents.length === 0 ? (
            <div className="studio-empty">
              {searchQuery
                ? <p>No agents match &quot;{searchQuery}&quot;</p>
                : <p>No agents created yet. Click &quot;New Agent&quot; or use a template to get started.</p>
              }
            </div>
          ) : (
            <div className="agents-grid">
              {filteredAgents.map((agent) => (
                <AgentCard key={agent.id} agent={agent} onEdit={(a) => { setEditingAgent(a); setShowEditor(true) }} onDelete={deleteAgent} onToggleActive={toggleAgentActive} />
              ))}
            </div>
          )}
        </div>

        {/* Templates (when agents exist) */}
        {agents.length > 0 && templates.length > 0 && (
          <div className="studio-section">
            <h3 className="section-title">Templates</h3>
            <div className="templates-compact">
              {templates.map((template, idx) => (
                <button key={idx} className="template-compact-card" onClick={() => handleCreateFromTemplate(template)}>
                  <AgentIcon icon={template.icon} size={13} />
                  <span>{template.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {showEditor && (
        <AgentEditor agent={editingAgent} onSave={handleSave} onClose={() => { setShowEditor(false); setEditingAgent(null) }} />
      )}
    </div>
  )
}
