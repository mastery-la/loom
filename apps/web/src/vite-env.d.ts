/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_LOOM_API_URL?: string;
  readonly VITE_LOOM_STUDIO_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
