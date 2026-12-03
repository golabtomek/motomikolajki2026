"use client";

import Link from "next/link";
import { occupancyTone, toneClasses } from "@/components/ui";
import { useLiveRooms } from "@/lib/useRooms";
import type { Room } from "@/lib/types";

export function RoomList({ initialRooms }: { initialRooms: Room[] }) {
  const { rooms, connected } = useLiveRooms(initialRooms);

  if (rooms.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-white/50">
        Nie ma jeszcze żadnych sal. Administrator może je dodać w panelu.
      </p>
    );
  }

  return (
    <>
      {!connected && (
        <p className="mb-3 rounded-lg bg-amber-500/15 px-3 py-2 text-sm text-amber-200">
          Łączenie… liczby mogą być chwilowo nieaktualne.
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2">
        {rooms.map((room) => {
          const tone = toneClasses[occupancyTone(room.count, room.capacity)];
          const pct = room.capacity > 0 ? Math.min(100, (room.count / room.capacity) * 100) : 0;
          return (
            <li key={room.id}>
              <Link
                href={`/room/${room.id}`}
                className="block rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition active:scale-[0.99] hover:bg-white/[0.07]"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-lg font-semibold">{room.name}</span>
                  <span className="tabular shrink-0 text-lg">
                    <span className={`font-bold ${tone.text}`}>{room.count}</span>
                    <span className="text-white/40"> / {room.capacity}</span>
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full ${tone.bar} transition-all`} style={{ width: `${pct}%` }} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
