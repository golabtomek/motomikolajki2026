"use client";

import { useActionState } from "react";
import { Button, ErrorText, Input, Label } from "@/components/ui";
import { setupAdmin } from "./actions";

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAdmin, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="login">Login administratora</Label>
        <Input id="login" name="login" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          pattern="[a-zA-Z0-9._\-]{2,32}" title="2–32 znaki: litery, cyfry, kropka, myślnik, podkreślnik" required />
      </div>
      <div>
        <Label htmlFor="display_name">Imię / nazwa (opcjonalnie)</Label>
        <Input id="display_name" name="display_name" />
      </div>
      <div>
        <Label htmlFor="password">Hasło (min. 8 znaków)</Label>
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <div>
        <Label htmlFor="password2">Powtórz hasło</Label>
        <Input id="password2" name="password2" type="password" autoComplete="new-password" minLength={8} required />
      </div>
      <ErrorText>{state?.error}</ErrorText>
      <Button type="submit" className="w-full py-3 text-lg" disabled={pending}>
        {pending ? "Tworzenie…" : "Utwórz konto administratora"}
      </Button>
    </form>
  );
}
