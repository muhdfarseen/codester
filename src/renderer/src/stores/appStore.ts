/* ================================================================
   App Store — Global application state
   ================================================================ */

import { create } from 'zustand'

export type AppView = 'agent-studio' | 'code-view'

interface AppState {
  currentView: AppView
  showSettings: boolean
  isInitialized: boolean

  setView: (view: AppView) => void
  toggleView: () => void
  setShowSettings: (show: boolean) => void
  setInitialized: (init: boolean) => void
}

export const useAppStore = create<AppState>((set) => ({
  currentView: 'code-view',
  showSettings: false,
  isInitialized: false,

  setView: (view) => set({ currentView: view }),
  toggleView: () =>
    set((state) => ({
      currentView: state.currentView === 'agent-studio' ? 'code-view' : 'agent-studio'
    })),
  setShowSettings: (show) => set({ showSettings: show }),
  setInitialized: (init) => set({ isInitialized: init })
}))
