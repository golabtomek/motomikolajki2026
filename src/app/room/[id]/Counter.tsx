"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { occupancyTone, toneClasses } from "@/components/ui";
import { getBrowserClient } from "@/lib/supabase/client";
import { ROOM_COLUMNS, type Room } from "@/lib/types";

type Op = { id: string; kind: "click"; delta: 1 | -1 } | { id: string; kind: "reset" };
type ServerState = { count: number; version: number };
type SyncStatus = "ok" | "syncing" | "offline" | "error";

const HOLD_MS = 3000;

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16),
      );
}

function storageKey(roomId: string) {
  return `pending-ops:${roomId}`;
}

function loadPending(roomId: string): Op[] {
  try {
    const raw = localStorage.getItem(storageKey(roomId));
    return raw ? (JSON.parse(raw) as Op[]) : [];
  } catch {
    return [];
  }
}

function savePending(roomId: string, ops: Op[]) {
  try {
    if (ops.length) localStorage.setItem(storageKey(roomId), JSON.stringify(ops));
    else localStorage.removeItem(storageKey(roomId));
  } catch {
    /* brak dostępu do pamięci – kolejka zostaje w pamięci strony */
  }
}

function vibrate(ms: number | number[]) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* ignoruj */
  }
}

export function Counter({ initialRoom }: { initialRoom: Room }) {
  const roomId = initialRoom.id;
  const [meta, setMeta] = useState({ name: initialRoom.name, capacity: initialRoom.capacity });
  const [server, setServer] = useState<ServerState>({
    count: initialRoom.count,
    version: initialRoom.version,
  });
  const [pending, setPending] = useState<Op[]>([]);
  const [status, setStatus] = useState<SyncStatus>("ok");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const serverRef = useRef(server);
  const pendingRef = useRef<Op[]>([]);
  const inFlight = useRef(false);
  const stashed = useRef<ServerState | null>(null);
  const processing = useRef(false);
  const wake = useRef<{ release: () => Promise<void> } | null>(null);

  const applyServer = useCallback((next: ServerState) => {
    if (next.version < serverRef.current.version) return;
    serverRef.current = next;
    setServer(next);
  }, []);

  /** Stan z zewnątrz (realtime/odświeżenie). W trakcie wysyłki odkładamy go na później. */
  const applyRemote = useCallback(
    (next: ServerState) => {
      if (inFlight.current) {
        if (!stashed.current || next.version > stashed.current.version) stashed.current = next;
        return;
      }
      applyServer(next);
    },
    [applyServer],
  );

  const setQueue = useCallback(
    (ops: Op[]) => {
      pendingRef.current = ops;
      setPending(ops);
      savePending(roomId, ops);
    },
    [roomId],
  );

  const refetch = useCallback(async () => {
    const supabase = getBrowserClient();
    const { data, error } = await supabase.from("rooms").select(ROOM_COLUMNS).eq("id", roomId).maybeSingle();
    if (error) return;
    if (!data) {
      setDeleted(true);
      return;
    }
    const room = data as Room;
    setMeta({ name: room.name, capacity: room.capacity });
    applyRemote({ count: room.count, version: room.version });
  }, [roomId, applyRemote]);

  /** Wysyła kolejkę po kolei; przy braku sieci ponawia z opóźnieniem. */
  const processQueue = useCallback(async () => {
    if (processing.current) return;
    processing.current = true;
    const supabase = getBrowserClient();
    let backoff = 500;

    try {
      while (pendingRef.current.length > 0) {
        const op = pendingRef.current[0];
        setStatus("syncing");
        inFlight.current = true;

        const { data, error } =
          op.kind === "click"
            ? await supabase.rpc("click", { p_room: roomId, p_delta: op.delta, p_client_id: op.id })
            : await supabase.rpc("reset_room", { p_room: roomId });

        if (error) {
          inFlight.current = false;
          const code = (error as { code?: string }).code;
          if (code === "42501" || code === "PGRST301" || code === "PGRST303") {
            setStatus("error");
            setErrorMsg("Sesja wygasła lub konto zostało usunięte. Zaloguj się ponownie.");
            return;
          }
          if (code === "P0002" || code === "23503") {
            setQueue([]);
            setDeleted(true);
            return;
          }
          // Problem z siecią lub serwerem – spróbuj ponownie.
          setStatus("offline");
          await new Promise((r) => setTimeout(r, backoff));
          backoff = Math.min(backoff * 2, 5000);
          continue;
        }

        backoff = 500;
        const row = (Array.isArray(data) ? data[0] : data) as { count: number; version: number } | undefined;
        setQueue(pendingRef.current.filter((o) => o.id !== op.id));
        inFlight.current = false;
        if (row) applyServer({ count: row.count, version: Number(row.version) });
        if (stashed.current) {
          applyServer(stashed.current);
          stashed.current = null;
        }
      }
      setStatus("ok");
      setErrorMsg(null);
    } finally {
      inFlight.current = false;
      processing.current = false;
    }
  }, [roomId, applyServer, setQueue]);

  // Start: wczytaj niewysłane kliknięcia (np. po odświeżeniu strony), realtime, wake lock.
  useEffect(() => {
    const restore = setTimeout(() => {
      const saved = loadPending(roomId);
      if (saved.length) {
        pendingRef.current = saved;
        setPending(saved);
        processQueue();
      }
    }, 0);

    const supabase = getBrowserClient();
    const channel = supabase
      .channel(`room-${roomId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rooms", filter: `id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === "DELETE") {
            setDeleted(true);
            return;
          }
          const r = payload.new as Room;
          setMeta({ name: r.name, capacity: r.capacity });
          applyRemote({ count: r.count, version: Number(r.version) });
        },
      )
      .subscribe((s) => {
        if (s === "SUBSCRIBED") refetch();
      });

    const requestWake = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> };
        };
        if (nav.wakeLock && document.visibilityState === "visible") {
          wake.current = await nav.wakeLock.request("screen");
        }
      } catch {
        /* niedostępne – trudno */
      }
    };
    requestWake();

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        refetch();
        requestWake();
        processQueue();
      }
    };
    const onOnline = () => processQueue();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    const interval = setInterval(refetch, 15_000);

    return () => {
      clearTimeout(restore);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      clearInterval(interval);
      supabase.removeChannel(channel);
      wake.current?.release().catch(() => {});
    };
  }, [roomId, refetch, applyRemote, processQueue]);

  const pendingDelta = useMemo(
    () => pending.reduce((sum, op) => sum + (op.kind === "click" ? op.delta : 0), 0),
    [pending],
  );
  const hasPendingReset = pending.some((op) => op.kind === "reset");
  const displayed = hasPendingReset
    ? Math.max(0, pending.slice(pending.findLastIndex((o) => o.kind === "reset") + 1)
        .reduce((s, o) => s + (o.kind === "click" ? o.delta : 0), 0))
    : Math.max(0, server.count + pendingDelta);

  const click = (delta: 1 | -1) => {
    if (deleted) return;
    if (delta === -1 && displayed <= 0) {
      vibrate([30, 40, 30]);
      return;
    }
    vibrate(15);
    setQueue([...pendingRef.current, { id: newId(), kind: "click", delta }]);
    processQueue();
  };

  const doReset = () => {
    setConfirmReset(false);
    vibrate([40, 60, 40]);
    // Niewysłane kliknięcia sprzed resetu nie mają już znaczenia.
    const first = processing.current && pendingRef.current.length ? [pendingRef.current[0]] : [];
    setQueue([...first, { id: newId(), kind: "reset" }]);
    processQueue();
  };

  const capacity = meta.capacity;
  const toneKey = occupancyTone(displayed, capacity);
  const tone = toneClasses[toneKey];
  const pct = capacity > 0 ? Math.min(100, (displayed / capacity) * 100) : 0;
  const free = capacity - displayed;

  let statusLine: string;
  if (toneKey === "over") statusLine = `PRZEKROCZONY LIMIT o ${-free}`;
  else if (toneKey === "full") statusLine = "LIMIT OSIĄGNIĘTY";
  else statusLine = `Wolnych miejsc: ${free}`;

  return (
    <div className={`flex min-h-dvh flex-col bg-gradient-to-b ${tone.bg} to-[#0b0d12] to-60% select-none`}>
      <header className="flex items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2">
        <Link href="/" className="rounded-lg px-3 py-2 text-white/70 hover:bg-white/5 hover:text-white">
          ← Sale
        </Link>
        <h1 className="line-clamp-2 min-w-0 flex-1 text-center text-base font-bold leading-tight">{meta.name}</h1>
        <SyncBadge status={status} pending={pending.length} />
      </header>

      {deleted ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="text-xl">Ta sala została usunięta przez administratora.</p>
          <Link href="/" className="rounded-xl bg-white/10 px-5 py-3 font-semibold">
            Wróć do listy sal
          </Link>
        </div>
      ) : (
        <>
          <section className="flex flex-1 flex-col items-center justify-center px-4 py-2 text-center">
            <div className="tabular flex items-baseline justify-center gap-3 leading-none">
              <span className={`text-[clamp(6rem,32vw,14rem)] font-black ${tone.text}`}>{displayed}</span>
              <span className="text-[clamp(1.75rem,9vw,4rem)] font-semibold text-white/50">/ {capacity}</span>
            </div>
            <div className="mt-5 h-3 w-full max-w-md overflow-hidden rounded-full bg-white/10">
              <div className={`h-full ${tone.bar} transition-all duration-200`} style={{ width: `${pct}%` }} />
            </div>
            <p
              className={`mt-3 text-xl font-bold ${toneKey === "ok" ? "text-white/70" : tone.text} ${
                toneKey === "over" ? "animate-pulse" : ""
              }`}
            >
              {statusLine}
            </p>
            {errorMsg && (
              <p className="mt-3 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-200">
                {errorMsg}{" "}
                <Link href="/login" className="underline">
                  Zaloguj
                </Link>
              </p>
            )}
          </section>

          <section className="grid grid-cols-2 gap-3 px-3 pb-3">
            <button
              type="button"
              onClick={() => click(-1)}
              aria-label="Wyjście (minus jeden)"
              className="flex h-[32dvh] min-h-36 items-center justify-center rounded-3xl bg-white/10 text-[7rem] font-light leading-none text-white active:scale-[0.97] active:bg-white/20 transition"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => click(1)}
              aria-label="Wejście (plus jeden)"
              className="flex h-[32dvh] min-h-36 items-center justify-center rounded-3xl bg-sky-500 text-[7rem] font-light leading-none text-white active:scale-[0.97] active:bg-sky-400 transition"
            >
              +
            </button>
          </section>

          <div className="flex justify-center px-3 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
            <HoldToReset onDone={() => setConfirmReset(true)} />
          </div>
        </>
      )}

      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-5">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#151922] p-5 text-center">
            <p className="text-lg font-bold">Wyzerować licznik?</p>
            <p className="mt-2 text-white/60">
              Sala <strong className="text-white">{meta.name}</strong> — liczba osób zostanie ustawiona na 0 na
              wszystkich urządzeniach.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-3">
              <button
                type="button"
                className="rounded-xl bg-white/10 py-3 font-semibold"
                onClick={() => setConfirmReset(false)}
              >
                Anuluj
              </button>
              <button type="button" className="rounded-xl bg-red-600 py-3 font-semibold" onClick={doReset}>
                Wyzeruj
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function SyncBadge({ status, pending }: { status: SyncStatus; pending: number }) {
  const map: Record<SyncStatus, { dot: string; label: string }> = {
    ok: { dot: "bg-emerald-400", label: "Na żywo" },
    syncing: { dot: "bg-sky-400 animate-pulse", label: "Zapis…" },
    offline: { dot: "bg-amber-400 animate-pulse", label: `Brak sieci (${pending})` },
    error: { dot: "bg-red-500", label: "Błąd" },
  };
  const s = map[status];
  return (
    <span className="flex w-28 items-center justify-end gap-1.5 text-xs text-white/60">
      <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}

function HoldToReset({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const timer = useRef<number | null>(null);
  const start = useRef(0);

  const stop = () => {
    if (timer.current !== null) cancelAnimationFrame(timer.current);
    timer.current = null;
    setProgress(0);
  };

  const tick = (now: number) => {
    if (start.current < 0) start.current = now;
    const p = Math.min(1, (now - start.current) / HOLD_MS);
    setProgress(p);
    if (p >= 1) {
      stop();
      onDone();
      return;
    }
    timer.current = requestAnimationFrame(tick);
  };

  const begin = (e: React.PointerEvent) => {
    e.preventDefault();
    start.current = -1;
    timer.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => {
    if (timer.current !== null) cancelAnimationFrame(timer.current);
  }, []);

  return (
    <button
      type="button"
      onPointerDown={begin}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      className="relative overflow-hidden rounded-full border border-white/10 px-4 py-2 text-xs text-white/40"
    >
      <span
        className="absolute inset-y-0 left-0 bg-red-600/50"
        style={{ width: `${progress * 100}%` }}
        aria-hidden
      />
      <span className="relative">
        {progress > 0 ? "Trzymaj dalej…" : "Przytrzymaj 3 s, aby wyzerować"}
      </span>
    </button>
  );
}
