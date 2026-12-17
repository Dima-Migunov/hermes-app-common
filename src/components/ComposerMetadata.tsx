import { memo, useEffect, useId, useRef, useState } from 'react'
import type { ResponseMetadata } from '../protocol.js'

export interface ComposerModelControl {
  model: string
  provider: string
  mode?: string
  /** The current model's reasoning modes in catalog order. */
  modes?: string[]
  /** A mode switch for this session is in flight. */
  switching?: boolean
  disabled: boolean
  onOpen: () => void
  onSelectMode?: (mode: string) => void
}

interface ComposerMetadataProps {
  metadata?: ResponseMetadata
  modelControl?: ComposerModelControl
}

const COMPACT_NUMBER = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})
const PERCENT_FORMAT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const USD_FORMAT = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const THROUGHPUT_FORMAT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

export const ComposerMetadata = memo(function ComposerMetadata({
  metadata,
  modelControl,
}: ComposerMetadataProps) {
  const parts = metadata ? detailsParts(metadata) : []
  const fallbackModel = metadata?.model
  const hasModel = modelControl !== undefined || fallbackModel !== undefined
  const mode = modelControl?.mode?.trim() ?? ''
  const reasoningModes = modelControl?.modes ?? []
  const showReasoningSelector =
    modelControl?.onSelectMode !== undefined && reasoningModes.length > 1
  const reasoningDisabled = Boolean(modelControl?.disabled || modelControl?.switching)
  const reasoningLabel = mode || 'Reasoning'
  const [reasoningOpen, setReasoningOpen] = useState(false)
  const [reasoningActiveIndex, setReasoningActiveIndex] = useState(0)
  const reasoningTriggerRef = useRef<HTMLButtonElement>(null)
  const reasoningOptionRefs = useRef<Array<HTMLSpanElement | null>>([])
  const reasoningMenuId = useId()

  useEffect(() => {
    if (!showReasoningSelector || reasoningDisabled) setReasoningOpen(false)
  }, [reasoningDisabled, showReasoningSelector])

  useEffect(() => {
    if (!reasoningOpen) return
    reasoningOptionRefs.current[reasoningActiveIndex]?.focus()
  }, [reasoningActiveIndex, reasoningOpen])

  if (!hasModel && parts.length === 0) return null

  const chooseReasoningMode = (option: string): void => {
    modelControl?.onSelectMode?.(option)
    setReasoningOpen(false)
    reasoningTriggerRef.current?.focus()
  }

  const closeReasoningMenu = (): void => {
    setReasoningOpen(false)
    reasoningTriggerRef.current?.focus()
  }

  const openReasoningMenu = (): void => {
    if (reasoningDisabled || !showReasoningSelector) return
    const currentIndex = reasoningModes.indexOf(mode)
    setReasoningActiveIndex(currentIndex >= 0 ? currentIndex : 0)
    setReasoningOpen(true)
  }

  const controlMode = showReasoningSelector ? '' : mode

  return (
    <span className="composer-metadata">
      {modelControl ? (
        <button
          type="button"
          className="composer-model-button"
          onClick={modelControl.onOpen}
          disabled={modelControl.disabled}
          aria-label={
            modelControl.provider
              ? `Select model, current ${modelControl.model || 'none'}${controlMode ? ` (${controlMode})` : ''} from ${modelControl.provider}`
              : 'Select model'
          }
          title={
            modelControl.provider
              ? `${modelControl.model || 'Select model'}${controlMode ? ` · ${controlMode}` : ''} · ${modelControl.provider}`
              : 'Select model'
          }
        >
          <span className="composer-model-name">
            {modelControl.model || 'Select model'}
          </span>
          {controlMode ? (
            <>
              {' '}
              <span className="composer-model-mode">{controlMode}</span>
            </>
          ) : null}
          {' '}
          {modelControl.provider ? (
            <span className="composer-model-provider">{modelControl.provider}</span>
          ) : null}
        </button>
      ) : fallbackModel !== undefined ? (
        <span className="composer-metadata-model">{fallbackModel}</span>
      ) : null}
      {showReasoningSelector ? (
        <>
          {' '}
          <span className="composer-reasoning">
            <button
              ref={reasoningTriggerRef}
              type="button"
              className="composer-reasoning-button"
              disabled={reasoningDisabled}
              aria-haspopup="menu"
              aria-expanded={reasoningOpen}
              aria-controls={reasoningOpen ? reasoningMenuId : undefined}
              aria-label={`Select reasoning mode, current ${reasoningLabel}`}
              title={`Reasoning mode · ${reasoningLabel}`}
              onClick={() => {
                if (reasoningOpen) {
                  setReasoningOpen(false)
                } else {
                  openReasoningMenu()
                }
              }}
            >
              {reasoningLabel}
            </button>
            {reasoningOpen ? (
              <span
                id={reasoningMenuId}
                className="composer-reasoning-menu"
                role="menu"
                aria-label="Reasoning modes"
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.preventDefault()
                    event.stopPropagation()
                    closeReasoningMenu()
                    return
                  }
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault()
                    const step = event.key === 'ArrowDown' ? 1 : -1
                    setReasoningActiveIndex(
                      (index) =>
                        (index + step + reasoningModes.length) % reasoningModes.length,
                    )
                    return
                  }
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    const option = reasoningModes[reasoningActiveIndex]
                    if (option !== undefined) chooseReasoningMode(option)
                  }
                }}
              >
                {reasoningModes.map((option, index) => (
                  <span
                    key={option}
                    ref={(element) => {
                      reasoningOptionRefs.current[index] = element
                    }}
                    role="menuitemradio"
                    aria-checked={option === mode}
                    tabIndex={-1}
                    className={
                      index === reasoningActiveIndex
                        ? 'composer-reasoning-option composer-reasoning-option--active'
                        : 'composer-reasoning-option'
                    }
                    onClick={() => chooseReasoningMode(option)}
                    onMouseEnter={() => setReasoningActiveIndex(index)}
                  >
                    {option}
                  </span>
                ))}
              </span>
            ) : null}
          </span>
        </>
      ) : null}
      {parts.map((part, index) => (
        <span key={part} className="composer-metadata-item">
          {index === 0 && !hasModel ? part : ` · ${part}`}
        </span>
      ))}
    </span>
  )
})

export function statusText(metadata: ResponseMetadata): string | undefined {
  const parts: string[] = []
  if (metadata.model) parts.push(metadata.model)

  const details = detailsText(metadata)
  if (details) parts.push(details)

  return parts.length > 0 ? parts.join(' · ') : undefined
}

/** The non-model metadata shown after the model selector, one value per item. */
export function detailsParts(metadata: ResponseMetadata): string[] {
  const parts: string[] = []

  if (metadata.model) {
    const throughput = throughputText(metadata)
    if (throughput) parts.push(throughput)
  }

  const context = contextText(metadata)
  if (context) parts.push(context)

  const cost = metadata.session_usage?.estimated_cost_usd
  if (cost !== undefined) parts.push(USD_FORMAT.format(cost))

  return parts
}

export function detailsText(metadata: ResponseMetadata): string | undefined {
  const parts = detailsParts(metadata)
  return parts.length > 0 ? parts.join(' · ') : undefined
}

function throughputText(metadata: ResponseMetadata): string | undefined {
  const outputTokens = metadata.usage?.output_tokens
  if (outputTokens === undefined || !Number.isFinite(outputTokens) || outputTokens < 0) {
    return undefined
  }
  if (!Number.isFinite(metadata.latency_ms) || metadata.latency_ms <= 0) return undefined

  return `${THROUGHPUT_FORMAT.format(outputTokens / (metadata.latency_ms / 1000))} tok/s`
}

function contextText(metadata: ResponseMetadata): string | undefined {
  const usage = metadata.session_usage
  if (!usage) return undefined

  const tokens = usage.context_tokens
  const length = usage.context_length
  const percent = usage.context_percent

  if (tokens !== undefined && length !== undefined) {
    return `${COMPACT_NUMBER.format(tokens)} / ${COMPACT_NUMBER.format(length)}${percentText(percent)}`
  }
  if (tokens !== undefined) {
    return `${COMPACT_NUMBER.format(tokens)}${percentText(percent)}`
  }
  if (percent !== undefined) return formatPercent(percent)

  return undefined
}

function percentText(percent: number | undefined): string {
  return percent !== undefined ? ` (${formatPercent(percent)})` : ''
}

function formatPercent(value: number): string {
  return `${PERCENT_FORMAT.format(value)}%`
}
