import { useEffect, useState } from 'react'
import { SparklesIcon } from 'lucide-react'
import { useMediaQuery } from '../useMediaQuery.js'

const PHRASES = [
  'Consulting the idea hat…',
  'Brewing a reply…',
  'Gathering thoughts…',
  'Tuning the witty gears…',
  'Polishing the answer…',
  'Checking the crystal ball…',
  'Warming up the neurons…',
  'Stirring the idea soup…',
  'Asking the tiny wizards…',
  'Sprinkling some sparkle…',
] as const

const PHRASE_INTERVAL_MS = 3000

export function StreamingIndicator() {
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [index, setIndex] = useState(0)

  useEffect(() => {
    if (reducedMotion) return
    const interval = setInterval(() => {
      setIndex((current) => (current + 1) % PHRASES.length)
    }, PHRASE_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [reducedMotion])

  return (
    <span className="streaming-indicator">
      <SparklesIcon className="streaming-indicator-star" aria-hidden="true" />
      <span className="streaming-indicator-text" aria-hidden="true">
        {PHRASES[index]}
      </span>
      <span className="visually-hidden" role="status">
        Assistant is responding…
      </span>
    </span>
  )
}
