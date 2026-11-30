import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { JournalView } from "@/features/journal/journal-view";
import type { JournalEntryRecord } from "@/types/database";

export default async function JournalPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("journal_entries")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <JournalView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      entries={(data ?? []) as JournalEntryRecord[]}
    />
  );
}
