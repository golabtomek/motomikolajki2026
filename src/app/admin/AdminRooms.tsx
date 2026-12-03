"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button, Card, ErrorText, Input, Label, occupancyTone, toneClasses } from "@/components/ui";
import { useLiveRooms } from "@/lib/useRooms";
import type { Room } from "@/lib/types";
import { createRoom, deleteRoom, resetRoom, updateRoom, type Result } from "./actions";
import { safe } from "./safe";

export function AdminRooms({ initialRooms }: { initialRooms: Room[] }) {
  const { rooms, refetch } = useLiveRooms(initialRooms);
  const nextOrder = rooms.length ? Math.max(...rooms.map((r) => r.sort_order)) + 10 : 10;

  return (
    <div className="space-y-3">
      {rooms.map((room) => (
        <RoomRow key={room.id} room={room} onChanged={refetch} />
      ))}
      <NewRoom nextOrder={nextOrder} onCreated={refetch} />
    </div>
  );
}

function RoomRow({ room, onChanged }: { room: Room; onChanged: () => void }) {
  const [name, setName] = useState(room.name);
  const [capacity, setCapacity] = useState(String(room.capacity));
  const [order, setOrder] = useState(String(room.sort_order));
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const [lastVersion, setLastVersion] = useState(room.version);

  // Gdy ktoś inny zmienił nazwę/limit, odśwież pola (o ile nie edytujemy ich lokalnie).
  if (room.version !== lastVersion) {
    setLastVersion(room.version);
    const dirtyNow =
      name !== String(room.name) || capacity !== String(room.capacity) || order !== String(room.sort_order);
    if (!dirtyNow) {
      setName(room.name);
      setCapacity(String(room.capacity));
      setOrder(String(room.sort_order));
    }
  }

  const dirty = name !== room.name || capacity !== String(room.capacity) || order !== String(room.sort_order);
  const tone = toneClasses[occupancyTone(room.count, room.capacity)];

  const run = (fn: () => Promise<Result>, after?: () => void) =>
    start(async () => {
      setError(undefined);
      const res = await safe(fn);
      if (!res.ok) setError(res.error);
      else {
        after?.();
        onChanged();
      }
    });

  return (
    <Card>
      <div className="mb-3 flex items-center justify-between gap-3">
        <Link href={`/room/${room.id}`} className="truncate font-semibold text-sky-300 hover:underline">
          {room.name}
        </Link>
        <span className="tabular shrink-0">
          <span className={`font-bold ${tone.text}`}>{room.count}</span>
          <span className="text-white/40"> / {room.capacity} osób</span>
        </span>
      </div>
      <div className="grid grid-cols-[1fr_6rem_5rem] gap-2">
        <div>
          <Label>Nazwa</Label>
          <Input value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} />
        </div>
        <div>
          <Label>Limit</Label>
          <Input type="number" inputMode="numeric" min={0} value={capacity}
            onChange={(e) => { setCapacity(e.target.value); setSaved(false); }} />
        </div>
        <div>
          <Label>Kolejność</Label>
          <Input type="number" inputMode="numeric" value={order}
            onChange={(e) => { setOrder(e.target.value); setSaved(false); }} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          disabled={!dirty || pending}
          onClick={() =>
            run(
              () => updateRoom(room.id, { name, capacity: Number(capacity), sort_order: Number(order) }),
              () => setSaved(true),
            )
          }
        >
          Zapisz
        </Button>
        {saved && !dirty && <span className="text-sm text-emerald-400">Zapisano</span>}
        <div className="ml-auto flex gap-2">
          <Button
            variant="secondary"
            disabled={pending}
            onClick={() => {
              if (confirm(`Wyzerować licznik sali „${room.name}”? (obecnie ${room.count})`)) {
                run(() => resetRoom(room.id));
              }
            }}
          >
            Zeruj
          </Button>
          <Button
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (confirm(`Usunąć salę „${room.name}” wraz z jej historią? Tej operacji nie można cofnąć.`)) {
                run(() => deleteRoom(room.id));
              }
            }}
          >
            Usuń
          </Button>
        </div>
      </div>
      <div className="mt-2">
        <ErrorText>{error}</ErrorText>
      </div>
    </Card>
  );
}

function NewRoom({ nextOrder, onCreated }: { nextOrder: number; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [capacity, setCapacity] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <Card className="border-dashed">
      <form
        className="grid grid-cols-[1fr_6rem] gap-2 sm:grid-cols-[1fr_6rem_auto] sm:items-end"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            setError(undefined);
            const res = await safe(() => createRoom({ name, capacity: Number(capacity), sort_order: nextOrder }));
            if (!res.ok) setError(res.error);
            else {
              setName("");
              setCapacity("");
              onCreated();
            }
          });
        }}
      >
        <div>
          <Label>Nowa sala</Label>
          <Input placeholder="np. Sala A" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <Label>Limit</Label>
          <Input type="number" inputMode="numeric" min={0} value={capacity}
            onChange={(e) => setCapacity(e.target.value)} required />
        </div>
        <Button type="submit" disabled={pending} className="col-span-2 sm:col-span-1">
          Dodaj salę
        </Button>
      </form>
      <div className="mt-2">
        <ErrorText>{error}</ErrorText>
      </div>
    </Card>
  );
}
