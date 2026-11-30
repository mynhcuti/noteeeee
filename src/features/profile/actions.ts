"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  logWorkspaceActivity,
  requireWorkspaceContext,
} from "@/lib/workspace/server";

const tagsTransform = z
  .array(z.string().trim().min(1))
  .default([]);

/* ---------------- MODULE 02: PERSONAL INFORMATION ---------------- */

const primaryBioSchema = z.object({
  authorProfileId: z.string().uuid(),
  fullName: z.string().trim().max(100).optional(),
  nickname: z.string().trim().max(80).optional(),
  dateOfBirth: z.string().trim().optional(),
  occupation: z.string().trim().max(120).optional(),
  profilePhotoUrl: z.string().trim().optional(),
  intro: z.string().trim().max(2000).optional(),
  relationshipStartDate: z.string().trim().optional(),
});

export async function upsertPrimaryBioAction(
  input: z.infer<typeof primaryBioSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = primaryBioSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  if (d.relationshipStartDate !== undefined) {
    await supabase
      .from("workspaces")
      .update({
        relationship_start_date: d.relationshipStartDate || null,
      })
      .eq("id", ctx.workspace.id);
  }

  const { data: existing } = await supabase
    .from("personal_information")
    .select("id")
    .eq("workspace_id", ctx.workspace.id)
    .eq("entry_type", "primary_bio")
    .maybeSingle();

  const payload = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    entry_type: "primary_bio" as const,
    full_name: d.fullName || null,
    nickname: d.nickname || null,
    date_of_birth: d.dateOfBirth || null,
    occupation: d.occupation || null,
    profile_photo_url: d.profilePhotoUrl || null,
    title: d.fullName || "Her Profile",
    description: d.intro || null,
    category: "bio",
  };

  const { error } = existing?.id
    ? await supabase
        .from("personal_information")
        .update(payload)
        .eq("id", existing.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("personal_information").insert(payload);

  if (error) return { ok: false, error: error.message };

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "personal_information",
    action: "updated",
    summary: "Updated Her Profile primary information",
  });

  revalidatePath("/profile");
  revalidatePath("/dashboard");
  return { ok: true };
}

const profileFactSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  entryType: z.enum([
    "fact",
    "sizing",
    "anniversary_note",
    "relationship_note",
    "custom",
  ]),
  title: z.string().trim().min(1).max(140),
  value: z.string().trim().max(300).optional(),
  description: z.string().trim().max(2000).optional(),
  category: z.string().trim().min(1).max(60).default("general"),
  imageUrls: z.array(z.string()).default([]),
  tags: tagsTransform,
});

export async function saveProfileFactAction(
  input: z.infer<typeof profileFactSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = profileFactSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    entry_type: d.entryType,
    title: d.title,
    value: d.value || null,
    description: d.description || null,
    category: d.category,
    image_urls: d.imageUrls,
    tags: d.tags,
  };

  const { error } = d.id
    ? await supabase
        .from("personal_information")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("personal_information").insert(row);

  if (error) return { ok: false, error: error.message };

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "personal_information",
    action: d.id ? "updated" : "created",
    summary: `${d.id ? "Updated" : "Added"} profile detail: ${d.title}`,
  });

  revalidatePath("/profile");
  return { ok: true };
}

export async function deleteProfileFactAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("personal_information")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/profile");
  return { ok: true };
}

/* ---------------- MODULE 03: PREFERENCES & INTERESTS ---------------- */

const preferenceSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  name: z.string().trim().min(1).max(140),
  category: z.enum([
    "colors",
    "music",
    "artists",
    "movies",
    "tv_shows",
    "books",
    "activities",
    "flowers",
    "fragrances",
    "places",
    "fashion",
    "accessories",
    "other",
  ]),
  description: z.string().trim().max(1500).optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  imageUrl: z.string().trim().optional(),
  confirmationStatus: z.enum([
    "confirmed",
    "expressed",
    "observation",
    "unverified",
  ]),
  sourceNote: z.string().trim().max(300).optional(),
  tags: tagsTransform,
  recordedDate: z.string().trim().optional(),
});

export async function savePreferenceAction(
  input: z.infer<typeof preferenceSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = preferenceSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }

  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const payload = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    name: d.name,
    category: d.category,
    description: d.description || null,
    rating: d.rating ?? null,
    image_url: d.imageUrl || null,
    confirmation_status: d.confirmationStatus,
    source_note: d.sourceNote || null,
    tags: d.tags,
    recorded_date: d.recordedDate || new Date().toISOString().slice(0, 10),
  };

  const { error } = d.id
    ? await supabase
        .from("preferences")
        .update(payload)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("preferences").insert(payload);

  if (error) return { ok: false, error: error.message };

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "preference",
    action: d.id ? "updated" : "created",
    summary: `${d.id ? "Updated" : "Saved"} preference: ${d.name} (${d.confirmationStatus})`,
  });

  revalidatePath("/preferences");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deletePreferenceAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("preferences")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/preferences");
  return { ok: true };
}

/* ---------------- MODULE 04: FOOD & LIFESTYLE ---------------- */

const foodSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  name: z.string().trim().min(1).max(140),
  recordType: z.enum([
    "favorite_dish",
    "disliked_dish",
    "favorite_drink",
    "restriction",
    "restaurant",
    "favorite_snack",
    "eating_preference",
  ]),
  sentiment: z.enum(["love", "like", "neutral", "dislike", "avoid"]),
  reason: z.string().trim().max(1200).optional(),
  isSensitiveHealthNote: z.boolean().default(false),
  confirmationStatus: z.enum([
    "confirmed",
    "expressed",
    "observation",
    "unverified",
  ]),
  locationOrBrand: z.string().trim().max(200).optional(),
  imageUrl: z.string().trim().optional(),
  tags: tagsTransform,
});

export async function saveFoodPreferenceAction(
  input: z.infer<typeof foodSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = foodSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    name: d.name,
    record_type: d.recordType,
    sentiment: d.sentiment,
    reason: d.reason || null,
    is_sensitive_health_note: d.isSensitiveHealthNote,
    confirmation_status: d.confirmationStatus,
    location_or_brand: d.locationOrBrand || null,
    image_url: d.imageUrl || null,
    tags: d.tags,
  };

  const { error } = d.id
    ? await supabase
        .from("food_preferences")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("food_preferences").insert(row);

  if (error) return { ok: false, error: error.message };

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "food_preference",
    action: d.id ? "updated" : "created",
    summary: `${d.id ? "Updated" : "Saved"} food note: ${d.name}`,
  });

  revalidatePath("/food-lifestyle");
  return { ok: true };
}

export async function deleteFoodPreferenceAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("food_preferences")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/food-lifestyle");
  return { ok: true };
}

const lifestyleSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(140),
  recordType: z.enum([
    "daily_habit",
    "routine",
    "lifestyle_note",
    "sleep_rest",
    "care_note",
  ]),
  timeOfDay: z.string().trim().max(80).optional(),
  description: z.string().trim().min(1).max(2000),
  isSensitive: z.boolean().default(false),
  tags: tagsTransform,
});

export async function saveLifestyleRecordAction(
  input: z.infer<typeof lifestyleSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = lifestyleSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    title: d.title,
    record_type: d.recordType,
    time_of_day: d.timeOfDay || null,
    description: d.description,
    is_sensitive: d.isSensitive,
    tags: d.tags,
  };

  const { error } = d.id
    ? await supabase
        .from("lifestyle_records")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("lifestyle_records").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/food-lifestyle");
  return { ok: true };
}

export async function deleteLifestyleRecordAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("lifestyle_records")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/food-lifestyle");
  return { ok: true };
}

/* ---------------- MODULE 05: IMPORTANT PEOPLE ---------------- */

const importantPersonSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  relationship: z.string().trim().min(1).max(100),
  photoUrl: z.string().trim().optional(),
  description: z.string().trim().max(1500).optional(),
  importantNotes: z.string().trim().max(1500).optional(),
  birthday: z.string().trim().optional(),
  relatedMemoryIds: z.array(z.string().uuid()).default([]),
  tags: tagsTransform,
});

export async function saveImportantPersonAction(
  input: z.infer<typeof importantPersonSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = importantPersonSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    name: d.name,
    relationship: d.relationship,
    photo_url: d.photoUrl || null,
    description: d.description || null,
    important_notes: d.importantNotes || null,
    birthday: d.birthday || null,
    related_memory_ids: d.relatedMemoryIds,
    tags: d.tags,
  };

  const { error } = d.id
    ? await supabase
        .from("important_people")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("important_people").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/important-people");
  return { ok: true };
}

export async function deleteImportantPersonAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("important_people")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/important-people");
  return { ok: true };
}
