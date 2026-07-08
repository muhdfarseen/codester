/* ================================================================
   App — Root component with view switching
   ================================================================ */

import { useEffect } from 'react'
import TitleBar from './components/TitleBar'
import SettingsModal from './components/SettingsModal'
import AgentStudioView from './views/AgentStudioView'
import CodeView from './views/CodeView'
import { useAppStore } from './stores/appStore'
import { useChatStore } from './stores/chatStore'
import './App.css'

export default function App(): JSX.Element {
  const { currentView, showSettings, setInitialized } = useAppStore()
  const { setSelectedModel } = useChatStore()

  useEffect(() => {
    // Load settings on startup
    const init = async () => {
      try {
        const result = await window.codesterAPI.settings.get()
        if (result.success && result.data) {
          setSelectedModel(result.data.defaultModel)
        }
      } catch (error) {
        console.error('Failed to load settings:', error)
      }
      setInitialized(true)
    }
    init()
  }, [setInitialized, setSelectedModel])

  return (
    <div className="app" id="app-root">
      <TitleBar />

      <main className="app-content">
        <div className={`view-container ${currentView === 'agent-studio' ? 'active' : ''}`}>
          {currentView === 'agent-studio' && <AgentStudioView />}
        </div>
        <div className={`view-container ${currentView === 'code-view' ? 'active' : ''}`}>
          {currentView === 'code-view' && <CodeView />}
        </div>
      </main>

      {showSettings && <SettingsModal />}
    </div>
  )
}
