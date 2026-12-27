import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { scrapbookDate } from "@/features/dashboard/dates";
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
  const { today, hour, past } = scrapbookDate(
    now,
    ctx.workspace.timezone || "Asia/Ho_Chi_Minh",
  );
  const monthStartIso = new Date(
    now.getFullYear(),
    now.getMonth(),
    1,
  ).toISOString();

  const [
    { data: covers },
    { data: answers },
    { data: oldMemories },
    { data: oldJournals },
    { count: memoryTotal },
    { count: journalTotal },
    { count: careTotal },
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
      .from("photos")
      .select("id,url,caption")
      .eq("workspace_id", wsId)
      .eq("is_archived", false)
      .order("created_at", { ascending: false }),
    supabase
      .from("journal_entries")
      .select("*")
      .eq("workspace_id", wsId)
      .eq("entry_date", today)
      .contains("tags", ["daily-paws"])
      .order("created_at", { ascending: false }),
    supabase
      .from("memories")
      .select("title,memory_date,cover_image_url")
      .eq("workspace_id", wsId)
      .in("memory_date", past)
      .order("memory_date", { ascending: false })
      .limit(4),
    supabase
      .from("journal_entries")
      .select("title,entry_date,photo_urls")
      .eq("workspace_id", wsId)
      .in("entry_date", past)
      .order("entry_date", { ascending: false })
      .limit(4),
    supabase
      .from("memories")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId),
    supabase
      .from("journal_entries")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId),
    supabase
      .from("notes")
      .select("id", { count: "exact", head: true })
      .eq("workspace_id", wsId),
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
      covers={covers ?? []}
      day={{
        today,
        hour,
        answers: answers ?? [],
        growth: (memoryTotal ?? 0) + (journalTotal ?? 0) + (careTotal ?? 0),
        flashbacks: [
          ...(oldMemories ?? []).map((m) => ({
            title: m.title,
            date: m.memory_date,
            url: m.cover_image_url,
            href: "/timeline",
          })),
          ...(oldJournals ?? []).map((j) => ({
            title: j.title,
            date: j.entry_date,
            url: j.photo_urls?.[0],
            href: "/journal",
          })),
        ],
      }}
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
