/* ================================================================
   Settings Store — Main Process
   Persists app settings (API keys, preferences) to disk
   ================================================================ */

import { ipcMain, app } from 'electron'
import * as fs from 'fs'
import * as path from 'path'
import { IPC_CHANNELS, AppSettings } from '../../shared/types'

const SETTINGS_PATH = path.join(app.getPath('userData'), 'settings.json')

const DEFAULT_SETTINGS: AppSettings = {
  groqApiKey: '',
  geminiApiKey: '',
  nvidiaApiKey: '',
  defaultModel: 'gemini-3.1-flash-lite',
  theme: 'dark',
  fontSize: 14,
  lastProjectPath: undefined
}

let cachedSettings: AppSettings | null = null

export function getSettings(): AppSettings {
  if (cachedSettings) return cachedSettings

  try {
    if (fs.existsSync(SETTINGS_PATH)) {
      const content = fs.readFileSync(SETTINGS_PATH, 'utf-8')
      cachedSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(content) }
      return cachedSettings!
    }
  } catch {
    // Fall through to defaults
  }

  cachedSettings = { ...DEFAULT_SETTINGS }
  return cachedSettings
}

function saveSettings(settings: AppSettings): void {
  cachedSettings = settings
  fs.writeFileSync(SETTINGS_PATH, JSON.stringify(settings, null, 2), 'utf-8')
}

export function registerSettingsHandlers(): void {
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, async () => {
    try {
      return { success: true, data: getSettings() }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SAVE, async (_event, settings: AppSettings) => {
    try {
      saveSettings(settings)
      return { success: true }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })
}
