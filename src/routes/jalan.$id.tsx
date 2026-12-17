import { createFileRoute } from "@tanstack/react-router";

function page(body: string, refresh: boolean) {
  const refreshTag = refresh ? '<meta http-equiv="refresh" content="2">' : "";
  return new Response(
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${refreshTag}<style>body{margin:0;padding:8px 12px;font:14px/1.3 system-ui,sans-serif;background:transparent;color:#f4f4f5}a{color:inherit;font-weight:600}</style></head><body>${body}</body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}

export const Route = createFileRoute("/jalan/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { advanceJob } = await import("@/lib/studio.server");
        const result = await advanceJob(params.id);
        const json = (request.headers.get("accept") || "").includes("application/json");
        if (json) return Response.json(result);
        if ("workId" in result && result.workId) {
          const href = `/buat?dari=${result.workId}`;
          return page(`<script>try{parent.location.replace("${href}")}catch(e){}</script><a href="${href}" target="_top">Buka hasil</a>`, false);
        }
        if ("error" in result && result.error) {
          const href = "href" in result && typeof result.href === "string" ? result.href : "/";
          return page(`<script>try{parent.location.replace(${JSON.stringify(href)})}catch(e){}</script><a href="${href.replace(/"/g, "")}" target="_top">Ubah prompt</a>`, false);
        }
        const label = "label" in result && result.label ? result.label : "Masih dalam antrian";
        return page(`<p>${label}</p>`, true);
      },
    },
  },
});
