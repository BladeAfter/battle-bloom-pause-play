import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { connected } from "@/lib/telegram";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    if (!await connected().catch(() => false)) throw redirect({ to: "/" });
  },
  component: () => <Outlet />,
});
