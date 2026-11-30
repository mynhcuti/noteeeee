import React from "react";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { AppShell } from "@/components/navigation/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const context = await requireWorkspaceContext();
  return <AppShell context={context}>{children}</AppShell>;
}
