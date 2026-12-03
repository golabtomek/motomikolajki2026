import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { getCurrentProfile } from "@/lib/auth";
import { getServerClient } from "@/lib/supabase/server";
import { LoginForm } from "./LoginForm";

export default async function LoginPage() {
  if (await getCurrentProfile()) redirect("/");

  const supabase = await getServerClient();
  const { data: setupNeeded } = await supabase.rpc("setup_needed");
  if (setupNeeded === true) redirect("/setup");

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-10">
      <h1 className="mb-1 text-center text-2xl font-bold">Licznik sal</h1>
      <p className="mb-6 text-center text-sm text-white/50">Moto Mikołajki 2026</p>
      <Card>
        <LoginForm />
      </Card>
    </main>
  );
}
