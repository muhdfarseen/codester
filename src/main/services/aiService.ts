/* ================================================================
   AI Service — Main Process
   Manages API clients for multiple providers via OpenAI-compatible SDK
   ================================================================ */

import { ipcMain, BrowserWindow } from 'electron'
import OpenAI from 'openai'
import { IPC_CHANNELS, ModelProvider, AppSettings } from '../../shared/types'
import { getSettings } from './settingsStore'

function createClient(provider: ModelProvider, apiKey: string): OpenAI {
  let baseURL = ''
  switch (provider) {
    case 'kimi-k2':
      baseURL = 'https://api.moonshot.ai/v1'
      break
    case 'glm':
      baseURL = 'https://api.z.ai/api/paas/v4/'
      break
    case 'openrouter':
      baseURL = 'https://openrouter.ai/api/v1'
      break
    case 'groq':
      baseURL = 'https://api.groq.com/openai/v1'
      break
    case 'gemini':
      baseURL = 'https://generativelanguage.googleapis.com/v1beta/openai/'
      break
    case 'nvidia':
      baseURL = 'https://integrate.api.nvidia.com/v1'
      break
    default:
      baseURL = 'https://api.moonshot.ai/v1'
  }

  return new OpenAI({ apiKey, baseURL })
}

function getModelId(provider: ModelProvider): string {
  switch (provider) {
    case 'kimi-k2':
      return 'kimi-k2-0711-preview'
    case 'glm':
      return 'glm-4-plus'
    case 'openrouter':
      return 'meta-llama/llama-3.3-70b-instruct:free'
    case 'groq':
      return 'llama-3.3-70b-versatile'
    case 'gemini':
      return 'gemini-2.0-flash'
    case 'nvidia':
      return 'moonshotai/kimi-k2.6'
    default:
      return 'kimi-k2-0711-preview'
  }
}

function resolveProvider(model: ModelProvider, settings: AppSettings): ModelProvider {
  if (model === 'auto') {
    // Prefer whichever has an API key configured (prioritize free ones first)
    if (settings.openrouterApiKey) return 'openrouter'
    if (settings.nvidiaApiKey) return 'nvidia'
    if (settings.groqApiKey) return 'groq'
    if (settings.geminiApiKey) return 'gemini'
    if (settings.kimiApiKey) return 'kimi-k2'
    if (settings.glmApiKey) return 'glm'
    return 'openrouter' // default fallback
  }
  return model
}

function getApiKeyForProvider(provider: ModelProvider, settings: AppSettings): string | undefined {
  switch (provider) {
    case 'kimi-k2': return settings.kimiApiKey
    case 'glm': return settings.glmApiKey
    case 'openrouter': return settings.openrouterApiKey
    case 'nvidia': return settings.nvidiaApiKey
    case 'groq': return settings.groqApiKey
    case 'gemini': return settings.geminiApiKey
    default: return undefined
  }
}

export function registerAIHandlers(): void {
  ipcMain.handle(
    IPC_CHANNELS.AI_CHAT,
    async (
      event,
      messages: Array<{ role: string; content: string }>,
      model: ModelProvider,
      systemPrompt?: string,
      workspacePath?: string | null
    ) => {
      try {
        const settings = getSettings()
        const provider = resolveProvider(model, settings)
        const apiKey = getApiKeyForProvider(provider, settings)

        if (!apiKey) {
          return {
            success: false,
            error: `No API key configured for ${provider}. Please add it in Settings.`
          }
        }

        const client = createClient(provider, apiKey)
        const modelId = getModelId(provider)

        // Build message array with optional system prompt
        const fullMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = []
        
        let finalSystemPrompt = systemPrompt || 'You are an autonomous AI coding agent.'
        if (workspacePath) {
          finalSystemPrompt += `\n\nYour current working directory is: ${workspacePath}`
        }

        fullMessages.push({ role: 'system', content: finalSystemPrompt })

        for (const msg of messages) {
          fullMessages.push({
            role: msg.role as 'user' | 'assistant' | 'system',
            content: msg.content
          })
        }

        const win = BrowserWindow.fromWebContents(event.sender)
        if (!win) return { success: false, error: 'Window not found' }

        // Define tools if workspace is available
        const tools: any[] = []
        if (workspacePath) {
          const fs = require('fs/promises')
          const path = require('path')
          const { exec } = require('child_process')
          const util = require('util')
          const execAsync = util.promisify(exec)

          tools.push({
            type: 'function',
            function: {
              name: 'create_file',
              description: 'Create a new file or overwrite an existing file with content.',
              parse: JSON.parse,
              function: async (args: { filepath: string; content: string }) => {
                try {
                  win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION, `Creating file: ${args.filepath}`)
                  const fullPath = path.resolve(workspacePath, args.filepath)
                  await fs.mkdir(path.dirname(fullPath), { recursive: true })
                  await fs.writeFile(fullPath, args.content, 'utf-8')
                  return `Successfully created ${args.filepath}`
                } catch (e) {
                  return `Error creating file: ${String(e)}`
                }
              },
              parameters: {
                type: 'object',
                properties: {
                  filepath: { type: 'string', description: 'Relative path to the file (e.g. src/App.tsx)' },
                  content: { type: 'string', description: 'The code content to write to the file' }
                },
                required: ['filepath', 'content']
              }
            }
          })

          tools.push({
            type: 'function',
            function: {
              name: 'run_command',
              description: 'Run a shell command in the workspace directory (e.g. npm install).',
              parse: JSON.parse,
              function: async (args: { command: string }) => {
                try {
                  win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION, `Running: ${args.command}`)
                  const { stdout, stderr } = await execAsync(args.command, { cwd: workspacePath })
                  return `STDOUT:\n${stdout}\n\nSTDERR:\n${stderr}`
                } catch (e: any) {
                  return `Error executing command: ${e.message}\n${e.stdout || ''}\n${e.stderr || ''}`
                }
              },
              parameters: {
                type: 'object',
                properties: {
                  command: { type: 'string', description: 'The bash command to run' }
                },
                required: ['command']
              }
            }
          })
        }

        // Run the agent loop
        const runner = client.beta.chat.completions.runTools({
          model: modelId,
          messages: fullMessages,
          stream: true,
          tools: tools.length > 0 ? tools : undefined
        })

        let fullContent = ''

        runner.on('content', (delta) => {
          fullContent += delta
          win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM, delta)
        })
        
        runner.on('error', (err) => {
          console.error('Agent loop error:', err)
          win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM_ERROR, String(err))
        })

        await runner.done()

        win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM_END, fullContent)

        return { success: true, data: fullContent, model: provider }
      } catch (error) {
        console.error('AI chat error:', error)
        const win = BrowserWindow.fromWebContents(event.sender)
        if (win) {
          win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM_ERROR, String(error))
        }
        return { success: false, error: String(error) }
      }
    }
  )
}
