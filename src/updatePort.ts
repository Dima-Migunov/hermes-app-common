import type { UpdaterState } from './protocol.js'

/** The updater bridge slice a consuming app supplies to the update notice. */
export interface UpdaterPort {
  onUpdaterState(subscribe: (state: UpdaterState) => void): () => void
  checkForUpdate(): Promise<UpdaterState>
  installUpdate(): Promise<UpdaterState>
  restartForUpdate(): Promise<void>
  openReleasePage(): Promise<void>
}
