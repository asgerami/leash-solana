import { Dashboard } from "@/components/dashboard";
import { Header } from "@/components/header";
import { Logo } from "@/components/ui";

export default function Home() {
  return (
    <>
      <Header />
      <main className="flex-1">
        <Dashboard />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 py-8 text-[12px] text-ink-3 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-2">
            <Logo className="h-5 w-5" />
            <span>Leash is open source (MIT), built for the Dev3Pack Hackathon 2026.</span>
          </div>
          <span>
            Every rule is enforced by the Solana program, not by this website.
          </span>
        </div>
      </footer>
    </>
  );
}
