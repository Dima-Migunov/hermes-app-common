import { vi, type Mock } from 'vitest'
import {
  createInitialChatState,
  type ChatState,
} from '@/chatReducer'
import type { ChatControllerPort } from '@/chatControllerPort'
import type { DownloadState } from '@/protocol'

export interface TestIdentity {
  address: string
  publicKey: string
}

export interface TestConfig {
  ticket: string | null
}

export interface TestDownload extends DownloadState {
  path?: 'direct' | 'relay'
}

export type TestState = ChatState<TestIdentity, TestConfig, TestDownload>
export type TestPort = ChatControllerPort<TestIdentity, TestConfig, TestDownload>

type MockedPort = {
  [K in keyof TestPort]: TestPort[K] extends (...args: infer A) => infer R
    ? Mock<(...args: A) => R>
    : never
}

export function createTestState(): TestState {
  return createInitialChatState<TestIdentity, TestConfig, TestDownload>()
}

export function createStubPort(): MockedPort {
  return {
    getIdentity: vi.fn(),
    getConfig: vi.fn(),
    saveConfig: vi.fn(),
    getConnectionStatus: vi.fn(),
    connect: vi.fn(),
    listSessions: vi.fn(),
    createSession: vi.fn(),
    activateSession: vi.fn(),
    renameSession: vi.fn(),
    deleteSession: vi.fn(),
    getActiveSession: vi.fn(),
    listDownloads: vi.fn(),
    startDownload: vi.fn(),
    pauseDownload: vi.fn(),
    resumeDownload: vi.fn(),
    cancelDownload: vi.fn(),
    deleteDownload: vi.fn(),
    openDownload: vi.fn(),
    saveDownloadAs: vi.fn(),
    modelsCatalog: vi.fn(),
    selectModel: vi.fn(),
    copyText: vi.fn(),
    getNotices: vi.fn(),
    onConnectionStatus: vi.fn(),
    onHistoryChanged: vi.fn(),
    onNotice: vi.fn(),
    onPromptEvent: vi.fn(),
    onDownloadState: vi.fn(),
  } as unknown as MockedPort
}
