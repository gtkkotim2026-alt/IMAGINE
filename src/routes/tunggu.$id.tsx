import { createFileRoute, redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Queue } from "@/components/queue";
import type { Job } from "@/lib/catalog.server";

const loadJob = createServerFn({ method: "GET" })
  .validator((input: { id?: string }) => ({ id: String(input?.id ?? "") }))
  .handler(async ({ data }) => {
    const { readJob } = await import("@/lib/catalog.server");
    return readJob(data.id);
  });

export const Route = createFileRoute("/tunggu/$id")({
  loader: async ({ params }) => {
    const job = await loadJob({ data: { id: params.id } });
    if (job?.workId) throw redirect({ to: "/k/$id", params: { id: job.workId } });
    return job;
  },
  component: WaitPage,
});

function WaitPage() {
  const job = Route.useLoaderData();
  const { id } = Route.useParams();
  const placeholder: Job = {
    id,
    requestId: "",
    kind: "photo",
    prompt: "",
    requestedPrompt: "",
    rewritten: false,
    aspect: "auto",
    duration: 6,
    resolution: "480p",
    audio: true,
    retried: false,
  };

  return (
    <main className="mx-auto min-h-screen max-w-lg px-4 pt-6">
      <a href="/" className="inline-flex h-11 items-center rounded-full bg-fg px-4 text-sm font-medium text-bg">
        Menu galeri
      </a>
      {job ? <Queue jobs={[job]} /> : <Queue jobs={[placeholder]} />}
    </main>
  );
}
