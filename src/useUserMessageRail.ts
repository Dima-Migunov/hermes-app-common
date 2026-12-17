import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { StoredMessage } from './protocol.js'
import type { RailMarker } from './components/UserMessageRail.js'
import { answerMessageSummary } from './answerMessage.js'
import { previewText } from './chatReducer.js'
import {
  MESSAGE_TOP_INSET_PX,
  markerTopsForDestinations,
  messageScrollDestination,
} from './transcriptGeometry.js'

const RAIL_GAP_PX = 4
const MAX_SCROLLBAR_WIDTH_PX = 24
// Overlay scrollbars report zero width, so reserve a fixed clearance to keep the
// marker buttons out of the scrollbar hit area.
const MIN_RAIL_RIGHT_PX = 16

interface MeasuredRail {
  sessionId: string | null
  markers: RailMarker[]
  railRight: number
  railHeight: number
}

interface UserMessageRailState {
  markers: RailMarker[]
  railRight: number
  railHeight: number
}

interface AnchorCache {
  userMessages: readonly StoredMessage[]
  content: HTMLElement | null
  anchors: Map<string, HTMLElement>
}

function emptyRail(sessionId: string | null): MeasuredRail {
  return { sessionId, markers: [], railRight: 0, railHeight: 0 }
}

/**
 * Measures the transcript scroller and derives one rail marker per user
 * message. Markers are recomputed on a single animation frame after messages
 * change and whenever the scroller or content resizes.
 */
export function useUserMessageRail(
  messages: StoredMessage[],
  sessionId: string | null,
  containerRef: RefObject<HTMLDivElement | null>,
  contentRef: RefObject<HTMLDivElement | null>,
): UserMessageRailState {
  const [state, setState] = useState<MeasuredRail>(() => emptyRail(null))
  const frameRef = useRef<number | null>(null)
  const userMessagesRef = useRef<readonly StoredMessage[]>([])
  // Assistant deltas rebuild the transcript array but leave user messages identical by
  // reference, so keep the previous list while it is unchanged: the rail only depends on
  // the user messages, not on the streamed answer. The stable reference also keys the
  // anchor cache, so a streamed delta never re-scans the DOM.
  const userMessages = useMemo(() => {
    const next = messages.filter((message) => message.role === 'user')
    const previous = userMessagesRef.current
    const unchanged =
      previous.length === next.length && previous.every((message, index) => message === next[index])
    if (unchanged) return previous
    userMessagesRef.current = next
    return next
  }, [messages])
  const hasUserMessages = userMessages.length > 0
  // Measured-only-on-change key: the user message identities. A streaming
  // assistant message grows without changing the set of rail anchors, even
  // when the pipeline rebuilds the message objects.
  const layoutKey = userMessages.map((message) => message.id).join('\u0000')
  const anchorsRef = useRef<AnchorCache>({ userMessages: [], content: null, anchors: new Map() })

  const measure = useCallback((): void => {
    const container = containerRef.current
    const content = contentRef.current
    if (!container || !content) {
      setState(emptyRail(sessionId))
      return
    }

    const viewportHeight = container.clientHeight
    const maxScroll = Math.max(0, container.scrollHeight - viewportHeight)
    if (userMessages.length === 0 || maxScroll <= 0 || viewportHeight <= 0) {
      setState(emptyRail(sessionId))
      return
    }

    let cache = anchorsRef.current
    if (cache.userMessages !== userMessages || cache.content !== content) {
      const anchors = new Map<string, HTMLElement>()
      content.querySelectorAll<HTMLElement>('[data-message-id]').forEach((element) => {
        const id = element.dataset.messageId
        if (id) anchors.set(id, element)
      })
      cache = { userMessages, content, anchors }
      anchorsRef.current = cache
    }
    const anchors = cache.anchors
    // `offsetTop` is the same geometry as a per-message rect read minus the
    // content's own offset, without forcing a layout per message.
    const contentTop = content.offsetTop
    const markers: RailMarker[] = []
    const destinations: number[] = []
    userMessages.forEach((message, index) => {
      const anchor = anchors.get(message.id)
      if (!anchor) return
      const offset = Math.max(0, anchor.offsetTop - contentTop)
      const displayContent = answerMessageSummary(message.content) ?? message.content
      destinations.push(messageScrollDestination(offset, MESSAGE_TOP_INSET_PX, maxScroll))
      markers.push({
        id: message.id,
        ordinal: index + 1,
        preview: previewText(displayContent),
        text: displayContent.trim(),
        top: 0,
      })
    })

    if (markers.length === 0) {
      setState(emptyRail(sessionId))
      return
    }

    const tops = markerTopsForDestinations(destinations, maxScroll, viewportHeight)
    const scrollbarWidth = Math.max(
      0,
      Math.min(MAX_SCROLLBAR_WIDTH_PX, container.offsetWidth - container.clientWidth),
    )
    setState({
      sessionId,
      markers: markers.map((marker, index) => ({ ...marker, top: tops[index] ?? 0 })),
      railRight: Math.max(scrollbarWidth + RAIL_GAP_PX, MIN_RAIL_RIGHT_PX),
      railHeight: viewportHeight,
    })
  }, [containerRef, contentRef, userMessages, sessionId])

  const scheduleMeasure = useCallback((): void => {
    if (frameRef.current !== null) return
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null
      measure()
    })
  }, [measure])

  const scheduleRef = useRef(scheduleMeasure)
  useEffect(() => {
    scheduleRef.current = scheduleMeasure
  }, [scheduleMeasure])

  useEffect(() => {
    if (!hasUserMessages) return
    scheduleRef.current()
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }
  }, [hasUserMessages, layoutKey])

  useEffect(() => {
    if (!hasUserMessages) return
    const container = containerRef.current
    const content = contentRef.current
    if (!container || !content) return
    if (typeof ResizeObserver !== 'function') {
      const onResize = (): void => scheduleRef.current()
      window.addEventListener('resize', onResize)
      return () => window.removeEventListener('resize', onResize)
    }
    const observer = new ResizeObserver(() => scheduleRef.current())
    observer.observe(container)
    observer.observe(content)
    return () => observer.disconnect()
  }, [containerRef, contentRef, hasUserMessages])

  const current = state.sessionId === sessionId ? state : null
  return {
    markers: current?.markers ?? [],
    railRight: current?.railRight ?? 0,
    railHeight: current?.railHeight ?? 0,
  }
}
