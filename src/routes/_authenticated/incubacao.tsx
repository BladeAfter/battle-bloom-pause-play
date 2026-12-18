import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/incubacao")({
  beforeLoad() {
    throw redirect({ to: "/loja", replace: true });
  },
});
