import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { AppearancePanel } from './AppearancePanel.js'
import { Button } from './ui/button.js'

interface SettingsPageProps {
  onBack: () => void
  headingRef?: RefObject<HTMLHeadingElement | null>
  children: ReactNode
}

export function SettingsPage({ onBack, headingRef, children }: SettingsPageProps) {
  const localHeadingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    (headingRef ?? localHeadingRef).current?.focus()
  }, [headingRef])

  return (
    <section className="settings-page" aria-labelledby="settings-page-heading">
      <div className="settings-page-content">
        <div className="settings-page-header">
          <Button type="button" className="secondary-button" onClick={onBack}>
            Back
          </Button>
          <h2 id="settings-page-heading" ref={headingRef ?? localHeadingRef} tabIndex={-1}>
            Settings
          </h2>
        </div>

        {children}

        <AppearancePanel />
      </div>
    </section>
  )
}
