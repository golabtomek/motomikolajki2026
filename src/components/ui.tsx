import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-white/10 bg-white/[0.04] p-4 sm:p-5 ${className}`}>
      {children}
    </div>
  );
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={`w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2.5 text-white placeholder:text-white/30 outline-none focus:border-sky-400 ${className}`}
    />
  );
}

type Variant = "primary" | "secondary" | "danger" | "ghost";
const variants: Record<Variant, string> = {
  primary: "bg-sky-500 text-white hover:bg-sky-400",
  secondary: "bg-white/10 text-white hover:bg-white/15",
  danger: "bg-red-600/90 text-white hover:bg-red-500",
  ghost: "bg-transparent text-white/70 hover:text-white hover:bg-white/5",
};

export function Button(
  props: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant },
) {
  const { className = "", variant = "primary", ...rest } = props;
  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-semibold transition disabled:opacity-50 disabled:pointer-events-none ${variants[variant]} ${className}`}
    />
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-white/70">
      {children}
    </label>
  );
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <p className="rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-300">{children}</p>;
}

export function occupancyTone(count: number, capacity: number) {
  if (capacity <= 0) return "ok" as const;
  const ratio = count / capacity;
  if (ratio > 1) return "over" as const;
  if (ratio >= 1) return "full" as const;
  if (ratio >= 0.9) return "warn" as const;
  return "ok" as const;
}

export const toneClasses = {
  ok: { bar: "bg-emerald-500", text: "text-emerald-400", bg: "from-emerald-950/60" },
  warn: { bar: "bg-amber-400", text: "text-amber-300", bg: "from-amber-950/70" },
  full: { bar: "bg-red-500", text: "text-red-400", bg: "from-red-950/80" },
  over: { bar: "bg-red-500", text: "text-red-400", bg: "from-red-900/90" },
};
