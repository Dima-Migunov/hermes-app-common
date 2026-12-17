import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import type { ConnectionStatus } from '@/protocol'
import { SettingsPage } from '@/components/SettingsPage'
import { SettingsPanel } from '@/components/SettingsPanel'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let root: Root | null = null
let container: HTMLDivElement | null = null

afterEach(async () => {
  await act(async () => root?.unmount())
  container?.remove()
  root = null
  container = null
})

function panel(
  status: ConnectionStatus = { state: 'disconnected' },
  ticketConfigured = false,
): ReactElement {
  return (
    <SettingsPanel status={status} ticketConfigured={ticketConfigured}>
      <input aria-label="server ticket" defaultValue="ticket-abc" />
    </SettingsPanel>
  )
}

async function render(element: ReactElement): Promise<HTMLDivElement> {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => {
    root?.render(element)
  })
  return container
}

function byText(parent: ParentNode, text: string): HTMLElement {
  const found = [...parent.querySelectorAll<HTMLElement>('h2, span, button')].find(
    (node) => node.textContent === text,
  )
  expect(found, `element with text ${text}`).toBeTruthy()
  return found as HTMLElement
}

describe('SettingsPanel', () => {
  it('shows the status indicator in the Connection header', async () => {
    const page = await render(
      panel({ state: 'error', message: 'Handshake failed' }, false),
    )

    const header = page.querySelector('.panel-header')
    expect(header).toBeTruthy()
    expect(header?.querySelector('.status-dot--error')).toBeTruthy()
    expect(byText(page, 'Error')).toBeTruthy()
    expect(page.querySelector('.status-message')?.textContent).toBe('Handshake failed')
    expect(byText(page, 'Connection')).toBeTruthy()
  })

  it('starts expanded when no ticket is configured', async () => {
    const page = await render(panel({ state: 'disconnected' }, false))

    const toggle = page.querySelector<HTMLButtonElement>('.panel-toggle')
    expect(toggle?.getAttribute('aria-expanded')).toBe('true')
    expect(page.querySelector('#connection-panel-content')?.hasAttribute('hidden')).toBe(false)
    expect(page.querySelector('input[aria-label="server ticket"]')).toBeTruthy()
  })

  it('starts collapsed with a saved ticket while the status stays visible', async () => {
    const page = await render(panel({ state: 'connected', rttMs: 42 }, true))

    const content = page.querySelector('#connection-panel-content')
    expect(content?.hasAttribute('hidden')).toBe(true)
    expect(page.querySelector('input[aria-label="server ticket"]')).toBeTruthy()
    expect(byText(page, 'Connected 42ms')).toBeTruthy()
  })

  it('toggles expansion from the header and keeps the content mounted', async () => {
    const page = await render(panel({ state: 'disconnected' }, true))

    const toggle = page.querySelector<HTMLButtonElement>('.panel-toggle')
    expect(toggle?.getAttribute('aria-expanded')).toBe('false')

    await act(async () => {
      toggle?.click()
    })

    expect(toggle?.getAttribute('aria-expanded')).toBe('true')
    expect(page.querySelector('#connection-panel-content')?.hasAttribute('hidden')).toBe(false)

    await act(async () => {
      toggle?.click()
    })

    expect(toggle?.getAttribute('aria-expanded')).toBe('false')
    expect(page.querySelector('#connection-panel-content')?.hasAttribute('hidden')).toBe(true)
    expect(page.querySelector<HTMLInputElement>('input[aria-label="server ticket"]')?.value).toBe(
      'ticket-abc',
    )
  })

  it('returns to the ticket-derived default when the emptiness changes', async () => {
    const page = await render(panel({ state: 'disconnected' }, false))
    const toggle = page.querySelector<HTMLButtonElement>('.panel-toggle')
    await act(async () => {
      toggle?.click()
    })
    expect(toggle?.getAttribute('aria-expanded')).toBe('false')

    await act(async () => {
      root?.render(panel({ state: 'disconnected' }, true))
    })

    expect(toggle?.getAttribute('aria-expanded')).toBe('false')
    await act(async () => {
      root?.render(panel({ state: 'disconnected' }, false))
    })
    expect(toggle?.getAttribute('aria-expanded')).toBe('true')
  })
})

describe('SettingsPage', () => {
  it('renders back, heading, the panel content, and the appearance panel', async () => {
    const page = await render(
      <SettingsPage onBack={() => undefined}>
        <SettingsPanel status={{ state: 'disconnected' }} ticketConfigured={false}>
          <input aria-label="server ticket" />
        </SettingsPanel>
      </SettingsPage>,
    )

    expect(page.querySelector('#settings-page-heading')?.textContent).toBe('Settings')
    expect([...page.querySelectorAll('button')].some((b) => b.textContent === 'Back')).toBe(true)
    expect(page.querySelector('input[aria-label="server ticket"]')).toBeTruthy()
    expect(page.textContent).toContain('Appearance')
  })
})
