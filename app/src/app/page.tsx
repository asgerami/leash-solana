import { Dashboard } from "@/components/dashboard";
import { Header } from "@/components/header";

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <Dashboard />
      </main>
      <footer className="border-t border-white/10 px-4 py-4 text-center text-xs text-zinc-500">
        Leash · open source (MIT) · every rule is enforced by the Solana
        program, not this website
      </footer>
    </>
  );
}
