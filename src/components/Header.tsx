import Link from "next/link";
import { logout } from "@/app/actions";
import { displayName } from "@/lib/auth";
import type { Profile } from "@/lib/types";

export function Header({ profile, title }: { profile: Profile; title?: string }) {
  return (
    <header className="sticky top-0 z-10 border-b border-white/10 bg-[#0b0d12]/90 backdrop-blur">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
        <Link href="/" className="font-bold">
          {title ?? "Licznik sal"}
        </Link>
        <div className="ml-auto flex items-center gap-1 text-sm">
          <span className="hidden text-white/50 sm:inline">{displayName(profile)}</span>
          {profile.role === "admin" && (
            <Link href="/admin" className="rounded-lg px-3 py-2 text-sky-300 hover:bg-white/5">
              Admin
            </Link>
          )}
          <form action={logout}>
            <button className="rounded-lg px-3 py-2 text-white/60 hover:bg-white/5 hover:text-white">
              Wyloguj
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
