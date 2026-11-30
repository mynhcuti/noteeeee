import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { TimelineView } from "@/features/memories/timeline-view";
import type { EventRecord, MilestoneRecord } from "@/types/database";

export default async function TimelinePage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const [{ data: milestones }, { data: events }] = await Promise.all([
    supabase
      .from("milestones")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("milestone_date", { ascending: false }),
    supabase
      .from("events")
      .select("id, title")
      .eq("workspace_id", ctx.workspace.id)
      .order("local_date", { ascending: false })
      .limit(40),
  ]);

  return (
    <TimelineView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      milestones={(milestones ?? []) as MilestoneRecord[]}
      events={(events ?? []) as Pick<EventRecord, "id" | "title">[]}
    />
  );
}
