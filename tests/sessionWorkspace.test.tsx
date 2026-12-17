import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConnectionState, ModelCatalog } from '@/protocol'
import { SessionWorkspace } from '@/components/SessionWorkspace'
import type { SessionWorkspacePort } from '@/workspacePort'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

const port: SessionWorkspacePort = {
  createChatModel: () => ({
    run: async function* () {},
    recordToolResult: () => undefined,
  }),
  createToolkit: () => ({ toolkit: {}, dispose: () => undefined }),
  respondToPrompt: async () => false,
}

const multiModeCatalog: ModelCatalog = {
  providers: [
    {
      slug: 'openai',
      name: 'OpenAI',
      models: ['gpt-5.1'],
      modes: { 'gpt-5.1': ['instant', 'thinking'] },
      totalModels: 1,
      isCurrent: true,
    },
  ],
  currentModel: 'gpt-5.1',
  currentProvider: 'openai',
  currentMode: 'instant',
}

let root: Root | null = null
let container: HTMLDivElement | null = null

afterEach(() => {
  act(() => root?.unmount())
  container?.remove()
  root = null
  container = null
})

interface WorkspaceOverrides {
  modelCatalog?: ModelCatalog
  modelSwitching?: boolean
  onSelectModelMode?: (
    sessionId: string,
    model: string,
    provider: string,
    mode: string,
  ) => void
  connection?: ConnectionState
}

async function mountWorkspace(overrides: WorkspaceOverrides = {}): Promise<void> {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  const connection: ConnectionState = overrides.connection ?? 'connected'
  await act(async () => {
    root?.render(
      <SessionWorkspace
        sessionId="session-a"
        active
        connection={connection}
        history={[]}
        port={port}
        onWorkingChange={() => undefined}
        onCopy={async () => undefined}
        modelCatalog={overrides.modelCatalog ?? multiModeCatalog}
        modelSwitching={overrides.modelSwitching}
        onSelectModelMode={overrides.onSelectModelMode}
        onOpenModelPicker={() => undefined}
      />,
    )
  })
}

describe('SessionWorkspace composer reasoning selector', () => {
  it('passes the active session modes from its catalog and reports the selection', async () => {
    const onSelectModelMode = vi.fn()
    await mountWorkspace({ onSelectModelMode })

    const trigger = container?.querySelector<HTMLButtonElement>(
      '.composer-reasoning-button',
    )
    expect(trigger).not.toBeNull()
    expect(trigger?.textContent).toBe('instant')

    await act(async () => {
      trigger?.click()
    })
    const items = Array.from(
      container?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [],
    )
    expect(items.map((item) => item.textContent)).toEqual(['instant', 'thinking'])

    await act(async () => {
      items[1]?.click()
    })

    expect(onSelectModelMode).toHaveBeenCalledWith(
      'session-a',
      'gpt-5.1',
      'openai',
      'thinking',
    )
  })

  it('hides the selector and keeps the static mode label for a single-mode catalog', async () => {
    const singleMode: ModelCatalog = {
      ...multiModeCatalog,
      providers: [
        {
          ...multiModeCatalog.providers[0]!,
          modes: { 'gpt-5.1': ['thinking'] },
        },
      ],
      currentMode: 'thinking',
    }
    await mountWorkspace({
      modelCatalog: singleMode,
      onSelectModelMode: vi.fn(),
    })

    expect(container?.querySelector('.composer-reasoning-button')).toBeNull()
    expect(container?.querySelector('.composer-model-mode')?.textContent).toBe(
      'thinking',
    )
  })

  it('passes the switching state to disable the selector', async () => {
    await mountWorkspace({
      modelSwitching: true,
      onSelectModelMode: vi.fn(),
    })

    expect(
      container?.querySelector<HTMLButtonElement>('.composer-reasoning-button')
        ?.disabled,
    ).toBe(true)
  })
})
