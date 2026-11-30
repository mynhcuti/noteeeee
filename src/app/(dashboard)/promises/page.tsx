import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { PromisesView } from "@/features/planning/promises-view";
import type { PromiseRecord } from "@/types/database";

export default async function PromisesPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("promises")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("created_at", { ascending: false });

  return (
    <PromisesView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      promises={(data ?? []) as PromiseRecord[]}
    />
  );
}
