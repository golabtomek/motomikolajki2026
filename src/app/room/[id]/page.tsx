import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";
import { ROOM_COLUMNS, type Room } from "@/lib/types";
import { Counter } from "./Counter";

export default async function RoomPage({ params }: PageProps<"/room/[id]">) {
  await requireProfile();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const supabase = await getServerClient();
  const { data } = await supabase.from("rooms").select(ROOM_COLUMNS).eq("id", id).maybeSingle();
  if (!data) notFound();

  return <Counter key={id} initialRoom={data as Room} />;
}
