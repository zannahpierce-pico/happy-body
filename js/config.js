// Accounts and sync backend (Supabase). Leave empty to run without accounts.
// The key is public. Supabase enforces personal data and library membership
// rules in setup.sql and library.sql. Never put a secret or service_role key here.
export const SYNC_CONFIG = {
  url: 'https://dokuxddmlzxgypktbydx.supabase.co',
  anonKey: 'sb_publishable_HvKOgZk-B6paIfgyHiahZQ_t8neEwUy', // publishable key (Project Settings → API Keys)
};
