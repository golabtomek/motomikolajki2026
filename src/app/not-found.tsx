import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-xl">Nie znaleziono strony ani sali.</p>
      <Link href="/" className="rounded-xl bg-white/10 px-5 py-3 font-semibold">
        Wróć do listy sal
      </Link>
    </main>
  );
}
