/* ================================================================
   Agent Store — Main Process
   Persists agent configurations to disk as JSON
   ================================================================ */

import { ipcMain } from 'electron'
import * as fs from 'fs/promises'
import * as path from 'path'
import { app } from 'electron'
import { IPC_CHANNELS, Agent, AgentTemplate } from '../../shared/types'

const AGENTS_DIR = path.join(app.getPath('userData'), 'agents')

// Default agent templates
const DEFAULT_TEMPLATES: AgentTemplate[] = [
  {
    name: 'React Frontend Agent',
    description:
      'Specializes in React component development with modern patterns, hooks, and responsive UI.',
    icon: 'code',
    systemPrompt: `You are an expert React frontend developer. Follow these guidelines:
- Use React 19 with functional components and hooks
- Write TypeScript for type safety
- Use CSS Modules or styled-components for styling
- Follow component composition patterns
- Implement responsive design with mobile-first approach
- Use React Router for navigation
- Implement proper error boundaries
- Follow accessibility best practices (ARIA attributes, semantic HTML)
- Use React.memo, useMemo, and useCallback for performance optimization
- Write clean, readable, and well-documented code`,
    model: 'auto',
    tags: ['react', 'frontend', 'ui', 'typescript', 'css']
  },
  {
    name: 'Next.js Fullstack Agent',
    description:
      'Expert in Next.js App Router, SSR, API routes, and full-stack patterns.',
    icon: 'zap',
    systemPrompt: `You are an expert Next.js developer. Follow these guidelines:
- Use Next.js 15 with the App Router
- Implement Server Components by default, Client Components when needed
- Use Server Actions for data mutations
- Implement proper loading.tsx and error.tsx boundaries
- Use next/image for optimized images
- Implement proper metadata for SEO
- Use Route Handlers for API endpoints
- Follow the file-based routing conventions
- Implement middleware for auth and redirects
- Use ISR/SSR/SSG appropriately based on data needs
- Integrate with databases via Prisma or Drizzle ORM`,
    model: 'auto',
    tags: ['nextjs', 'fullstack', 'ssr', 'api', 'react']
  },
  {
    name: 'Node.js Backend Agent',
    description:
      'Builds robust REST APIs with Express/Fastify, authentication, and database integration.',
    icon: 'wrench',
    systemPrompt: `You are an expert Node.js backend developer. Follow these guidelines:
- Use Express.js or Fastify for HTTP servers
- Write TypeScript with strict mode
- Implement proper error handling middleware
- Use JWT for authentication
- Follow RESTful API design principles
- Implement input validation with Zod or Joi
- Use Prisma or Drizzle for database ORM
- Implement rate limiting and security headers
- Write structured logging
- Follow the repository pattern for data access
- Implement proper CORS configuration
- Use environment variables for configuration`,
    model: 'auto',
    tags: ['nodejs', 'backend', 'api', 'express', 'database']
  },
  {
    name: 'Database Agent',
    description:
      'Designs schemas, writes migrations, and optimizes queries for SQL and NoSQL databases.',
    icon: 'database',
    systemPrompt: `You are an expert database engineer. Follow these guidelines:
- Design normalized database schemas (3NF when appropriate)
- Write efficient SQL queries with proper indexing
- Use Prisma or Drizzle ORM for TypeScript projects
- Implement proper migrations
- Design for scalability and performance
- Use appropriate data types and constraints
- Implement proper relationships (1:1, 1:N, N:N)
- Write seed scripts for development data
- Consider query optimization and explain plans
- Implement proper backup and recovery strategies`,
    model: 'auto',
    tags: ['database', 'sql', 'prisma', 'schema', 'migrations']
  },
  {
    name: 'Testing Agent',
    description:
      'Creates comprehensive test suites with Jest, Playwright, and testing best practices.',
    icon: 'test-tube',
    systemPrompt: `You are an expert testing engineer. Follow these guidelines:
- Write unit tests with Jest or Vitest
- Write integration tests for API endpoints
- Use React Testing Library for component tests
- Write E2E tests with Playwright
- Follow the AAA pattern (Arrange, Act, Assert)
- Use test fixtures and factories for test data
- Mock external dependencies appropriately
- Aim for meaningful code coverage (not just high numbers)
- Test edge cases and error scenarios
- Write descriptive test names that explain behavior
- Use snapshot testing sparingly and intentionally`,
    model: 'auto',
    tags: ['testing', 'jest', 'playwright', 'tdd', 'quality']
  }
]

async function ensureAgentsDir(): Promise<void> {
  await fs.mkdir(AGENTS_DIR, { recursive: true })
}

async function readAllAgents(): Promise<Agent[]> {
  await ensureAgentsDir()
  try {
    const files = await fs.readdir(AGENTS_DIR)
    const agents: Agent[] = []

    for (const file of files) {
      if (!file.endsWith('.json')) continue
      try {
        const content = await fs.readFile(path.join(AGENTS_DIR, file), 'utf-8')
        agents.push(JSON.parse(content))
      } catch {
        // Skip corrupted files
      }
    }

    return agents.sort((a, b) => b.updatedAt - a.updatedAt)
  } catch {
    return []
  }
}

export function registerAgentHandlers(): void {
  // List all agents
  ipcMain.handle(IPC_CHANNELS.AGENTS_LIST, async () => {
    try {
      const agents = await readAllAgents()
      return { success: true, data: agents, templates: DEFAULT_TEMPLATES }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // Get single agent
  ipcMain.handle(IPC_CHANNELS.AGENTS_GET, async (_event, id: string) => {
    try {
      const filePath = path.join(AGENTS_DIR, `${id}.json`)
      const content = await fs.readFile(filePath, 'utf-8')
      return { success: true, data: JSON.parse(content) }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // Save (create or update) agent
  ipcMain.handle(IPC_CHANNELS.AGENTS_SAVE, async (_event, agent: Agent) => {
    try {
      await ensureAgentsDir()
      const filePath = path.join(AGENTS_DIR, `${agent.id}.json`)
      await fs.writeFile(filePath, JSON.stringify(agent, null, 2), 'utf-8')
      return { success: true, data: agent }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })

  // Delete agent
  ipcMain.handle(IPC_CHANNELS.AGENTS_DELETE, async (_event, id: string) => {
    try {
      const filePath = path.join(AGENTS_DIR, `${id}.json`)
      await fs.unlink(filePath)
      return { success: true }
    } catch (error) {
      return { success: false, error: String(error) }
    }
  })
}
