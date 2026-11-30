"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  logWorkspaceActivity,
  requireWorkspaceContext,
} from "@/lib/workspace/server";
import {
  checkRateLimit,
  hashPasscode,
  signUnlockedSession,
  UNLOCKED_NOTES_COOKIE,
  verifyPasscode,
  verifyUnlockedSession,
} from "@/lib/security/crypto";
import type { NoteRevision } from "@/types/database";

const attachmentInputSchema = z.object({
  fileName: z.string().trim().min(1),
  storagePath: z.string().trim().min(1),
  url: z.string().trim().min(1),
  mimeType: z.string().trim().min(1),
  sizeBytes: z.number().int().nonnegative(),
});

const noteSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(180),
  content: z.string().max(50_000),
  categoryName: z.string().trim().min(1).max(60).default("General"),
  paperStyle: z
    .enum(["plain", "lined", "sticky_pink", "sticky_cream", "craft"])
    .default("lined"),
  tags: z.array(z.string().trim().min(1)).default([]),
  isPinned: z.boolean().default(false),
  isFavorite: z.boolean().default(false),
  isLocked: z.boolean().default(false),
  newPasscode: z.string().trim().optional(),
  relatedEventId: z.string().uuid().nullable().optional(),
  relatedMemoryId: z.string().uuid().nullable().optional(),
  newAttachments: z.array(attachmentInputSchema).default([]),
});

export async function saveNoteAction(input: z.infer<typeof noteSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid note data.",
    };
  }

  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  let passcodeHashToStore: string | undefined;
  if (d.isLocked) {
    if (d.newPasscode && d.newPasscode.length >= 4) {
      passcodeHashToStore = hashPasscode(d.newPasscode);
      if (!ctx.workspace.locked_note_passcode_hash) {
        await supabase
          .from("workspaces")
          .update({ locked_note_passcode_hash: passcodeHashToStore })
          .eq("id", ctx.workspace.id);
      }
    } else if (!ctx.workspace.locked_note_passcode_hash && !d.id) {
      return {
        ok: false,
        error:
          "Vui lòng nhập mã khóa (tối thiểu 4 ký tự) để khóa ghi chú / Please enter a passcode (min 4 chars) to lock this note.",
      };
    }
  }

  const plainExcerpt = d.isLocked
    ? null
    : d.content.replace(/[#*_>`~\-]/g, "").slice(0, 180);

  let noteId = d.id;

  if (noteId) {
    // Fetch existing note to check lock & record revision if changed
    const { data: prev } = await supabase
      .from("notes")
      .select("id, title, content, is_locked, note_passcode_hash")
      .eq("id", noteId)
      .eq("workspace_id", ctx.workspace.id)
      .single();

    if (!prev) {
      return { ok: false, error: "Note not found." };
    }

    if (prev.title !== d.title || prev.content !== d.content) {
      const { count } = await supabase
        .from("note_revisions")
        .select("id", { count: "exact", head: true })
        .eq("note_id", noteId);

      await supabase.from("note_revisions").insert({
        workspace_id: ctx.workspace.id,
        note_id: noteId,
        editor_profile_id: d.authorProfileId,
        title: prev.title,
        content: prev.content,
        revision_number: (count ?? 0) + 1,
      });
    }

    const updatePayload: Record<string, unknown> = {
      author_profile_id: d.authorProfileId,
      title: d.title,
      content: d.content,
      excerpt: plainExcerpt,
      category_name: d.categoryName,
      paper_style: d.paperStyle,
      tags: d.tags,
      is_pinned: d.isPinned,
      is_favorite: d.isFavorite,
      is_locked: d.isLocked,
      related_event_id: d.relatedEventId ?? null,
      related_memory_id: d.relatedMemoryId ?? null,
    };

    if (passcodeHashToStore) {
      updatePayload.note_passcode_hash = passcodeHashToStore;
    } else if (!d.isLocked) {
      updatePayload.note_passcode_hash = null;
    }

    const { error } = await supabase
      .from("notes")
      .update(updatePayload)
      .eq("id", noteId)
      .eq("workspace_id", ctx.workspace.id);

    if (error) return { ok: false, error: error.message };
  } else {
    const { data: inserted, error } = await supabase
      .from("notes")
      .insert({
        workspace_id: ctx.workspace.id,
        author_profile_id: d.authorProfileId,
        title: d.title,
        content: d.content,
        excerpt: plainExcerpt,
        category_name: d.categoryName,
        paper_style: d.paperStyle,
        tags: d.tags,
        is_pinned: d.isPinned,
        is_favorite: d.isFavorite,
        is_locked: d.isLocked,
        note_passcode_hash: passcodeHashToStore ?? null,
        related_event_id: d.relatedEventId ?? null,
        related_memory_id: d.relatedMemoryId ?? null,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      return { ok: false, error: error?.message ?? "Failed to create note." };
    }
    noteId = inserted.id as string;

    // Initial revision #1
    await supabase.from("note_revisions").insert({
      workspace_id: ctx.workspace.id,
      note_id: noteId,
      editor_profile_id: d.authorProfileId,
      title: d.title,
      content: d.content,
      revision_number: 1,
    });
  }

  if (d.newAttachments.length > 0 && noteId) {
    await supabase.from("note_attachments").insert(
      d.newAttachments.map((att) => ({
        workspace_id: ctx.workspace.id,
        note_id: noteId,
        author_profile_id: d.authorProfileId,
        file_name: att.fileName,
        storage_path: att.storagePath,
        public_or_signed_url: att.url,
        mime_type: att.mimeType,
        size_bytes: att.sizeBytes,
      }))
    );
  }

  // If creator just locked a note, unlock it for their current browser session
  if (d.isLocked && noteId) {
    const cookieStore = await cookies();
    const current = verifyUnlockedSession(
      cookieStore.get(UNLOCKED_NOTES_COOKIE)?.value,
      ctx.workspace.id
    );
    const mergedIds = Array.from(
      new Set([...(current?.noteIds ?? []), noteId])
    );
    cookieStore.set(
      UNLOCKED_NOTES_COOKIE,
      signUnlockedSession({
        workspaceId: ctx.workspace.id,
        noteIds: mergedIds,
        unlockedAll: current?.unlockedAll ?? false,
        exp: Date.now() + 2 * 60 * 60 * 1000,
      }),
      {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 2 * 60 * 60,
      }
    );
  }

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "note",
    entityId: noteId,
    action: d.id ? "updated" : "created",
    summary: `${d.id ? "Updated" : "Created"} note: ${d.title}`,
  });

  revalidatePath("/notes");
  revalidatePath("/dashboard");
  return { ok: true, noteId };
}

export async function toggleNoteFlagAction(
  noteId: string,
  field: "is_pinned" | "is_favorite",
  nextValue: boolean
) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notes")
    .update({ [field]: nextValue })
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notes");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteNoteAttachmentAction(attachmentId: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { data: att } = await supabase
    .from("note_attachments")
    .select("id, storage_path")
    .eq("id", attachmentId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (att?.storage_path) {
    await supabase.storage.from("scrapbook-media").remove([att.storage_path]);
  }
  await supabase
    .from("note_attachments")
    .delete()
    .eq("id", attachmentId)
    .eq("workspace_id", ctx.workspace.id);

  revalidatePath("/notes");
  return { ok: true };
}

export async function deleteNoteAction(noteId: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("notes")
    .delete()
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notes");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function unlockNoteAction(noteId: string, passcode: string) {
  const ctx = await requireWorkspaceContext();

  const rate = checkRateLimit(`unlock:${ctx.user.id}`, 8, 60_000);
  if (!rate.allowed) {
    return {
      ok: false,
      error: `Quá nhiều lần nhập sai. Vui lòng thử lại sau ${rate.retryAfterSeconds}s.`,
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data: note } = await supabase
    .from("notes")
    .select("id, note_passcode_hash")
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (!note) return { ok: false, error: "Note not found." };

  const targetHash =
    (note.note_passcode_hash as string | null) ||
    ctx.workspace.locked_note_passcode_hash;

  if (!targetHash || !verifyPasscode(passcode, targetHash)) {
    return {
      ok: false,
      error: "Mã khóa không chính xác / Incorrect passcode.",
    };
  }

  const cookieStore = await cookies();
  const current = verifyUnlockedSession(
    cookieStore.get(UNLOCKED_NOTES_COOKIE)?.value,
    ctx.workspace.id
  );
  const mergedIds = Array.from(new Set([...(current?.noteIds ?? []), noteId]));

  cookieStore.set(
    UNLOCKED_NOTES_COOKIE,
    signUnlockedSession({
      workspaceId: ctx.workspace.id,
      noteIds: mergedIds,
      unlockedAll: current?.unlockedAll ?? false,
      exp: Date.now() + 2 * 60 * 60 * 1000,
    }),
    {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 2 * 60 * 60,
    }
  );

  revalidatePath("/notes");
  return { ok: true };
}

export async function lockAllNotesInSessionAction() {
  const cookieStore = await cookies();
  cookieStore.delete(UNLOCKED_NOTES_COOKIE);
  revalidatePath("/notes");
  return { ok: true };
}

export async function getNoteRevisionsAction(noteId: string): Promise<{
  ok: boolean;
  revisions?: NoteRevision[];
  error?: string;
}> {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data: note } = await supabase
    .from("notes")
    .select("id, is_locked")
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (!note) return { ok: false, error: "Note not found." };

  if (note.is_locked) {
    const cookieStore = await cookies();
    const session = verifyUnlockedSession(
      cookieStore.get(UNLOCKED_NOTES_COOKIE)?.value,
      ctx.workspace.id
    );
    if (!session?.unlockedAll && !session?.noteIds.includes(noteId)) {
      return {
        ok: false,
        error: "Unlock this note before viewing its revision history.",
      };
    }
  }

  const { data, error } = await supabase
    .from("note_revisions")
    .select("*")
    .eq("note_id", noteId)
    .eq("workspace_id", ctx.workspace.id)
    .order("revision_number", { ascending: false })
    .limit(25);

  if (error) return { ok: false, error: error.message };
  return { ok: true, revisions: (data ?? []) as NoteRevision[] };
}

export async function restoreNoteRevisionAction(
  noteId: string,
  revisionId: string,
  authorProfileId: string
) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data: rev } = await supabase
    .from("note_revisions")
    .select("*")
    .eq("id", revisionId)
    .eq("note_id", noteId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (!rev) return { ok: false, error: "Revision not found." };

  const { data: currentNote } = await supabase
    .from("notes")
    .select("title, content, is_locked")
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (currentNote) {
    const { count } = await supabase
      .from("note_revisions")
      .select("id", { count: "exact", head: true })
      .eq("note_id", noteId);

    await supabase.from("note_revisions").insert({
      workspace_id: ctx.workspace.id,
      note_id: noteId,
      editor_profile_id: authorProfileId,
      title: currentNote.title,
      content: currentNote.content,
      revision_number: (count ?? 0) + 1,
    });
  }

  const { error } = await supabase
    .from("notes")
    .update({
      title: rev.title,
      content: rev.content,
      author_profile_id: authorProfileId,
      excerpt: currentNote?.is_locked
        ? null
        : String(rev.content).slice(0, 180),
    })
    .eq("id", noteId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/notes");
  return { ok: true };
}
