import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { djangoApi } from "@/lib/api";
import { WorkspaceShell } from "@/components/aaba/WorkspaceShell";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data, error } = await djangoApi.auth.getUser();
    if (error || !data.user) throw redirect({ to: "/auth", search: { mode: "signin" } });
    return { user: data.user };
  },
  component: () => (
    <WorkspaceShell>
      <Outlet />
    </WorkspaceShell>
  ),
});
