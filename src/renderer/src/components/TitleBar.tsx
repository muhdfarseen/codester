/* ================================================================
   TitleBar — VS Code style window title bar
   Includes panel toggle buttons for sidebar, terminal, chat
   ================================================================ */

import { useAppStore } from '../stores/appStore'
import { IconBot, IconCode, IconSettings, IconMinimize, IconMaximize, IconClose, IconPanelLeft, IconPanelRight, IconTerminal } from './Icons'
import codesterFavicon from '../../../assets/codesterfavicon.svg'
import './TitleBar.css'

export default function TitleBar(): JSX.Element {
  const {
    currentView,
    setView,
    setShowSettings,
    showFileExplorer,
    showChatPanel,
    showTerminal,
    toggleFileExplorer,
    toggleChatPanel,
    toggleTerminal
  } = useAppStore()

  return (
    <header className="titlebar" id="titlebar">
      <div className="titlebar-left">
        <div className="titlebar-logo">
          <img src={codesterFavicon} alt="Codester" width={16} height={16} style={{ borderRadius: 3 }} />
          <span className="logo-text">Codester</span>
        </div>
      </div>

      <div className="titlebar-center">
        <div className="view-toggle" id="view-toggle">
          <button
            className={`view-toggle-btn ${currentView === 'agent-studio' ? 'active' : ''}`}
            onClick={() => setView('agent-studio')}
            id="btn-agent-studio"
          >
            <IconBot size={13} />
            <span>Agent Studio</span>
          </button>
          <button
            className={`view-toggle-btn ${currentView === 'code-view' ? 'active' : ''}`}
            onClick={() => setView('code-view')}
            id="btn-code-view"
          >
            <IconCode size={13} />
            <span>Code</span>
          </button>
        </div>
      </div>

      <div className="titlebar-right">
        {/* Panel toggle buttons */}
        <div className="panel-toggles">
          <button
            className={`titlebar-action ${showFileExplorer ? 'active' : ''}`}
            onClick={toggleFileExplorer}
            title="Toggle Sidebar (Ctrl+B)"
            id="btn-toggle-sidebar"
          >
            <IconPanelLeft size={14} />
          </button>
          <button
            className={`titlebar-action ${showTerminal ? 'active' : ''}`}
            onClick={toggleTerminal}
            title="Toggle Terminal (Ctrl+`)"
            id="btn-toggle-terminal"
          >
            <IconTerminal size={14} />
          </button>
          <button
            className={`titlebar-action ${showChatPanel ? 'active' : ''}`}
            onClick={toggleChatPanel}
            title="Toggle Chat Panel (Ctrl+J)"
            id="btn-toggle-chat"
          >
            <IconPanelRight size={14} />
          </button>
        </div>

        <div className="titlebar-separator" />

        <button
          className="titlebar-action"
          onClick={() => setShowSettings(true)}
          title="Settings"
          id="btn-settings"
        >
          <IconSettings size={14} />
        </button>
        <div className="window-controls">
          <button className="window-btn" onClick={() => window.codesterAPI.app.minimize()} id="btn-minimize">
            <IconMinimize />
          </button>
          <button className="window-btn" onClick={() => window.codesterAPI.app.maximize()} id="btn-maximize">
            <IconMaximize />
          </button>
          <button className="window-btn close" onClick={() => window.codesterAPI.app.close()} id="btn-close">
            <IconClose />
          </button>
        </div>
      </div>
    </header>
  )
}
