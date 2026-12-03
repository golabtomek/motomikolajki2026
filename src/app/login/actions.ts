"use server";

import { redirect } from "next/navigation";
import { loginToEmail } from "@/lib/config";
import { getServerClient } from "@/lib/supabase/server";

export type FormState = { error?: string } | undefined;

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const loginName = String(formData.get("login") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!loginName || !password) return { error: "Podaj login i hasło." };

  const supabase = await getServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: loginToEmail(loginName),
    password,
  });
  if (error) {
    return { error: "Nieprawidłowy login lub hasło." };
  }
  redirect("/");
}
