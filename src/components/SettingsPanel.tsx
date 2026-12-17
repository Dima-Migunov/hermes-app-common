import { useEffect, useState, type ReactNode } from 'react'
import type { ConnectionStatus } from '../protocol.js'
import { StatusIndicator } from './StatusIndicator.js'

interface SettingsPanelProps {
  status: ConnectionStatus
  ticketConfigured: boolean
  children: ReactNode
}

export function SettingsPanel({ status, ticketConfigured, children }: SettingsPanelProps) {
  const [expanded, setExpanded] = useState(!ticketConfigured)

  // A save that stores a ticket collapses the block; clearing it expands again.
  // Unrelated status updates never reset a manual toggle.
  useEffect(() => {
    setExpanded(!ticketConfigured)
  }, [ticketConfigured])

  return (
    <section className="panel" aria-labelledby="settings-heading">
      <div className="panel-header">
        <h2 id="settings-heading">
          <button
            type="button"
            className="panel-toggle"
            aria-expanded={expanded}
            aria-controls="connection-panel-content"
            onClick={() => setExpanded((current) => !current)}
          >
            Connection
            <svg
              className="panel-chevron"
              viewBox="0 0 24 24"
              width="16"
              height="16"
              aria-hidden="true"
              focusable="false"
            >
              <path
                d="m6 9 6 6 6-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </h2>
        <StatusIndicator status={status} />
      </div>
      <div id="connection-panel-content" hidden={!expanded}>
        {children}
      </div>
    </section>
  )
}
