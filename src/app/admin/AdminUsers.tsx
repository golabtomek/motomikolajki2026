"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, Card, ErrorText, Input, Label } from "@/components/ui";
import type { Profile, Role } from "@/lib/types";
import { createUser, deleteUser, setUserPassword } from "./actions";
import { safe } from "./safe";

export function AdminUsers({ users, meId }: { users: Profile[]; meId: string }) {
  return (
    <div className="space-y-3">
      <Card className="divide-y divide-white/10 !p-0">
        {users.map((u) => (
          <UserRow key={u.id} user={u} isMe={u.id === meId} />
        ))}
      </Card>
      <NewUser />
    </div>
  );
}

function UserRow({ user, isMe }: { user: Profile; isMe: boolean }) {
  const router = useRouter();
  const [pwOpen, setPwOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <div className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {user.display_name || user.login}
            {isMe && <span className="ml-2 text-xs font-normal text-white/40">(Ty)</span>}
          </p>
          <p className="text-sm text-white/50">
            login: <span className="font-mono text-white/80">{user.login}</span>
            {" · "}
            {user.role === "admin" ? (
              <span className="text-sky-300">administrator</span>
            ) : (
              "osoba kontrolująca"
            )}
          </p>
        </div>
        <Button variant="secondary" onClick={() => { setPwOpen((v) => !v); setInfo(undefined); }}>
          Zmień hasło
        </Button>
        {!isMe && (
          <Button
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (confirm(`Usunąć konto „${user.login}”? Ta osoba zostanie wylogowana i nie będzie mogła klikać.`)) {
                start(async () => {
                  setError(undefined);
                  const res = await safe(() => deleteUser(user.id));
                  if (!res.ok) setError(res.error);
                  else router.refresh();
                });
              }
            }}
          >
            Usuń
          </Button>
        )}
      </div>
      {pwOpen && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              setError(undefined);
              const res = await safe(() => setUserPassword(user.id, password));
              if (!res.ok) setError(res.error);
              else {
                setPassword("");
                setPwOpen(false);
                setInfo("Hasło zmienione.");
              }
            });
          }}
        >
          <Input type="text" placeholder="Nowe hasło (min. 6 znaków)" minLength={6} value={password}
            autoComplete="off" onChange={(e) => setPassword(e.target.value)} required />
          <Button type="submit" disabled={pending}>Ustaw</Button>
        </form>
      )}
      {info && <p className="mt-2 text-sm text-emerald-400">{info}</p>}
      {error && <div className="mt-2"><ErrorText>{error}</ErrorText></div>}
    </div>
  );
}

function NewUser() {
  const router = useRouter();
  const [login, setLogin] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("controller");
  const [error, setError] = useState<string>();
  const [info, setInfo] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <Card className="border-dashed">
      <p className="mb-3 font-semibold">Nowe konto</p>
      <form
        className="grid gap-3 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setError(undefined);
            setInfo(undefined);
            const res = await safe(() => createUser({ login, display_name: displayName, password, role }));
            if (!res.ok) setError(res.error);
            else {
              router.refresh();
              setInfo(`Utworzono konto „${login.trim().toLowerCase()}”.`);
              setLogin("");
              setDisplayName("");
              setPassword("");
              setRole("controller");
            }
          });
        }}
      >
        <div>
          <Label>Login</Label>
          <Input value={login} onChange={(e) => setLogin(e.target.value)} autoCapitalize="none"
            autoCorrect="off" spellCheck={false} placeholder="np. wejscie1" pattern="[a-zA-Z0-9._\-]{2,32}"
            title="2–32 znaki: litery, cyfry, kropka, myślnik, podkreślnik" required />
        </div>
        <div>
          <Label>Imię / opis (opcjonalnie)</Label>
          <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="np. Ania" />
        </div>
        <div>
          <Label>Hasło</Label>
          <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6}
            autoComplete="off" placeholder="min. 6 znaków" required />
        </div>
        <div>
          <Label>Rola</Label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-white outline-none focus:border-sky-400"
          >
            <option value="controller">Osoba kontrolująca</option>
            <option value="admin">Administrator</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={pending} className="w-full sm:w-auto">
            Utwórz konto
          </Button>
        </div>
      </form>
      {info && <p className="mt-2 text-sm text-emerald-400">{info}</p>}
      {error && <div className="mt-2"><ErrorText>{error}</ErrorText></div>}
    </Card>
  );
}
