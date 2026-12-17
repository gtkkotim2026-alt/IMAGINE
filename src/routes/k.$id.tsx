import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/k/$id")({
  loader: ({ params }) => {
    throw redirect({ href: `/buat?dari=${params.id}` });
  },
  component: () => null,
});
