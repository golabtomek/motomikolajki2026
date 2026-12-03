import type { Result } from "./actions";

/** Wywołuje akcję serwera; błąd sieci/serwera zamienia na komunikat zamiast wywracać stronę. */
export async function safe(fn: () => Promise<Result>): Promise<Result> {
  try {
    return await fn();
  } catch (e) {
    console.error("Akcja administratora nie powiodła się", e);
    return {
      ok: false,
      error: "Nie udało się połączyć z serwerem. Odśwież stronę i sprawdź, czy zmiana się zapisała.",
    };
  }
}
