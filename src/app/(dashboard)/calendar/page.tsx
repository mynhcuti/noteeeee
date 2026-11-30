import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { CalendarEventsView } from "@/features/planning/calendar-events-view";
import type { EventRecord } from "@/types/database";

export default async function CalendarPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data } = await supabase
    .from("events")
    .select("*")
    .eq("workspace_id", ctx.workspace.id)
    .order("local_date", { ascending: true });

  return (
    <CalendarEventsView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      events={(data ?? []) as EventRecord[]}
      initialMode="month"
    />
  );
}
