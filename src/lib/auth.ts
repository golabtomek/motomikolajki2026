import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { getServerClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Zalogowany użytkownik z profilem albo null. */
export const getCurrentProfile = cache(async (): Promise<Profile | null> => {
  const supabase = await getServerClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return null;
  const { data } = await supabase
    .from("profiles")
    .select("id,login,display_name,role,created_at")
    .eq("id", userId)
    .maybeSingle();
  return (data as Profile | null) ?? null;
});

export async function requireProfile(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  return profile;
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role !== "admin") redirect("/");
  return profile;
}

export function displayName(p: Pick<Profile, "display_name" | "login">) {
  return p.display_name || p.login;
}
