import { cookies } from "next/headers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import {
  UNLOCKED_NOTES_COOKIE,
  verifyUnlockedSession,
} from "@/lib/security/crypto";
import { NotesView } from "@/features/notes/notes-view";
import type {
  EventRecord,
  MemoryRecord,
  NoteAttachment,
  NoteRecord,
} from "@/types/database";

export default async function NotesPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const cookieStore = await cookies();

  const unlockedSession = verifyUnlockedSession(
    cookieStore.get(UNLOCKED_NOTES_COOKIE)?.value,
    ctx.workspace.id
  );

  const [
    { data: rawNotes },
    { data: rawAttachments },
    { data: events },
    { data: memories },
  ] = await Promise.all([
    supabase
      .from("notes")
      .select(
        "id, workspace_id, author_profile_id, category_id, category_name, title, content, excerpt, paper_style, tags, is_pinned, is_favorite, is_locked, related_event_id, related_memory_id, created_at, updated_at"
      )
      .eq("workspace_id", ctx.workspace.id)
      .order("is_pinned", { ascending: false })
      .order("updated_at", { ascending: false }),
    supabase
      .from("note_attachments")
      .select("*")
      .eq("workspace_id", ctx.workspace.id),
    supabase
      .from("events")
      .select("id, title, local_date")
      .eq("workspace_id", ctx.workspace.id)
      .order("local_date", { ascending: false })
      .limit(50),
    supabase
      .from("memories")
      .select("id, title, memory_date")
      .eq("workspace_id", ctx.workspace.id)
      .order("memory_date", { ascending: false })
      .limit(50),
  ]);

  const attachmentsByNote = new Map<string, NoteAttachment[]>();
  for (const att of (rawAttachments ?? []) as NoteAttachment[]) {
    const arr = attachmentsByNote.get(att.note_id) ?? [];
    arr.push(att);
    attachmentsByNote.set(att.note_id, arr);
  }

  // Server-side authorization stripping for passcode-locked notes
  const sanitizedNotes: NoteRecord[] = ((rawNotes ?? []) as NoteRecord[]).map(
    (note) => {
      const isUnlocked =
        !note.is_locked ||
        Boolean(unlockedSession?.unlockedAll) ||
        Boolean(unlockedSession?.noteIds.includes(note.id));

      if (!isUnlocked) {
        return {
          ...note,
          content: "",
          excerpt: null,
          is_unlocked_in_session: false,
          attachments: [],
        };
      }

      return {
        ...note,
        is_unlocked_in_session: true,
        attachments: attachmentsByNote.get(note.id) ?? [],
      };
    }
  );

  return (
    <NotesView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      hasWorkspacePasscode={Boolean(ctx.workspace.locked_note_passcode_hash)}
      notes={sanitizedNotes}
      events={
        (events ?? []) as Pick<EventRecord, "id" | "title" | "local_date">[]
      }
      memories={
        (memories ?? []) as Pick<
          MemoryRecord,
          "id" | "title" | "memory_date"
        >[]
      }
    />
  );
}
