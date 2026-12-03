import { Header } from "@/components/Header";
import { requireProfile } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";
import { ROOM_COLUMNS, type Room } from "@/lib/types";
import { RoomList } from "./RoomList";

export default async function HomePage() {
  const profile = await requireProfile();
  const supabase = await getServerClient();
  const { data } = await supabase.from("rooms").select(ROOM_COLUMNS).order("sort_order").order("name");

  return (
    <>
      <Header profile={profile} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-5">
        <h1 className="mb-4 text-xl font-bold">Wybierz salę</h1>
        <RoomList initialRooms={(data ?? []) as Room[]} />
      </main>
    </>
  );
}
