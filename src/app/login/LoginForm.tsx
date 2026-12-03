"use client";

import { useActionState } from "react";
import { Button, ErrorText, Input, Label } from "@/components/ui";
import { login } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4">
      <div>
        <Label htmlFor="login">Login</Label>
        <Input
          id="login"
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
      </div>
      <div>
        <Label htmlFor="password">Hasło</Label>
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <ErrorText>{state?.error}</ErrorText>
      <Button type="submit" className="w-full py-3 text-lg" disabled={pending}>
        {pending ? "Logowanie…" : "Zaloguj"}
      </Button>
    </form>
  );
}
