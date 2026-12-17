import type { Job } from "@/lib/catalog.server";

const SCRIPT = `(function(){
  var cards = document.querySelectorAll("[data-job]");
  cards.forEach(function(card){
    var id = card.getAttribute("data-job");
    var status = card.querySelector("[data-status]");
    function step(){
      fetch("/jalan/" + id, { headers: { accept: "application/json" } })
        .then(function(res){ return res.json(); })
        .then(function(data){
          if (data.workId) { location.href = "/buat?dari=" + data.workId; return; }
          if (data.href) { location.href = data.href; return; }
          if (data.error) { location.href = "/"; return; }
          if (status && data.label) status.textContent = data.label;
          setTimeout(step, 2000);
        })
        .catch(function(){ setTimeout(step, 3000); });
    }
    step();
  });
})();`;

export function Queue({ jobs }: { jobs: Job[] }) {
  if (!jobs.length) return null;
  return (
    <section className="mt-5 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium tracking-[0.22em] text-muted">ANTRIAN</p>
        <a href="/" className="inline-flex h-10 items-center rounded-full bg-fg px-3 text-sm font-medium text-bg">
          Menu galeri
        </a>
      </div>
      {jobs.map((job) => {
        const thumb = job.refSrc || job.startSrc || "";
        const label = job.error || (job.kind === "video" ? "Video sedang dibuat" : "Foto sedang dibuat");
        return (
          <article key={job.id} data-job={job.error ? undefined : job.id} className="overflow-hidden rounded-3xl bg-surface">
            <div className="flex gap-3 p-3">
              {thumb ? (
                <img src={thumb} alt="" className="size-16 rounded-2xl object-cover" />
              ) : (
                <div className="grid size-16 place-items-center rounded-2xl bg-bg text-xs text-muted">Baru</div>
              )}
              <div className="min-w-0 flex-1">
                <p data-status className="text-base font-medium">
                  {label}
                </p>
                <p className="mt-1 text-sm text-muted">Galeri tetap bisa dibuka selagi ini berjalan.</p>
                {job.error ? null : (
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-bg">
                    <div className="kilau-bar h-full w-1/3 rounded-full bg-fg" />
                  </div>
                )}
              </div>
            </div>
            {job.error ? null : <iframe title="Antrian" src={`/jalan/${job.id}`} className="h-12 w-full border-0" />}
          </article>
        );
      })}
      <style>{`@keyframes kilau-slide{0%{transform:translateX(-120%)}100%{transform:translateX(340%)}}.kilau-bar{animation:kilau-slide 1.1s ease-in-out infinite}`}</style>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </section>
  );
}
