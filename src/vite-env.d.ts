/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Адреса проєкту Supabase для синхронізації (необовʼязково, можна ввести в Налаштуваннях). */
  readonly VITE_SUPABASE_URL?: string;
  /** Публічний ключ anon key проєкту Supabase. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
