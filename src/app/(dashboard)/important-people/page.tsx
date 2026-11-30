import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { ImportantPeopleView } from "@/features/profile/important-people-view";
import type { ImportantPersonRecord, MemoryRecord } from "@/types/database";

export default async function ImportantPeoplePage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const [{ data: people }, { data: memories }] = await Promise.all([
    supabase
      .from("important_people")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("name", { ascending: true }),
    supabase
      .from("memories")
      .select("id, title, memory_date")
      .eq("workspace_id", ctx.workspace.id)
      .order("memory_date", { ascending: false })
      .limit(50),
  ]);

  return (
    <ImportantPeopleView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      people={(people ?? []) as ImportantPersonRecord[]}
      memories={
        (memories ?? []) as Pick<MemoryRecord, "id" | "title" | "memory_date">[]
      }
    />
  );
}
