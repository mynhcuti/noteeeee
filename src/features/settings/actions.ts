"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { hashPasscode } from "@/lib/security/crypto";
import { switchLocaleAction } from "@/i18n/actions";

const workspaceSettingsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  tagline: z.string().trim().max(160),
  relationshipStartDate: z.string().trim().optional(),
  defaultCurrency: z.enum(["VND", "USD", "EUR", "JPY", "KRW", "SGD"]),
  defaultLanguage: z.enum(["vi", "en"]),
  timezone: z.string().trim().min(2).max(80),
  newLockedNotePasscode: z.string().trim().optional(),
});

export async function saveWorkspaceGeneralSettingsAction(
  input: z.infer<typeof workspaceSettingsSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = workspaceSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid settings",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const updateRow: Record<string, unknown> = {
    name: d.name,
    tagline: d.tagline,
    relationship_start_date: d.relationshipStartDate || null,
    default_currency: d.defaultCurrency,
    default_language: d.defaultLanguage,
    timezone: d.timezone,
  };

  if (d.newLockedNotePasscode && d.newLockedNotePasscode.length >= 4) {
    updateRow.locked_note_passcode_hash = hashPasscode(d.newLockedNotePasscode);
  }

  const { error } = await supabase
    .from("workspaces")
    .update(updateRow)
    .eq("id", ctx.workspace.id);

  if (error) return { ok: false, error: error.message };

  await switchLocaleAction(d.defaultLanguage);
  revalidatePath("/", "layout");
  return { ok: true };
}

const relationshipProfileSchema = z.object({
  id: z.string().uuid(),
  displayName: z.string().trim().min(1).max(60),
  nickname: z.string().trim().max(50).optional(),
  avatarUrl: z.string().trim().optional(),
  intro: z.string().trim().max(500).optional(),
  preferredLanguage: z.enum(["vi", "en"]),
  profileColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
});

export async function updateRelationshipProfileAction(
  input: z.infer<typeof relationshipProfileSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = relationshipProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid profile data" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("relationship_profiles")
    .update({
      display_name: d.displayName,
      nickname: d.nickname || null,
      avatar_url: d.avatarUrl || null,
      intro: d.intro || null,
      preferred_language: d.preferredLanguage,
      profile_color: d.profileColor,
    })
    .eq("id", d.id)
    .eq("workspace_id", ctx.workspace.id);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}
