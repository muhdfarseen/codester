/* ================================================================
   TitleBar — VS Code style window title bar
   ================================================================ */

import { useAppStore } from '../stores/appStore'
import { IconLogo, IconBot, IconCode, IconSettings, IconMinimize, IconMaximize, IconClose } from './Icons'
import './TitleBar.css'

export default function TitleBar(): JSX.Element {
  const { currentView, setView, setShowSettings } = useAppStore()

  return (
    <header className="titlebar" id="titlebar">
      <div className="titlebar-left">
        <div className="titlebar-logo">
          <IconLogo size={14} />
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
