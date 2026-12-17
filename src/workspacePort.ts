import type { ChatModelRunOptions, ChatModelRunResult, ToolDefinition } from '@assistant-ui/react'
import type { PromptEvent, SlashCommand } from './protocol.js'
import type { AttachmentRead } from './components/MessageAttachments.js'

export interface ChatModelHooks {
  onToolWait?(event: Extract<PromptEvent, { type: 'tool_wait' }>): void
  onToolResult?(event: Extract<PromptEvent, { type: 'tool_result' }>): void
  onRunEnd?(requestId: string | null): void
}

/** The chat runtime model an app builds from its transport bridge. */
export interface ChatModelLike {
  run(options: ChatModelRunOptions): AsyncGenerator<ChatModelRunResult, void>
  recordToolResult(toolCallId: string, result: unknown): void
}

export interface GenerativeToolkitDeps {
  respond(
    toolCallId: string,
    responseType: 'answer' | 'spec_validation',
    payload: Record<string, unknown>,
  ): Promise<boolean>
  recordResult(toolCallId: string, result: unknown): void
  /** Surfaces a retryable send failure next to the prompt form. */
  onRespondError?(toolCallId: string, message: string): void
}

export interface GenerativeToolkit {
  toolkit: Record<string, ToolDefinition>
  dispose(): void
}

export interface RespondToPromptRequest {
  requestId: string
  toolCallId: string
  responseType: 'answer' | 'spec_validation'
  payload: Record<string, unknown>
}

/**
 * The transport slice a consuming app supplies to the shared session
 * workspace: its chat-model factory, generative-toolkit factory, prompt-UI
 * responder, and the bridge callbacks the composer and transcript consume.
 */
export interface SessionWorkspacePort {
  createChatModel(sessionId: string, hooks: ChatModelHooks): ChatModelLike
  createToolkit(deps: GenerativeToolkitDeps): GenerativeToolkit
  respondToPrompt(request: RespondToPromptRequest): Promise<boolean>
  attachmentRead?: AttachmentRead
  attachmentSupported?: () => Promise<boolean>
  serverCommands?: () => Promise<SlashCommand[]>
  readClipboardImage?: () => Promise<{ mime: string; data: string } | null>
  promptHistory?: () => Promise<string[]>
}
