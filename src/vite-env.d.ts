/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_AI_API_AUTH_TOKEN?: string;
  readonly DISABLE_HMR?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
