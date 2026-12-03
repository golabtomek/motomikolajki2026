import { Header } from "@/components/Header";
import { requireAdmin } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";
import { ROOM_COLUMNS, type Profile, type Room } from "@/lib/types";
import { AdminRooms } from "./AdminRooms";
import { AdminUsers } from "./AdminUsers";
import { EventLog, type LogRow } from "./EventLog";

export default async function AdminPage() {
  const me = await requireAdmin();
  const supabase = await getServerClient();

  const [rooms, users, events] = await Promise.all([
    supabase.from("rooms").select(ROOM_COLUMNS).order("sort_order").order("name"),
    supabase.from("profiles").select("id,login,display_name,role,created_at").order("role").order("login"),
    supabase
      .from("room_events")
      .select("id,room_id,user_id,kind,count_after,created_at")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const roomList = (rooms.data ?? []) as Room[];
  const userList = (users.data ?? []) as Profile[];
  const roomNames = Object.fromEntries(roomList.map((r) => [r.id, r.name]));
  const userNames = Object.fromEntries(userList.map((u) => [u.id, u.display_name || u.login]));
  const log: LogRow[] = (events.data ?? []).map((e) => ({
    id: e.id as number,
    room: roomNames[e.room_id as string] ?? "(usunięta sala)",
    user: e.user_id ? userNames[e.user_id as string] ?? "(usunięte konto)" : "—",
    kind: e.kind as LogRow["kind"],
    count_after: e.count_after as number | null,
    created_at: e.created_at as string,
  }));

  return (
    <>
      <Header profile={me} title="← Licznik sal" />
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-8 px-4 py-5">
        <section>
          <h2 className="mb-3 text-xl font-bold">Sale</h2>
          <AdminRooms initialRooms={roomList} />
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Konta</h2>
          <AdminUsers users={userList} meId={me.id} />
        </section>
        <section>
          <h2 className="mb-3 text-xl font-bold">Ostatnie zdarzenia</h2>
          <EventLog rows={log} />
        </section>
      </main>
    </>
  );
}
