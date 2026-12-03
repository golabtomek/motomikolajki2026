// Adres projektu i klucz publiczny Supabase są jawne (trafiają do przeglądarki),
// więc mogą mieć wartości domyślne. Można je nadpisać zmiennymi środowiskowymi.
export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://lqvugomxzaqacjdkijzj.supabase.co";

export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_0iYvE3ffwwZkQooEKH06Jw_Jer1JkvK";

export const APP_NAME = "Moto Mikołajki 2026 · Licznik sal";

// Konta logują się loginem; Supabase Auth wymaga e-maila, więc login
// zamieniamy na techniczny adres (musi zgadzać się z private.login_email w SQL).
export function loginToEmail(login: string) {
  return `${login.trim().toLowerCase()}@motomikolajki.local`;
}
