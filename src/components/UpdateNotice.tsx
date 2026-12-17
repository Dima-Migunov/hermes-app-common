import { useEffect, useState } from 'react'
import type { UpdaterState } from '../protocol.js'
import type { UpdaterPort } from '../updatePort.js'
import { messageOf } from '../errors.js'
import { Button } from './ui/button.js'

function runningOnAndroid(): boolean {
  return typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent)
}

interface UpdateNoticeProps {
  updater: UpdaterPort
  android?: boolean
}

export function UpdateNotice({ updater, android = runningOnAndroid() }: UpdateNoticeProps) {
  const [state, setState] = useState<UpdaterState | null>(null)
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null)
  const [confirmingRestart, setConfirmingRestart] = useState(false)

  useEffect(() => {
    let active = true
    const unsubscribe = updater.onUpdaterState((next) => {
      if (active) setState(next)
    })
    void updater
      .checkForUpdate()
      .then((next) => {
        if (active) setState(next)
      })
      .catch(() => undefined)
    return () => {
      active = false
      unsubscribe()
    }
  }, [updater])

  if (!state || state.phase === 'idle') return null

  const { phase, version, progress, error } = state
  if (phase === 'available' && version === dismissedVersion) return null

  const dismiss = (): void => {
    if (version) setDismissedVersion(version)
    setConfirmingRestart(false)
  }

  const install = (): void => {
    setDismissedVersion(null)
    setConfirmingRestart(false)
    void updater
      .installUpdate()
      .then(setState)
      .catch((caught) => setState({ ...state, phase: 'failed', error: messageOf(caught) }))
  }

  const restart = (): void => {
    void updater.restartForUpdate().catch((caught) => {
      setConfirmingRestart(false)
      setState({ ...state, phase: 'failed', error: messageOf(caught) })
    })
  }

  const message =
    phase === 'available'
      ? android
        ? `Version ${version} is available. Download it from the release page.`
        : `Version ${version} is available.`
      : phase === 'downloading'
        ? `Installing version ${version}…${progress === undefined ? '' : ` ${progress}%`}`
        : phase === 'ready'
          ? `Version ${version} is installed. Restart to finish.`
          : (error ?? 'The update failed.')

  return (
    <div className="notice notice--update" role="status">
      <span>{message}</span>
      <div className="notice-actions">
        {phase === 'available' && !android ? (
          <Button type="button" className="primary-button" onClick={install}>
            Install
          </Button>
        ) : null}
        {phase === 'available' && android ? (
          <a
            className="notice-link"
            href={state.releaseUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => {
              event.preventDefault()
              void updater.openReleasePage().catch(() => undefined)
            }}
          >
            Release page
          </a>
        ) : null}
        {phase === 'failed' && !android ? (
          <Button type="button" className="secondary-button" onClick={install}>
            Try again
          </Button>
        ) : null}
        {phase === 'ready' && confirmingRestart ? (
          <>
            <span>Restart now?</span>
            <Button type="button" className="primary-button" onClick={restart}>
              Confirm restart
            </Button>
            <Button
              type="button"
              className="secondary-button"
              onClick={() => setConfirmingRestart(false)}
            >
              Cancel
            </Button>
          </>
        ) : null}
        {phase === 'ready' && !confirmingRestart ? (
          <Button type="button" className="primary-button" onClick={() => setConfirmingRestart(true)}>
            Restart
          </Button>
        ) : null}
        {phase === 'available' ? (
          <Button
            type="button"
            className="notice-dismiss"
            aria-label="Dismiss update notice"
            onClick={dismiss}
          >
            ×
          </Button>
        ) : null}
      </div>
    </div>
  )
}
