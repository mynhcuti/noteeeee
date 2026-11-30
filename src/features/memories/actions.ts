"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  logWorkspaceActivity,
  requireWorkspaceContext,
} from "@/lib/workspace/server";

const tagsSchema = z.array(z.string().trim().min(1)).default([]);

/* ---------------- MODULE 07: DAILY JOURNAL ---------------- */

const journalSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  title: z.string().trim().min(1).max(180),
  content: z.string().trim().min(1).max(40_000),
  mood: z.string().trim().max(50).optional(),
  weather: z.string().trim().max(60).optional(),
  location: z.string().trim().max(150).optional(),
  photoUrls: z.array(z.string()).default([]),
  tags: tagsSchema,
  isFavorite: z.boolean().default(false),
  relatedEventId: z.string().uuid().nullable().optional(),
});

export async function saveJournalEntryAction(
  input: z.infer<typeof journalSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = journalSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid entry" };
  }

  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    entry_date: d.entryDate,
    title: d.title,
    content: d.content,
    mood: d.mood || null,
    weather: d.weather || null,
    location: d.location || null,
    photo_urls: d.photoUrls,
    tags: d.tags,
    is_favorite: d.isFavorite,
    related_event_id: d.relatedEventId ?? null,
  };

  const { error } = d.id
    ? await supabase
        .from("journal_entries")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("journal_entries").insert(row);

  if (error) return { ok: false, error: error.message };

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "journal_entry",
    action: d.id ? "updated" : "created",
    summary: `${d.id ? "Updated" : "Wrote"} journal entry: ${d.title}`,
  });

  revalidatePath("/journal");
  revalidatePath("/dashboard");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function deleteJournalEntryAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("journal_entries")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/journal");
  revalidatePath("/dashboard");
  return { ok: true };
}

/* ---------------- MODULE 08: PHOTO ALBUMS, PHOTOS & MEMORIES ---------------- */

const albumSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(150),
  description: z.string().trim().max(1000).optional(),
  coverPhotoUrl: z.string().trim().optional(),
  albumDate: z.string().trim().optional(),
  relatedEventId: z.string().uuid().nullable().optional(),
  tags: tagsSchema,
  isFavorite: z.boolean().default(false),
});

export async function savePhotoAlbumAction(input: z.infer<typeof albumSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = albumSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid album" };
  }

  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    title: d.title,
    description: d.description || null,
    cover_photo_url: d.coverPhotoUrl || null,
    album_date: d.albumDate || null,
    related_event_id: d.relatedEventId ?? null,
    tags: d.tags,
    is_favorite: d.isFavorite,
  };

  const { error } = d.id
    ? await supabase
        .from("photo_albums")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("photo_albums").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/albums");
  return { ok: true };
}

export async function deletePhotoAlbumAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("photo_albums")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/albums");
  return { ok: true };
}

const batchPhotoSchema = z.object({
  authorProfileId: z.string().uuid(),
  albumId: z.string().uuid().nullable().optional(),
  caption: z.string().trim().max(300).optional(),
  takenDate: z.string().trim().optional(),
  relatedEventId: z.string().uuid().nullable().optional(),
  relatedJournalId: z.string().uuid().nullable().optional(),
  tags: tagsSchema,
  files: z
    .array(
      z.object({
        storagePath: z.string().min(1),
        url: z.string().min(1),
        sizeBytes: z.number().int().optional(),
      })
    )
    .min(1),
});

export async function addPhotosBatchAction(
  input: z.infer<typeof batchPhotoSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = batchPhotoSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid photos" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const rows = d.files.map((f) => ({
    workspace_id: ctx.workspace.id,
    album_id: d.albumId ?? null,
    author_profile_id: d.authorProfileId,
    storage_path: f.storagePath,
    url: f.url,
    thumbnail_url: f.url,
    caption: d.caption || null,
    taken_date: d.takenDate || null,
    size_bytes: f.sizeBytes ?? null,
    related_event_id: d.relatedEventId ?? null,
    related_journal_id: d.relatedJournalId ?? null,
    tags: d.tags,
  }));

  const { error } = await supabase.from("photos").insert(rows);
  if (error) return { ok: false, error: error.message };

  if (d.albumId && d.files[0]?.url) {
    await supabase
      .from("photo_albums")
      .update({ cover_photo_url: d.files[0].url })
      .eq("id", d.albumId)
      .eq("workspace_id", ctx.workspace.id)
      .is("cover_photo_url", null);
  }

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "photo",
    action: "created",
    summary: `Uploaded ${d.files.length} photo(s)`,
  });

  revalidatePath("/albums");
  revalidatePath("/dashboard");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function togglePhotoArchiveOrFavAction(
  photoId: string,
  updates: { is_favorite?: boolean; is_archived?: boolean }
) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const payload: Record<string, unknown> = { ...updates };
  if (updates.is_archived !== undefined) {
    payload.archived_at = updates.is_archived ? new Date().toISOString() : null;
  }

  const { error } = await supabase
    .from("photos")
    .update(payload)
    .eq("id", photoId)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/albums");
  return { ok: true };
}

export async function permanentlyDeletePhotoAction(photoId: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { data: photo } = await supabase
    .from("photos")
    .select("storage_path")
    .eq("id", photoId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (photo?.storage_path) {
    await supabase.storage.from("scrapbook-media").remove([photo.storage_path]);
  }
  const { error } = await supabase
    .from("photos")
    .delete()
    .eq("id", photoId)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/albums");
  return { ok: true };
}

const memorySchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  memoryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  story: z.string().trim().max(5000).optional(),
  location: z.string().trim().max(150).optional(),
  coverImageUrl: z.string().trim().optional(),
  tags: tagsSchema,
});

export async function saveMemoryHighlightAction(
  input: z.infer<typeof memorySchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = memorySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid memory" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    title: d.title,
    memory_date: d.memoryDate,
    story: d.story || null,
    location: d.location || null,
    cover_image_url: d.coverImageUrl || null,
    image_urls: d.coverImageUrl ? [d.coverImageUrl] : [],
    tags: d.tags,
  };

  const { error } = d.id
    ? await supabase
        .from("memories")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("memories").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/albums");
  revalidatePath("/dashboard");
  revalidatePath("/statistics");
  return { ok: true };
}

/* ---------------- MODULE 09: RELATIONSHIP TIMELINE ---------------- */

const milestoneSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  milestoneDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().max(4000).optional(),
  location: z.string().trim().max(150).optional(),
  imageUrls: z.array(z.string()).default([]),
  relatedEventId: z.string().uuid().nullable().optional(),
  isFeatured: z.boolean().default(false),
  tags: tagsSchema,
});

export async function saveMilestoneAction(
  input: z.infer<typeof milestoneSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = milestoneSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid milestone",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    title: d.title,
    milestone_date: d.milestoneDate,
    category: d.category,
    description: d.description || null,
    location: d.location || null,
    image_urls: d.imageUrls,
    related_event_id: d.relatedEventId ?? null,
    is_featured: d.isFeatured,
    tags: d.tags,
  };

  const { error } = d.id
    ? await supabase
        .from("milestones")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("milestones").insert(row);

  if (error) return { ok: false, error: error.message };

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "milestone",
    action: d.id ? "updated" : "created",
    summary: `${d.id ? "Updated" : "Added"} milestone: ${d.title}`,
  });

  revalidatePath("/timeline");
  revalidatePath("/dashboard");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function deleteMilestoneAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("milestones")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/timeline");
  return { ok: true };
}
