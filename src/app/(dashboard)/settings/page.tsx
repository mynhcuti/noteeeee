import { requireWorkspaceContext } from "@/lib/workspace/server";
import { SettingsView } from "@/features/settings/settings-view";

export default async function SettingsPage() {
  const ctx = await requireWorkspaceContext();
  return <SettingsView workspace={ctx.workspace} profiles={ctx.profiles} />;
}
