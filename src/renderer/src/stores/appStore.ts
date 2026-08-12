/* ================================================================
   App Store — Global application state
   Includes panel visibility, sizes, and terminal toggle
   ================================================================ */

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type AppView = 'agent-studio' | 'code-view'

interface AppState {
  currentView: AppView
  showSettings: boolean
  isInitialized: boolean

  // Panel visibility & sizes
  showFileExplorer: boolean
  showChatPanel: boolean
  showTerminal: boolean
  fileExplorerWidth: number
  chatPanelWidth: number
  terminalHeight: number

  setView: (view: AppView) => void
  toggleView: () => void
  setShowSettings: (show: boolean) => void
  setInitialized: (init: boolean) => void

  // Panel toggles
  toggleFileExplorer: () => void
  toggleChatPanel: () => void
  toggleTerminal: () => void
  setFileExplorerWidth: (width: number) => void
  setChatPanelWidth: (width: number) => void
  setTerminalHeight: (height: number) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      currentView: 'code-view',
      showSettings: false,
      isInitialized: false,

      // Panel defaults
      showFileExplorer: true,
      showChatPanel: true,
      showTerminal: false,
      fileExplorerWidth: 250,
      chatPanelWidth: 360,
      terminalHeight: 250,

      setView: (view) => set({ currentView: view }),
      toggleView: () =>
        set((state) => ({
          currentView: state.currentView === 'agent-studio' ? 'code-view' : 'agent-studio'
        })),
      setShowSettings: (show) => set({ showSettings: show }),
      setInitialized: (init) => set({ isInitialized: init }),

      // Panel toggles
      toggleFileExplorer: () => set((s) => ({ showFileExplorer: !s.showFileExplorer })),
      toggleChatPanel: () => set((s) => ({ showChatPanel: !s.showChatPanel })),
      toggleTerminal: () => set((s) => ({ showTerminal: !s.showTerminal })),
      setFileExplorerWidth: (width) => set({ fileExplorerWidth: width }),
      setChatPanelWidth: (width) => set({ chatPanelWidth: width }),
      setTerminalHeight: (height) => set({ terminalHeight: height })
    }),
    {
      name: 'codester-app-state',
      partialize: (state) => ({
        currentView: state.currentView,
        showFileExplorer: state.showFileExplorer,
        showChatPanel: state.showChatPanel,
        showTerminal: state.showTerminal,
        fileExplorerWidth: state.fileExplorerWidth,
        chatPanelWidth: state.chatPanelWidth,
        terminalHeight: state.terminalHeight
      })
    }
  )
)
