import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { PreferencesView } from "@/features/preferences/preferences-view";
import type { PreferenceRecord } from "@/types/database";

export default async function PreferencesPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("preferences")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("created_at", { ascending: false });

  return (
    <PreferencesView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      preferences={(data ?? []) as PreferenceRecord[]}
    />
  );
}
