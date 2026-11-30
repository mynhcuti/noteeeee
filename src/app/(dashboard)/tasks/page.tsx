import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { TasksView } from "@/features/planning/tasks-view";
import type { TaskRecord } from "@/types/database";

export default async function TasksPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("tasks")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("created_at", { ascending: false });

  return (
    <TasksView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      tasks={(data ?? []) as TaskRecord[]}
    />
  );
}
