import type {
  AppNotice,
  ConnectionStatus,
  DownloadState,
  ModelCatalog,
  PromptEvent,
  SessionDeletionResult,
  SessionSnapshot,
  SessionSummary,
} from './protocol.js'

/** The structural subset of a client bridge that the chat controller uses. */
export interface ChatControllerPort<
  TIdentity,
  TConfig,
  TDownload extends DownloadState = DownloadState,
> {
  getIdentity(): Promise<TIdentity>
  getConfig(): Promise<TConfig>
  saveConfig(config: TConfig): Promise<TConfig>
  getConnectionStatus(): Promise<ConnectionStatus>
  connect(): Promise<ConnectionStatus>
  listSessions(): Promise<SessionSummary[]>
  createSession(): Promise<SessionSummary>
  activateSession(id: string): Promise<SessionSnapshot>
  renameSession(id: string, title: string): Promise<SessionSummary>
  deleteSession(id: string): Promise<SessionDeletionResult>
  getActiveSession(): Promise<SessionSnapshot>
  listDownloads(): Promise<TDownload[]>
  startDownload(fileId: string): Promise<TDownload>
  pauseDownload(fileId: string): Promise<TDownload>
  resumeDownload(fileId: string): Promise<TDownload>
  cancelDownload(fileId: string): Promise<TDownload>
  deleteDownload(fileId: string): Promise<TDownload>
  openDownload(fileId: string): Promise<void>
  saveDownloadAs(fileId: string): Promise<boolean>
  modelsCatalog(sessionId: string): Promise<ModelCatalog>
  selectModel(sessionId: string, model: string, provider: string, mode?: string): Promise<string>
  copyText(text: string): Promise<void>
  getNotices(): Promise<AppNotice[]>
  onConnectionStatus(handler: (status: ConnectionStatus) => void): () => void
  onHistoryChanged(handler: () => void): () => void
  onNotice(handler: (notice: AppNotice) => void): () => void
  onPromptEvent(handler: (event: PromptEvent) => void): () => void
  onDownloadState(handler: (state: TDownload) => void): () => void
}
