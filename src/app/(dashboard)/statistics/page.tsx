import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { calculateDaysUntilEvent } from "@/lib/utils/format";
import { StatisticsView } from "@/features/statistics/statistics-view";
import type { EventRecord } from "@/types/database";

export default async function StatisticsPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const wsId = ctx.workspace.id;

  const [
    { data: memories },
    { data: journals },
    { data: photos },
    { data: milestones },
    { count: completedBucketItems },
    { data: events },
    { count: totalGifts },
    { count: visitedPlaces },
    { count: completedTasks },
  ] = await Promise.all([
    supabase
      .from("memories")
      .select("memory_date")
      .eq("workspace_id", wsId),
    supabase
      .from("journal_entries")
      .select("entry_date")
      .eq("workspace_id", wsId),
    supabase
      .from("photos")
      .select("created_at")
      .eq("workspace_id", wsId)
      .eq("is_archived", false),
    supabase
      .from("milestones")
      .select("milestone_date")
      .eq("workspace_id", wsId),
    supabase
      .from("bucket_list_items")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId)
      .eq("is_completed", true),
    supabase
      .from("events")
      .select("local_date, recurrence_rule")
      .eq("workspace_id", wsId),
    supabase
      .from("gifts")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId),
    supabase
      .from("places")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId)
      .eq("visit_status", "visited"),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId)
      .eq("status", "completed"),
  ]);

  const upcomingEventsCount = ((events ?? []) as EventRecord[]).filter(
    (ev) => !calculateDaysUntilEvent(ev.local_date, ev.recurrence_rule).isPast
  ).length;

  const activityDates: Array<{ type: string; date: string }> = [
    ...(memories ?? []).map((m) => ({
      type: "memory",
      date: String(m.memory_date),
    })),
    ...(journals ?? []).map((j) => ({
      type: "journal",
      date: String(j.entry_date),
    })),
    ...(milestones ?? []).map((ms) => ({
      type: "milestone",
      date: String(ms.milestone_date),
    })),
    ...(photos ?? []).map((p) => ({
      type: "photo",
      date: String(p.created_at).slice(0, 10),
    })),
  ];

  return (
    <StatisticsView
      counts={{
        totalMemories: memories?.length ?? 0,
        totalJournals: journals?.length ?? 0,
        totalPhotos: photos?.length ?? 0,
        totalMilestones: milestones?.length ?? 0,
        completedBucketItems: completedBucketItems ?? 0,
        upcomingEventsCount,
        totalGifts: totalGifts ?? 0,
        visitedPlaces: visitedPlaces ?? 0,
        completedTasks: completedTasks ?? 0,
      }}
      activityDates={activityDates}
    />
  );
}
