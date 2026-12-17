import type { ConnectionState, ConnectionStatus } from './protocol.js'

const CONNECTION_LABELS: Record<ConnectionState, string> = {
  disconnected: 'Disconnected',
  connecting: 'Connecting…',
  connected: 'Connected',
  error: 'Error',
}

export function connectionLabel(state: ConnectionState): string {
  return CONNECTION_LABELS[state]
}

export function connectionStatusLabel(status: ConnectionStatus): string {
  const label = connectionLabel(status.state)
  const { rttMs } = status
  if (
    status.state === 'connected' &&
    rttMs !== undefined &&
    Number.isInteger(rttMs) &&
    rttMs > 0
  ) {
    return `${label} ${rttMs}ms`
  }
  return label
}
