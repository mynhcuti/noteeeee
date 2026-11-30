import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { CareTrackerView } from "@/features/planning/care-tracker-view";
import type { CareEntryRecord } from "@/types/database";

export default async function CareTrackerPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("care_entries")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("entry_date", { ascending: false });

  return (
    <CareTrackerView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      entries={(data ?? []) as CareEntryRecord[]}
    />
  );
}
