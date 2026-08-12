/* ================================================================
   SettingsModal — Clean settings interface
   ================================================================ */

import { useState, useEffect } from 'react'
import { useAppStore } from '../stores/appStore'
import { IconX, IconEye, IconEyeOff, IconSave, IconCheck } from './Icons'
import type { AppSettings, ModelProvider } from '../../../shared/types'
import './SettingsModal.css'

export default function SettingsModal(): JSX.Element {
  const { setShowSettings } = useAppStore()
  const [settings, setSettings] = useState<AppSettings>({
    glmApiKey: '', groqApiKey: '', geminiApiKey: '', nvidiaApiKey: '', defaultModel: 'gemini-3.1-flash-lite', theme: 'dark', fontSize: 14
  })
  const [saved, setSaved] = useState(false)
  const [showKey, setShowKey] = useState<Record<string, boolean>>({})

  useEffect(() => {
    const load = async () => {
      const result = await window.codesterAPI.settings.get()
      if (result.success && result.data) setSettings({ ...settings, ...result.data })
    }
    load()
  }, [])

  const handleSave = async () => {
    const result = await window.codesterAPI.settings.save(settings)
    if (result.success) {
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
    }
  }

  const toggleKey = (key: string) => setShowKey(prev => ({ ...prev, [key]: !prev[key] }))

  return (
    <div className="modal-overlay" onClick={() => setShowSettings(false)}>
      <div className="modal-content settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Settings</h2>
          <button className="btn btn-ghost btn-icon" onClick={() => setShowSettings(false)}><IconX size={14} /></button>
        </div>

        <div className="modal-body">
          <div className="settings-section">
            <h3 className="settings-section-title">Free Providers API Keys</h3>
            <p className="settings-section-desc" style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '12px' }}>
              These providers offer highly capable free models suitable for coding tasks.
            </p>



            <div className="editor-field">
              <label className="editor-label">
                Groq API Key
                <span className="label-hint" style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '8px', fontWeight: 'normal' }}>
                  (Get from <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>console.groq.com/keys</a>)
                </span>
              </label>
              <div className="key-input-row">
                <input
                  className="input"
                  type={showKey['groq'] ? 'text' : 'password'}
                  value={settings.groqApiKey}
                  onChange={(e) => setSettings({ ...settings, groqApiKey: e.target.value })}
                  placeholder="gsk_..."
                />
                <button className="btn btn-ghost btn-icon" onClick={() => toggleKey('groq')}>
                  {showKey['groq'] ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                </button>
              </div>
              {settings.groqApiKey && <span className="badge badge-success" style={{ marginTop: 4 }}>Configured</span>}
            </div>

            <div className="editor-field">
              <label className="editor-label">
                NVIDIA API Key
                <span className="label-hint" style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '8px', fontWeight: 'normal' }}>
                  (Get from <a href="https://build.nvidia.com/nvidia-oss/llama-3-3-70b-instruct" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>build.nvidia.com</a>)
                </span>
              </label>
              <div className="key-input-row">
                <input
                  className="input"
                  type={showKey['nvidia'] ? 'text' : 'password'}
                  value={settings.nvidiaApiKey}
                  onChange={(e) => setSettings({ ...settings, nvidiaApiKey: e.target.value })}
                  placeholder="nvapi-..."
                />
                <button className="btn btn-ghost btn-icon" onClick={() => toggleKey('nvidia')}>
                  {showKey['nvidia'] ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                </button>
              </div>
              {settings.nvidiaApiKey && <span className="badge badge-success" style={{ marginTop: 4 }}>Configured</span>}
            </div>

            <div className="editor-field">
              <label className="editor-label">
                Gemini API Key
                <span className="label-hint" style={{ fontSize: '10px', color: 'var(--text-muted)', marginLeft: '8px', fontWeight: 'normal' }}>
                  (Get from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{ color: 'var(--accent-primary)', textDecoration: 'none' }}>aistudio.google.com</a>)
                </span>
              </label>
              <div className="key-input-row">
                <input
                  className="input"
                  type={showKey['gemini'] ? 'text' : 'password'}
                  value={settings.geminiApiKey}
                  onChange={(e) => setSettings({ ...settings, geminiApiKey: e.target.value })}
                  placeholder="AIzaSy..."
                />
                <button className="btn btn-ghost btn-icon" onClick={() => toggleKey('gemini')}>
                  {showKey['gemini'] ? <IconEyeOff size={14} /> : <IconEye size={14} />}
                </button>
              </div>
              {settings.geminiApiKey && <span className="badge badge-success" style={{ marginTop: 4 }}>Configured</span>}
            </div>
          </div>

          <div className="settings-section">
            <h3 className="settings-section-title">Preferences</h3>
            <div className="editor-two-col">
              <div className="editor-field">
                <label className="editor-label">Default Model</label>
                <select
                  className="input"
                  value={settings.defaultModel}
                  onChange={(e) => setSettings({ ...settings, defaultModel: e.target.value as ModelProvider })}
                >
                  <option value="auto">Auto (Prefer Free)</option>
                  <option value="nvidia-glm">NVIDIA (GLM 5.2)</option>
                  <option value="nvidia-minimax">NVIDIA (MiniMax M3)</option>
                  <option value="nvidia-nemotron">NVIDIA (Nemotron 3 Ultra 550B)</option>
                  <option value="nvidia-deepseek-flash">NVIDIA (DeepSeek V4 Flash)</option>
                  <option value="nvidia-deepseek-pro">NVIDIA (DeepSeek V4 Pro)</option>
                  <option value="nvidia-qwen">NVIDIA (Qwen 3.5 122B)</option>
                  <option value="groq">Groq (Llama 3.3 70B)</option>
                  <option value="gemini-2.5-pro">Gemini (2.5 Pro)</option>
                  <option value="gemini-3.1-flash-lite">Gemini (3.1 Flash Lite)</option>
                  <option value="gemini-3.5-flash">Gemini (3.5 Flash)</option>
                  <option value="gemini-3-flash-preview">Gemini (3 Flash Preview)</option>
                </select>
              </div>
              <div className="editor-field">
                <label className="editor-label">Font Size</label>
                <input
                  className="input"
                  type="number"
                  min="10"
                  max="24"
                  value={settings.fontSize}
                  onChange={(e) => setSettings({ ...settings, fontSize: parseInt(e.target.value) || 14 })}
                />
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={() => setShowSettings(false)}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSave} id="btn-save-settings">
            {saved ? <><IconCheck size={14} /> Saved</> : <><IconSave size={14} /> Save</>}
          </button>
        </div>
      </div>
    </div>
  )
}
