/// <reference types="vite/client" />
declare const __APP_VERSION__: string

interface ImportMetaEnv {
  /** Optional Dexie Cloud database address built into the app. */
  readonly VITE_SYNC_URL?: string
  /** Test builds only. */
  readonly VITE_EXPOSE_DB?: string
}
