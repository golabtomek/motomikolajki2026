"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";
import type { Role } from "@/lib/types";

export type Result = { ok: true } | { ok: false; error: string };

function parseCapacity(v: unknown) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 && n <= 100000 ? n : null;
}

function done(error?: { message: string } | null): Result {
  if (error) return { ok: false, error: error.message };
  revalidatePath("/admin");
  revalidatePath("/");
  return { ok: true };
}

// ───────── Sale ─────────

export async function createRoom(input: { name: string; capacity: number; sort_order: number }): Promise<Result> {
  await requireAdmin();
  const name = input.name.trim();
  const capacity = parseCapacity(input.capacity);
  if (!name) return { ok: false, error: "Podaj nazwę sali." };
  if (capacity === null) return { ok: false, error: "Limit musi być liczbą całkowitą ≥ 0." };
  const supabase = await getServerClient();
  const { error } = await supabase
    .from("rooms")
    .insert({ name, capacity, sort_order: Math.trunc(Number(input.sort_order) || 0) });
  return done(error);
}

export async function updateRoom(
  id: string,
  input: { name: string; capacity: number; sort_order: number },
): Promise<Result> {
  await requireAdmin();
  const name = input.name.trim();
  const capacity = parseCapacity(input.capacity);
  if (!name) return { ok: false, error: "Podaj nazwę sali." };
  if (capacity === null) return { ok: false, error: "Limit musi być liczbą całkowitą ≥ 0." };
  const supabase = await getServerClient();
  const { error } = await supabase
    .from("rooms")
    .update({ name, capacity, sort_order: Math.trunc(Number(input.sort_order) || 0) })
    .eq("id", id);
  return done(error);
}

export async function deleteRoom(id: string): Promise<Result> {
  await requireAdmin();
  const supabase = await getServerClient();
  const { error } = await supabase.from("rooms").delete().eq("id", id);
  return done(error);
}

export async function resetRoom(id: string): Promise<Result> {
  await requireAdmin();
  const supabase = await getServerClient();
  const { error } = await supabase.rpc("reset_room", { p_room: id });
  return done(error);
}

// ───────── Konta ─────────

export async function createUser(input: {
  login: string;
  display_name: string;
  password: string;
  role: Role;
}): Promise<Result> {
  await requireAdmin();
  const supabase = await getServerClient();
  const { error } = await supabase.rpc("admin_create_user", {
    p_login: input.login,
    p_password: input.password,
    p_display_name: input.display_name,
    p_role: input.role === "admin" ? "admin" : "controller",
  });
  return done(error);
}

export async function setUserPassword(id: string, password: string): Promise<Result> {
  await requireAdmin();
  const supabase = await getServerClient();
  const { error } = await supabase.rpc("admin_set_password", { p_user: id, p_password: password });
  return done(error);
}

export async function deleteUser(id: string): Promise<Result> {
  await requireAdmin();
  const supabase = await getServerClient();
  const { error } = await supabase.rpc("admin_delete_user", { p_user: id });
  return done(error);
}
