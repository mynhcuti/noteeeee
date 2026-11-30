import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { CapsulesView } from "@/features/capsules/capsules-view";
import { sanitizeCapsulesWithServerClock } from "@/features/capsules/server";
import type {
  MemoryCapsuleItemRecord,
  MemoryCapsuleRecord,
} from "@/types/database";

export default async function MemoryCapsulesPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const [{ data: capsules }, { data: items }] = await Promise.all([
    supabase
      .from("memory_capsules")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("unlock_at", { ascending: true }),
    supabase
      .from("memory_capsule_items")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("sort_order", { ascending: true }),
  ]);

  const safeCapsules = sanitizeCapsulesWithServerClock(
    (capsules ?? []) as MemoryCapsuleRecord[],
    (items ?? []) as MemoryCapsuleItemRecord[]
  );

  return (
    <CapsulesView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      capsules={safeCapsules}
    />
  );
}
