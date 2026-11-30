import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { DashboardView } from "@/features/dashboard/dashboard-view";
import type {
  EventRecord,
  GiftWishlistRecord,
  JournalEntryRecord,
  MemoryRecord,
  PlaceRecord,
  PromiseRecord,
  TaskRecord,
} from "@/types/database";

export default async function DashboardPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const wsId = ctx.workspace.id;

  const now = new Date();
  const monthStartIso = new Date(
    now.getFullYear(),
    now.getMonth(),
    1
  ).toISOString();

  const [
    { data: events },
    { data: memories },
    { data: journals },
    { data: tasks },
    { data: promises },
    { data: wishlist },
    { data: places },
    { count: memoriesThisMonth },
    { count: journalsThisMonth },
    { count: notesThisMonth },
    { count: photosThisMonth },
  ] = await Promise.all([
    supabase
      .from("events")
      .select("*")
      .eq("workspace_id", wsId)
      .order("local_date", { ascending: true }),
    supabase
      .from("memories")
      .select("*")
      .eq("workspace_id", wsId)
      .order("memory_date", { ascending: false })
      .limit(4),
    supabase
      .from("journal_entries")
      .select("*")
      .eq("workspace_id", wsId)
      .order("entry_date", { ascending: false })
      .limit(3),
    supabase
      .from("tasks")
      .select("*")
      .eq("workspace_id", wsId)
      .in("status", ["pending", "in_progress"])
      .order("due_date", { ascending: true })
      .limit(6),
    supabase
      .from("promises")
      .select("*")
      .eq("workspace_id", wsId)
      .in("status", ["not_started", "in_progress"])
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("gift_wishlist")
      .select("*")
      .eq("workspace_id", wsId)
      .in("status", ["wished", "planned"])
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("places")
      .select("*")
      .eq("workspace_id", wsId)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase
      .from("memories")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId)
      .gte("created_at", monthStartIso),
    supabase
      .from("journal_entries")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId)
      .gte("created_at", monthStartIso),
    supabase
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId)
      .gte("created_at", monthStartIso),
    supabase
      .from("photos")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId)
      .eq("is_archived", false)
      .gte("created_at", monthStartIso),
  ]);

  return (
    <DashboardView
      workspace={ctx.workspace}
      profiles={ctx.profiles}
      settings={ctx.settings}
      activeProfileId={ctx.activeProfileId}
      events={(events ?? []) as EventRecord[]}
      memories={(memories ?? []) as MemoryRecord[]}
      journals={(journals ?? []) as JournalEntryRecord[]}
      tasks={(tasks ?? []) as TaskRecord[]}
      promises={(promises ?? []) as PromiseRecord[]}
      wishlist={(wishlist ?? []) as GiftWishlistRecord[]}
      places={(places ?? []) as PlaceRecord[]}
      monthlyCounts={{
        memoriesThisMonth: memoriesThisMonth ?? 0,
        journalsThisMonth: journalsThisMonth ?? 0,
        notesThisMonth: notesThisMonth ?? 0,
        photosThisMonth: photosThisMonth ?? 0,
      }}
    />
  );
}
