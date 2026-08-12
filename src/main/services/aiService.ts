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



    case 'groq':
      baseURL = 'https://api.groq.com/openai/v1'
      break
    case 'gemini':
    case 'gemini-2.5-pro':
    case 'gemini-3.1-flash-lite':
    case 'gemini-3.5-flash':
    case 'gemini-3-flash-preview':
      baseURL = 'https://generativelanguage.googleapis.com/v1beta/openai/'
      break
    case 'nvidia-glm':
    case 'nvidia-minimax':
    case 'nvidia-nemotron':
    case 'nvidia-deepseek-flash':
    case 'nvidia-deepseek-pro':
    case 'nvidia-qwen':
    case 'glm':
      baseURL = 'https://integrate.api.nvidia.com/v1'
      break
    default:
      baseURL = 'https://integrate.api.nvidia.com/v1'
  }

  return new OpenAI({ apiKey, baseURL })
}

function getModelId(provider: ModelProvider): string {
  switch (provider) {

    case 'glm':
      return 'z-ai/glm-5.2'

    case 'groq':
      return 'llama-3.3-70b-versatile'
    case 'gemini':
      return 'gemini-2.5-flash'
    case 'gemini-2.5-pro':
      return 'gemini-2.5-pro'
    case 'gemini-3.1-flash-lite':
      return 'gemini-3.1-flash-lite'
    case 'gemini-3.5-flash':
      return 'gemini-3.5-flash'
    case 'gemini-3-flash-preview':
      return 'gemini-3-flash-preview'
    case 'nvidia-glm':
      return 'z-ai/glm-5.2'
    case 'nvidia-minimax':
      return 'minimaxai/minimax-m3'
    case 'nvidia-nemotron':
      return 'nvidia/nemotron-3-ultra-550b-a55b'
    case 'nvidia-deepseek-flash':
      return 'deepseek-ai/deepseek-v4-flash'
    case 'nvidia-deepseek-pro':
      return 'deepseek-ai/deepseek-v4-pro'
    case 'nvidia-qwen':
      return 'qwen/qwen3.5-122b-a10b'
    default:
      return 'z-ai/glm-5.2'
  }
}

function resolveProvider(model: ModelProvider, settings: AppSettings): ModelProvider {
  if (model === 'auto') {
    // Prefer whichever has an API key configured (prioritize free ones first)

    if (settings.nvidiaApiKey) return 'nvidia-glm'
    if (settings.groqApiKey) return 'groq'
    if (settings.geminiApiKey) return 'gemini'

    return 'groq' // default fallback
  }
  return model
}

function getApiKeyForProvider(provider: ModelProvider, settings: AppSettings): string | undefined {
  switch (provider) {



    case 'nvidia-glm':
    case 'nvidia-minimax':
    case 'nvidia-nemotron':
    case 'nvidia-deepseek-flash':
    case 'nvidia-deepseek-pro':
    case 'nvidia-qwen':
    case 'glm':
      return settings.nvidiaApiKey
    case 'groq': return settings.groqApiKey
    case 'gemini':
    case 'gemini-2.5-pro':
    case 'gemini-3.1-flash-lite':
    case 'gemini-3.5-flash':
    case 'gemini-3-flash-preview':
      return settings.geminiApiKey
    default: return undefined
  }
}

// ── Deep File Tree for AI Context ────────────────────────────────
const EXCLUDED_DIRS = new Set([
  'node_modules', '.git', '.next', 'dist', 'build', 'out',
  '.cache', '.turbo', 'coverage', '__pycache__', '.vscode',
  '.idea', 'vendor', 'tmp', 'temp', '.svn', 'bower_components'
])

const EXCLUDED_FILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml',
  '.DS_Store', 'Thumbs.db'
])

async function buildDeepTreeString(dirPath: string, depth = 0, maxDepth = 5, maxFiles = 500): Promise<{ tree: string; count: number }> {
  const fsNode = require('fs/promises')
  const pathNode = require('path')
  let result = ''
  let fileCount = 0

  if (depth > maxDepth) return { tree: '', count: 0 }

  try {
    const entries = await fsNode.readdir(dirPath, { withFileTypes: true })
    const sorted = entries.sort((a: any, b: any) => {
      if (a.isDirectory() && !b.isDirectory()) return -1
      if (!a.isDirectory() && b.isDirectory()) return 1
      return a.name.localeCompare(b.name)
    })

    const indent = '  '.repeat(depth)
    for (const entry of sorted) {
      if (fileCount >= maxFiles) break

      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) continue
        result += `${indent}├── ${entry.name}/\n`
        const sub = await buildDeepTreeString(
          pathNode.join(dirPath, entry.name), depth + 1, maxDepth, maxFiles - fileCount
        )
        result += sub.tree
        fileCount += sub.count
      } else {
        if (EXCLUDED_FILES.has(entry.name)) continue
        result += `${indent}├── ${entry.name}\n`
        fileCount++
      }
    }
  } catch {
    // ignore permission errors etc.
  }

  return { tree: result, count: fileCount }
}

// ── Agentic System Prompt ────────────────────────────────────────
function buildAgenticSystemPrompt(workspacePath: string, treeStr: string, userSystemPrompt?: string): string {
  return `You are an autonomous AI coding agent inside the Codester IDE.

## CRITICAL RULES — READ CAREFULLY
1. You MUST use your tools to accomplish coding tasks. DO NOT paste code blocks in chat.
2. To modify an existing file: first call \`read_file\` to see its current contents, then call \`edit_file\` with the FULL modified file content. The user will review changes in a diff editor.
3. To create a brand new file that doesn't exist yet: call \`create_file\` with the filepath and full content.
4. NEVER use \`create_file\` on files that already exist — always use \`edit_file\` instead.
5. To find code: call \`search_codebase\` with a query string.
6. To run commands (e.g. npm install): call \`run_command\`.
7. NEVER output raw code in your response. Always use edit_file or create_file tool calls.
8. When editing a file, you MUST provide the ENTIRE file content in edit_file, not just the changed parts.
9. Always read a file before editing it to understand its current state.
10. IMPORTANT: You MUST trigger tools using the native JSON function calling API. DO NOT output raw text tool tags like <tool_call> or markdown code blocks for tool calls.

## Available Tools
- \`read_file(filepath)\` — Read a file's contents
- \`edit_file(filepath, content)\` — Propose an edit to an existing file (user reviews in diff editor)
- \`create_file(filepath, content)\` — Create a new file that doesn't exist yet
- \`search_codebase(query)\` — Search for text patterns across the codebase
- \`run_command(command)\` — Run a shell command

## Workspace
Current working directory: ${workspacePath}

## Project File Tree
\`\`\`
${treeStr}\`\`\`
${userSystemPrompt ? `\n## Additional Instructions\n${userSystemPrompt}` : ''}
`
}

/**
 * Run a shell command with real-time output streaming to the renderer.
 * Uses child_process.spawn for streaming instead of execAsync for batch.
 */
function runCommandStreaming(
  command: string,
  cwd: string,
  win: BrowserWindow
): Promise<string> {
  return new Promise((resolve, reject) => {
    const { spawn } = require('child_process')
    const isWin = process.platform === 'win32'
    const shell = isWin ? 'cmd.exe' : '/bin/sh'
    const shellArgs = isWin ? ['/c', command] : ['-c', command]

    const proc = spawn(shell, shellArgs, { cwd, env: process.env })
    let output = ''

    proc.stdout?.on('data', (data: Buffer) => {
      const chunk = data.toString()
      output += chunk
      win.webContents.send(IPC_CHANNELS.AI_COMMAND_OUTPUT, chunk)
    })

    proc.stderr?.on('data', (data: Buffer) => {
      const chunk = data.toString()
      output += chunk
      win.webContents.send(IPC_CHANNELS.AI_COMMAND_OUTPUT, chunk)
    })

    proc.on('close', (code: number) => {
      if (code === 0) {
        resolve(output)
      } else {
        resolve(`Process exited with code ${code}\n${output}`)
      }
    })

    proc.on('error', (err: Error) => {
      reject(err)
    })
  })
}

let activeChatAbortController: AbortController | null = null

export function registerAIHandlers(): void {
  ipcMain.handle(
    IPC_CHANNELS.AI_CHAT,
    async (
      event,
      messages: Array<{ role: string; content: string; images?: string[] }>,
      model: ModelProvider,
      systemPrompt?: string,
      workspacePath?: string | null
    ) => {
      // Abort any active response generation
      if (activeChatAbortController) {
        activeChatAbortController.abort()
      }
      activeChatAbortController = new AbortController()
      const abortController = activeChatAbortController
      const signal = abortController.signal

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

        // Build message array with agentic system prompt
        const fullMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string; images?: string[] }> = []

        let finalSystemPrompt: string
        if (workspacePath) {
          // Build deep file tree on the backend for full context
          const { tree } = await buildDeepTreeString(workspacePath)
          finalSystemPrompt = buildAgenticSystemPrompt(workspacePath, tree, systemPrompt)
        } else {
          finalSystemPrompt = systemPrompt || 'You are a helpful AI coding assistant.'
        }

        fullMessages.push({ role: 'system', content: finalSystemPrompt })

        for (const msg of messages) {
          fullMessages.push({
            role: msg.role as 'user' | 'assistant' | 'system',
            content: msg.content,
            images: msg.images
          })
        }

        const win = BrowserWindow.fromWebContents(event.sender)
        if (!win) return { success: false, error: 'Window not found' }

        // Define tools if workspace is available and provider supports them
        // Define tools if workspace is available and provider supports them
        const tools: any[] = []
        const supportsTools = true

        if (workspacePath && supportsTools) {
          const fs = require('fs/promises')
          const path = require('path')

          tools.push({
            type: 'function',
            function: {
              name: 'create_file',
              description: 'Create a new file with content, or propose changes to an existing file. New files are created immediately. Existing files are sent to the diff editor for user review.',
              parse: JSON.parse,
              function: async (args: { filepath: string; content: string }) => {
                try {
                  const fullPath = path.resolve(workspacePath, args.filepath)
                  // Check if file already exists
                  let fileExists = false
                  try {
                    await fs.access(fullPath)
                    fileExists = true
                  } catch {
                    fileExists = false
                  }

                  if (fileExists) {
                    // Route existing files through the diff/proposal system
                    // This prevents HMR from applying incomplete changes mid-edit
                    win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION, `Proposing changes: ${args.filepath}`)
                    win.webContents.send(IPC_CHANNELS.AI_PROPOSE_CHANGE, { filepath: fullPath, content: args.content })
                    return `Proposed changes to ${args.filepath}. The user will review them in the diff editor.`
                  } else {
                    // Create truly new files directly
                    win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION, `Creating file: ${args.filepath}`)
                    await fs.mkdir(path.dirname(fullPath), { recursive: true })
                    await fs.writeFile(fullPath, args.content, 'utf-8')
                    win.webContents.send(IPC_CHANNELS.FS_FILE_CHANGED, fullPath)
                    return `Successfully created ${args.filepath}`
                  }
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
              name: 'read_file',
              description: 'Read the contents of a file in the workspace.',
              parse: JSON.parse,
              function: async (args: { filepath: string }) => {
                try {
                  win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION, `Reading file: ${args.filepath}`)
                  const fullPath = path.resolve(workspacePath, args.filepath)
                  const content = await fs.readFile(fullPath, 'utf-8')
                  return content
                } catch (e) {
                  return `Error reading file: ${String(e)}`
                }
              },
              parameters: {
                type: 'object',
                properties: {
                  filepath: { type: 'string', description: 'Relative path to the file (e.g. src/App.tsx)' }
                },
                required: ['filepath']
              }
            }
          })

          tools.push({
            type: 'function',
            function: {
              name: 'edit_file',
              description: 'Propose an edit to an existing file. The user will review the proposed changes in the diff editor before they are applied. IMPORTANT: You must output the ENTIRE completely modified file content, do not use snippets.',
              parse: JSON.parse,
              function: async (args: { filepath: string; content: string }) => {
                try {
                  win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION, `Proposing edit: ${args.filepath}`)
                  const fullPath = path.resolve(workspacePath, args.filepath)
                  // Send proposal to UI instead of saving directly!
                  win.webContents.send(IPC_CHANNELS.AI_PROPOSE_CHANGE, { filepath: fullPath, content: args.content })
                  return `Successfully queued edit for ${args.filepath}. The user will review it in the diff editor.`
                } catch (e) {
                  return `Error proposing edit: ${String(e)}`
                }
              },
              parameters: {
                type: 'object',
                properties: {
                  filepath: { type: 'string', description: 'Relative path to the file' },
                  content: { type: 'string', description: 'The FULL completely modified file content. DO NOT output partial snippets.' }
                },
                required: ['filepath', 'content']
              }
            }
          })

          tools.push({
            type: 'function',
            function: {
              name: 'search_codebase',
              description: 'Search the codebase for a text pattern using regex.',
              parse: JSON.parse,
              function: async (args: { query: string }) => {
                try {
                  win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION, `Searching for: ${args.query}`)
                  // Using runCommandStreaming to search file contents with grep
                  const output = await runCommandStreaming(`git grep -n "${args.query}"`, workspacePath!, win)
                  return output || 'No results found.'
                } catch (e: any) {
                  return `Error executing search: ${e.message}`
                }
              },
              parameters: {
                type: 'object',
                properties: {
                  query: { type: 'string', description: 'The regex or exact string to search for' }
                },
                required: ['query']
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
                  const output = await runCommandStreaming(args.command, workspacePath!, win)
                  // Notify renderer in case commands created/modified files
                  win.webContents.send(IPC_CHANNELS.FS_FILE_CHANGED, workspacePath)
                  return output
                } catch (e: any) {
                  return `Error executing command: ${e.message}`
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

        let fullContent = ''

        if (provider.startsWith('gemini')) {
          // Use @google/genai SDK with Chat API for automatic thought_signature handling.
          // Gemini 3.x models require thought_signatures in multi-turn function calling.
          // The Chat API manages conversation history and signatures automatically.
          const { GoogleGenAI } = require('@google/genai')
          const ai = new GoogleGenAI({ apiKey })

          // Separate system instruction and build chat history
          const chatHistory: any[] = []
          let systemInstruction = ''

          for (const msg of fullMessages) {
            if (msg.role === 'system') {
              systemInstruction += msg.content + '\n'
            } else {
              const parts: any[] = [{ text: msg.content }]
              if (msg.images && msg.images.length > 0) {
                for (const img of msg.images) {
                  // data:image/png;base64,iVBORw0KGgo...
                  const matches = img.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/)
                  if (matches && matches.length === 3) {
                    parts.push({
                      inlineData: {
                        mimeType: matches[1],
                        data: matches[2]
                      }
                    })
                  }
                }
              }
              chatHistory.push({
                role: msg.role === 'assistant' ? 'model' : 'user',
                parts
              })
            }
          }

          // Pop the last user message — it will be sent via chat.sendMessageStream
          let nextMessage: any = ''
          if (chatHistory.length > 0 && chatHistory[chatHistory.length - 1].role === 'user') {
            const lastEntry = chatHistory.pop()
            nextMessage = lastEntry.parts
          }

          // Inject system context into user message for better results with smaller models
          if (systemInstruction.trim()) {
            if (typeof nextMessage === 'string') {
              nextMessage = `[System Context & Instructions]\n${systemInstruction.trim()}\n\n[User Request]\n${nextMessage}`
            } else if (Array.isArray(nextMessage) && nextMessage.length > 0 && nextMessage[0].text) {
              nextMessage[0].text = `[System Context & Instructions]\n${systemInstruction.trim()}\n\n[User Request]\n${nextMessage[0].text}`
            }
            systemInstruction = ''
          }

          const geminiTools = tools.length > 0 ? [{
            functionDeclarations: tools.map(t => ({
              name: t.function.name,
              description: t.function.description,
              parameters: t.function.parameters
            }))
          }] : undefined

          // Create a Chat session — the SDK automatically manages conversation
          // history and thought_signatures across multi-turn function calls.
          // This fixes the "Function call is missing a thought_signature" error.
          const chat = ai.chats.create({
            model: modelId,
            config: {
              systemInstruction: systemInstruction.trim() || undefined,
              tools: geminiTools,
            },
            history: chatHistory.length > 0 ? chatHistory : undefined
          })

          const MAX_TOOL_ITERATIONS = 25
          let iterations = 0
          let isFinished = false

          while (!isFinished && iterations < MAX_TOOL_ITERATIONS) {
            if (signal.aborted) {
              isFinished = true
              break
            }
            iterations++

            const stream = await chat.sendMessageStream({ message: nextMessage })
            let functionCalls: any[] = []

            for await (const chunk of stream) {
              if (signal.aborted) {
                break
              }
              // Capture function calls from the stream
              if (chunk.functionCalls && chunk.functionCalls.length > 0) {
                functionCalls = chunk.functionCalls
              }
              // Stream text deltas to the renderer
              const delta = chunk.text || ''
              if (delta) {
                fullContent += delta
                win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM, delta)
              }
            }

            if (signal.aborted) {
              isFinished = true
              break
            }

            if (functionCalls.length > 0) {
              // Execute all function calls and collect responses
              const functionResponses: any[] = []
              for (const fc of functionCalls) {
                if (signal.aborted) {
                  break
                }
                win.webContents.send(IPC_CHANNELS.AI_CHAT_ACTION,
                  `${fc.name}(${JSON.stringify(fc.args).slice(0, 80)})`)
                const tool = tools.find(t => t.function.name === fc.name)
                let resultStr = ''
                if (tool) {
                  resultStr = await tool.function.function(fc.args)
                } else {
                  resultStr = `Error: Tool ${fc.name} not found`
                }
                functionResponses.push({
                  functionResponse: { name: fc.name, response: { result: resultStr } }
                })
              }
              if (signal.aborted) {
                isFinished = true
                break
              }
              // Send function results back through the chat session.
              // The SDK automatically preserves thought_signatures.
              nextMessage = functionResponses
            } else {
              isFinished = true
            }
          }

          if (iterations >= MAX_TOOL_ITERATIONS) {
            const warning = '\n\n⚠️ Reached maximum tool iteration limit.'
            fullContent += warning
            win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM, warning)
          }
        } else if (tools.length > 0) {
          // Map fullMessages to OpenAI format for other models
          const openAIMessages: any[] = fullMessages.map(msg => {
            if (msg.images && msg.images.length > 0) {
              const content: any[] = [{ type: 'text', text: msg.content }]
              for (const img of msg.images) {
                content.push({ type: 'image_url', image_url: { url: img } })
              }
              return { role: msg.role, content }
            }
            return { role: msg.role, content: msg.content }
          })

          // Run the agent loop with tools using OpenAI SDK for Groq/Nvidia
          const runner = client.beta.chat.completions.runTools({
            model: modelId,
            messages: openAIMessages,
            stream: true,
            max_tokens: 8192,
            tools
          }, { signal })

          runner.on('content', (delta) => {
            if (signal.aborted) return
            fullContent += delta
            win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM, delta)
          })

          runner.on('error', (err) => {
            if (signal.aborted) return
            console.error('Agent loop error:', err)
            win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM_ERROR, String(err))
          })

          await runner.done()
        } else {
            // Map fullMessages to OpenAI format for other models
            const openAIMessages: any[] = fullMessages.map(msg => {
              if (msg.images && msg.images.length > 0) {
                const content: any[] = [{ type: 'text', text: msg.content }]
                for (const img of msg.images) {
                  content.push({ type: 'image_url', image_url: { url: img } })
                }
                return { role: msg.role, content }
              }
              return { role: msg.role, content: msg.content }
            })

            // Stream without tools (OpenAI SDK)
            const stream = await client.chat.completions.create({
              model: modelId,
              messages: openAIMessages,
              stream: true,
              max_tokens: provider === 'nvidia-minimax' ? 8192 : 4096
            }, { signal })

            for await (const chunk of stream) {
              if (signal.aborted) {
                break
              }
              const delta = chunk.choices[0]?.delta?.content || ''
              if (delta) {
                fullContent += delta
                win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM, delta)
              }
            }
        }

        win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM_END, fullContent)

        return { success: true, data: fullContent, model: provider }
      } catch (error: any) {
        if (signal.aborted || error?.name === 'APIUserAbortError' || error?.name === 'AbortError' || String(error).includes('abort')) {
          const win = BrowserWindow.fromWebContents(event.sender)
          if (win) {
            win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM_END, fullContent)
          }
          return { success: true, data: fullContent, model: provider }
        }
        console.error('AI chat error:', error)
        const win = BrowserWindow.fromWebContents(event.sender)
        if (win) {
          win.webContents.send(IPC_CHANNELS.AI_CHAT_STREAM_ERROR, String(error))
        }
        return { success: false, error: String(error) }
      } finally {
        if (activeChatAbortController === abortController) {
          activeChatAbortController = null
        }
      }
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.AI_CHAT_CANCEL,
    async () => {
      if (activeChatAbortController) {
        activeChatAbortController.abort()
        activeChatAbortController = null
        return { success: true }
      }
      return { success: false, error: 'No active response to stop.' }
    }
  )
}
