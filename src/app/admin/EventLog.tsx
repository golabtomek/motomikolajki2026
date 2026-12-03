"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button, Card } from "@/components/ui";

export type LogRow = {
  id: number;
  room: string;
  user: string;
  kind: "in" | "out" | "reset";
  count_after: number | null;
  created_at: string;
};

const kindLabel = { in: "+1", out: "−1", reset: "reset" } as const;
const kindClass = { in: "text-emerald-400", out: "text-amber-300", reset: "text-red-400" } as const;

export function EventLog({ rows }: { rows: LogRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  return (
    <Card className="!p-0">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
        <span className="text-sm text-white/50">Ostatnie 100 kliknięć</span>
        <Button variant="ghost" disabled={pending} onClick={() => start(() => router.refresh())}>
          {pending ? "Odświeżanie…" : "Odśwież"}
        </Button>
      </div>
      {rows.length === 0 ? (
        <p className="p-4 text-sm text-white/50">Brak zdarzeń.</p>
      ) : (
        <div className="max-h-96 overflow-y-auto">
          <table className="w-full text-sm">
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-white/5 last:border-0">
                  <td className="tabular px-4 py-1.5 text-white/50">
                    {new Date(r.created_at).toLocaleTimeString("pl-PL", { timeZone: "Europe/Warsaw" })}
                  </td>
                  <td className="px-2 py-1.5">{r.room}</td>
                  <td className={`tabular px-2 py-1.5 font-semibold ${kindClass[r.kind]}`}>{kindLabel[r.kind]}</td>
                  <td className="tabular px-2 py-1.5 text-white/60">→ {r.count_after ?? "?"}</td>
                  <td className="truncate px-4 py-1.5 text-right text-white/50">{r.user}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
