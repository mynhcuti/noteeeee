"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  logWorkspaceActivity,
  requireWorkspaceContext,
} from "@/lib/workspace/server";

const capsuleItemSchema = z.object({
  itemType: z.enum([
    "letter",
    "message",
    "photo",
    "journal_link",
    "milestone_link",
    "memory_link",
  ]),
  title: z.string().trim().max(160).optional(),
  body: z.string().trim().max(20_000).optional(),
  mediaUrl: z.string().trim().optional(),
});

const capsuleSchema = z.object({
  authorProfileId: z.string().uuid(),
  recipientProfileId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1000).optional(),
  coverImageUrl: z.string().trim().optional(),
  unlockAtIso: z.string().min(10),
  items: z.array(capsuleItemSchema).min(1),
});

export async function createMemoryCapsuleAction(
  input: z.infer<typeof capsuleSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = capsuleSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid capsule",
    };
  }
  const d = parsed.data;
  const unlockTime = new Date(d.unlockAtIso);
  if (Number.isNaN(unlockTime.getTime())) {
    return { ok: false, error: "Invalid unlock date/time." };
  }

  const supabase = await createSupabaseServerClient();
  const { data: capsule, error } = await supabase
    .from("memory_capsules")
    .insert({
      workspace_id: ctx.workspace.id,
      author_profile_id: d.authorProfileId,
      recipient_profile_id: d.recipientProfileId ?? null,
      title: d.title,
      description: d.description || null,
      cover_image_url: d.coverImageUrl || null,
      unlock_at: unlockTime.toISOString(),
    })
    .select("id")
    .single();

  if (error || !capsule) {
    return { ok: false, error: error?.message ?? "Could not create capsule." };
  }

  await supabase.from("memory_capsule_items").insert(
    d.items.map((it, idx) => ({
      workspace_id: ctx.workspace.id,
      capsule_id: capsule.id,
      item_type: it.itemType,
      title: it.title || null,
      body: it.body || null,
      media_url: it.mediaUrl || null,
      sort_order: idx,
    }))
  );

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "memory_capsule",
    entityId: capsule.id as string,
    action: "created",
    summary: `Sealed memory capsule: ${d.title}`,
  });

  revalidatePath("/memory-capsules");
  return { ok: true };
}

export async function openMemoryCapsuleAction(
  capsuleId: string,
  openerProfileId: string
) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();

  const { data: capsule } = await supabase
    .from("memory_capsules")
    .select("id, unlock_at, is_opened")
    .eq("id", capsuleId)
    .eq("workspace_id", ctx.workspace.id)
    .single();

  if (!capsule) return { ok: false, error: "Capsule not found." };

  // Reliable server-side clock enforcement
  const serverNow = Date.now();
  const unlockMs = new Date(capsule.unlock_at as string).getTime();
  if (serverNow < unlockMs) {
    return {
      ok: false,
      error:
        "Chưa đến thời điểm mở hộp thời gian (kiểm tra theo giờ máy chủ) / This capsule cannot be unlocked yet (server clock check).",
    };
  }

  const { error } = await supabase
    .from("memory_capsules")
    .update({
      is_opened: true,
      opened_at: new Date(serverNow).toISOString(),
      opened_by_profile_id: openerProfileId,
    })
    .eq("id", capsuleId)
    .eq("workspace_id", ctx.workspace.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/memory-capsules");
  return { ok: true };
}

export async function deleteMemoryCapsuleAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("memory_capsules")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/memory-capsules");
  return { ok: true };
}
