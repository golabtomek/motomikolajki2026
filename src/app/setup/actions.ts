"use server";

import { redirect } from "next/navigation";
import { loginToEmail } from "@/lib/config";
import { getServerClient } from "@/lib/supabase/server";

export type FormState = { error?: string } | undefined;

export async function setupAdmin(_: FormState, formData: FormData): Promise<FormState> {
  const loginName = String(formData.get("login") ?? "").trim().toLowerCase();
  const displayName = String(formData.get("display_name") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const password2 = String(formData.get("password2") ?? "");

  if (password !== password2) return { error: "Hasła nie są takie same." };
  if (password.length < 8) return { error: "Hasło administratora musi mieć co najmniej 8 znaków." };

  const supabase = await getServerClient();
  const { error } = await supabase.rpc("setup_first_admin", {
    p_login: loginName,
    p_password: password,
    p_display_name: displayName,
  });
  if (error) return { error: error.message };

  const { error: signInError } = await supabase.auth.signInWithPassword({
    email: loginToEmail(loginName),
    password,
  });
  if (signInError) redirect("/login");
  redirect("/admin");
}
