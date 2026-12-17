import { createContext, memo, useContext, useMemo, useState, type ReactNode } from 'react'
import {
  AuiConfig,
  AuiProvider,
  MessagePrimitive,
  MessageProvider,
  Tools,
  fromThreadMessageLike,
  useAui,
  type MessageStatus,
  type ThreadMessageLike,
  type ToolCallMessagePartProps,
  type ToolDefinition,
} from '@assistant-ui/react'
import { answerMessageSummary } from '../answerMessage.js'
import { EMPTY_DOWNLOADS, EMPTY_PENDING_UI_IDS, type FileActions } from '../fileDownloads.js'
import { GenerativeUiAvailabilityContext } from '../generativeUiAvailability.js'
import { Markdown } from '../markdown.js'
import type { DownloadState, StoredMessage, ToolCall } from '../protocol.js'
import { buildAssistantContent } from '../threadMessageContent.js'
import { toAssistantStatus } from '../threadMessages.js'
import { CopyButton } from './CopyButton.js'
import { MessageAttachments, type AttachmentRead } from './MessageAttachments.js'
import { ServedFiles } from './ServedFiles.js'
import { StreamingIndicator } from './StreamingIndicator.js'
import { ToolProgressLine } from './ToolProgressLine.js'

export interface MessageItemProps<TDownload extends DownloadState = DownloadState> {
  message: StoredMessage
  index?: number
  sessionId?: string | null
  attachmentRead?: AttachmentRead
  pendingUiIds?: ReadonlySet<string>
  toolkit?: Record<string, ToolDefinition>
  registerTools?: boolean
  downloads?: Record<string, TDownload>
  fileActions?: FileActions
  renderDownloadNote?: (download: TDownload) => ReactNode
  onCopy: (text: string) => Promise<void>
}

const TIME_FORMAT = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
})

function formatTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return TIME_FORMAT.format(date)
}

interface ToolLineContextValue {
  content: string
  activeLine: number | null
  setActiveLine(lineIndex: number | null): void
}

const ToolLineContext = createContext<ToolLineContextValue | null>(null)

function NativeToolLine({ props }: { props: ToolCallMessagePartProps }) {
  const context = useContext(ToolLineContext)
  if (!context) return null
  const { content, activeLine, setActiveLine } = context
  const hermes = props.providerMetadata?.hermes as
    | { lineIndex?: unknown; truncated?: unknown }
    | undefined
  const lineIndex =
    typeof hermes?.lineIndex === 'number' && hermes.lineIndex >= 0 ? hermes.lineIndex : -1
  if (lineIndex < 0) return null
  const text = content.split('\n')[lineIndex] ?? ''
  if (text.trim().length === 0) return null
  const call: ToolCall = {
    id: props.toolCallId,
    name: props.toolName,
    arguments: props.args,
    truncated: hermes?.truncated === true,
    lineIndex,
  }
  return (
    <ToolProgressLine
      call={call}
      text={text}
      open={activeLine === lineIndex}
      onOpen={() => setActiveLine(lineIndex)}
      onClose={() => setActiveLine(null)}
    />
  )
}

const OrdinaryToolFallback = memo(function OrdinaryToolFallback(
  props: ToolCallMessagePartProps,
) {
  return <NativeToolLine props={props} />
})

function MarkdownPart({ text }: { text: string }) {
  return <Markdown text={text} />
}

function MessageItemImpl<TDownload extends DownloadState = DownloadState>({
  message,
  index = 0,
  sessionId = null,
  attachmentRead,
  pendingUiIds = EMPTY_PENDING_UI_IDS,
  toolkit,
  registerTools = true,
  downloads = EMPTY_DOWNLOADS as Record<string, TDownload>,
  fileActions,
  renderDownloadNote,
  onCopy,
}: MessageItemProps<TDownload>) {
  const isUser = message.role === 'user'
  const [activeLine, setActiveLine] = useState<number | null>(null)
  const displayContent = isUser
    ? (answerMessageSummary(message.content) ?? message.content)
    : message.content
  const attachments = isUser ? (message.attachments ?? []) : []
  const pendingUi =
    !isUser &&
    (message.toolCalls ?? []).some(
      (call) => call.id !== undefined && pendingUiIds.has(call.id),
    )
  const status: MessageStatus = pendingUi
    ? { type: 'requires-action', reason: 'interrupt' }
    : isUser
      ? { type: 'complete', reason: 'unknown' }
      : toAssistantStatus(message)
  const waitingForFirstContent =
    !isUser &&
    message.content.length === 0 &&
    (message.toolCalls?.length ?? 0) === 0 &&
    (message.files?.length ?? 0) === 0 &&
    message.status === 'streaming' &&
    !pendingUi
  const toolComponents = useMemo(
    () =>
      toolkit
        ? Object.fromEntries(
            Object.entries(toolkit).map(([name, tool]) => [name, tool.render]),
          )
        : undefined,
    [toolkit],
  )
  const partComponents = useMemo(
    () => ({
      Text: MarkdownPart,
      tools: {
        ...(toolComponents ? { by_name: toolComponents } : {}),
        Fallback: OrdinaryToolFallback,
      },
    }),
    [toolComponents],
  )
  const parentAui = useAui()
  const messageAuiConfig = useMemo(
    () => AuiConfig({ tools: Tools({ toolkit: toolkit ?? {} }) }),
    [toolkit],
  )
  const threadMessage = useMemo(() => {
    const content: ThreadMessageLike['content'] = isUser
      ? message.content
      : buildAssistantContent(message.content, message.toolCalls ?? [], message.id)
    return fromThreadMessageLike(
      {
        id: message.id,
        role: message.role,
        createdAt: new Date(message.createdAt),
        content,
        ...(isUser ? {} : { status }),
      },
      message.id,
      { type: 'complete', reason: 'unknown' },
    )
  }, [isUser, message, status])

  return (
    <li className={`message message--${message.role}`} data-message-id={message.id}>
      <header className="message-header">
        <span className="message-author">{isUser ? 'You' : 'Assistant'}</span>
        <time className="message-time" dateTime={message.createdAt}>
          {formatTime(message.createdAt)}
        </time>
        {!isUser && message.status === 'complete' && message.content.length > 0 ? (
          <CopyButton text={message.content} label="Copy answer" onCopy={onCopy} />
        ) : null}
      </header>

      {attachments.length > 0 ? (
        <MessageAttachments
          attachments={attachments}
          sessionId={sessionId}
          attachmentRead={attachmentRead}
        />
      ) : null}

      {waitingForFirstContent ? (
        <StreamingIndicator />
      ) : isUser ? (
        displayContent.trim().length === 0 ? null : <Markdown text={displayContent} />
      ) : (
        <div className="message-body">
          {(() => {
            const body = (
              <MessageProvider message={threadMessage} index={index}>
                <ToolLineContext.Provider
                  value={{ content: message.content, activeLine, setActiveLine }}
                >
                  <GenerativeUiAvailabilityContext.Provider value={pendingUiIds}>
                    <MessagePrimitive.Parts components={partComponents} />
                  </GenerativeUiAvailabilityContext.Provider>
                </ToolLineContext.Provider>
              </MessageProvider>
            )
            return registerTools ? (
              <AuiProvider extends={parentAui} config={messageAuiConfig}>
                {body}
              </AuiProvider>
            ) : (
              body
            )
          })()}
        </div>
      )}

      {!isUser && (message.files?.length ?? 0) > 0 ? (
        <ServedFiles
          files={message.files ?? []}
          toolCalls={message.toolCalls}
          downloads={downloads}
          actions={fileActions}
          renderDownloadNote={renderDownloadNote}
        />
      ) : null}

      {message.status === 'streaming' && !waitingForFirstContent ? (
        <StreamingIndicator />
      ) : null}

      {message.status === 'failed' ? (
        <p className="message-status message-status--error" role="alert">
          Failed: {message.error?.message ?? 'The request failed.'}
        </p>
      ) : null}

      {message.status === 'interrupted' ? (
        <p className="message-status">Response interrupted before completion.</p>
      ) : null}
    </li>
  )
}

export const MessageItem = memo(MessageItemImpl) as unknown as typeof MessageItemImpl
