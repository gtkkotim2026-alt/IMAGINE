import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";

export const Route = createFileRoute("/pasang")({ component: InstallPage });

type InstallPrompt = Event & { prompt: () => Promise<void> };

function InstallPage() {
  const [promptEvent, setPromptEvent] = useState<InstallPrompt | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) setInstalled(true);
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPrompt);
    };
    const onInstalled = () => setInstalled(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  return (
    <main className="mx-auto min-h-screen max-w-lg px-4 pt-4 pb-12">
      <a href="/" className="inline-flex h-11 items-center text-sm text-muted">
        Galeri
      </a>
      <p className="mt-4 text-xs font-medium tracking-[0.22em] text-muted">ANDROID</p>
      <h1 className="mt-2 text-3xl font-semibold text-balance">Pasang Kilau di layar utama</h1>
      {installed ? (
        <p className="mt-4 text-sm text-pretty text-muted">Kilau sudah terbuka seperti aplikasi. Ikonnya ada di layar utama.</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-pretty text-muted">
            Jendela pratinjau di dalam Grok tidak bisa dipasang. Terbitkan aplikasinya, lalu buka tautan hasil terbit di Chrome.
          </p>
          {promptEvent ? (
            <button
              type="button"
              onClick={() => void promptEvent.prompt()}
              className="mt-5 h-12 w-full rounded-full bg-fg text-sm font-medium text-bg"
            >
              Pasang sekarang
            </button>
          ) : null}
          <ol className="mt-6 flex flex-col gap-3 text-sm">
            <li className="rounded-2xl bg-surface px-4 py-3">1. Terbitkan Kilau dari tombol Publish.</li>
            <li className="rounded-2xl bg-surface px-4 py-3">2. Salin tautannya, buka Chrome, lalu tempel di bilah alamat.</li>
            <li className="rounded-2xl bg-surface px-4 py-3">3. Ketuk menu ⋮ di pojok kanan atas Chrome.</li>
            <li className="rounded-2xl bg-surface px-4 py-3">4. Pilih Pasang aplikasi, atau Tambahkan ke Layar utama.</li>
            <li className="rounded-2xl bg-surface px-4 py-3">5. Ketuk ikon Kilau di layar HP. Galeri dan tombol buat tetap ada.</li>
          </ol>
        </>
      )}
    </main>
  );
}
