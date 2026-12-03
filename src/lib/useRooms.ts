"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/client";
import { ROOM_COLUMNS, type Room } from "@/lib/types";

function sortRooms(rooms: Room[]) {
  return [...rooms].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "pl"));
}

/** Lista wszystkich sal aktualizowana na żywo. */
export function useLiveRooms(initial: Room[]) {
  const [rooms, setRooms] = useState<Room[]>(() => sortRooms(initial));
  const [connected, setConnected] = useState(true);
  const mounted = useRef(true);

  const refetch = useCallback(async () => {
    const supabase = getBrowserClient();
    const { data, error } = await supabase.from("rooms").select(ROOM_COLUMNS);
    if (!error && data && mounted.current) setRooms(sortRooms(data as Room[]));
  }, []);

  useEffect(() => {
    mounted.current = true;
    const supabase = getBrowserClient();
    const channel = supabase
      .channel("rooms-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "rooms" }, (payload) => {
        try {
        if (payload.eventType === "DELETE") {
          const id = (payload.old as { id?: string }).id;
          setRooms((prev) => prev.filter((r) => r.id !== id));
          return;
        }
        const next = payload.new as Room;
        setRooms((prev) => {
          const existing = prev.find((r) => r.id === next.id);
          if (existing && Number(existing.version) > Number(next.version)) return prev;
          const others = prev.filter((r) => r.id !== next.id);
          return sortRooms([...others, { ...next, version: Number(next.version) }]);
        });
        } catch (e) {
          console.error("Błąd aktualizacji na żywo", e);
          refetch();
        }
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          setConnected(true);
          refetch();
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          setConnected(false);
        }
      });

    const onVisible = () => {
      if (document.visibilityState === "visible") refetch();
    };
    document.addEventListener("visibilitychange", onVisible);
    const interval = setInterval(refetch, 20_000);

    return () => {
      mounted.current = false;
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [refetch]);

  return { rooms, connected, refetch };
}
