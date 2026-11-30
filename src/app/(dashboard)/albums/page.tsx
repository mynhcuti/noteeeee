import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { AlbumsView } from "@/features/memories/albums-view";
import type {
  EventRecord,
  JournalEntryRecord,
  MemoryRecord,
  PhotoAlbumRecord,
  PhotoRecord,
} from "@/types/database";

export default async function AlbumsPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const [
    { data: albums },
    { data: photos },
    { data: memories },
    { data: events },
    { data: journals },
  ] = await Promise.all([
    supabase
      .from("photo_albums")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("photos")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("memories")
      .select("*")
      .eq("workspace_id", ctx.workspace.id)
      .order("memory_date", { ascending: false }),
    supabase
      .from("events")
      .select("id, title")
      .eq("workspace_id", ctx.workspace.id)
      .order("local_date", { ascending: false })
      .limit(40),
    supabase
      .from("journal_entries")
      .select("id, title")
      .eq("workspace_id", ctx.workspace.id)
      .order("entry_date", { ascending: false })
      .limit(40),
  ]);

  return (
    <AlbumsView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      albums={(albums ?? []) as PhotoAlbumRecord[]}
      photos={(photos ?? []) as PhotoRecord[]}
      memories={(memories ?? []) as MemoryRecord[]}
      events={(events ?? []) as Pick<EventRecord, "id" | "title">[]}
      journals={(journals ?? []) as Pick<JournalEntryRecord, "id" | "title">[]}
    />
  );
}
