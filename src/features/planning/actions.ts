"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  logWorkspaceActivity,
  requireWorkspaceContext,
} from "@/lib/workspace/server";

const tagsSchema = z.array(z.string().trim().min(1)).default([]);

/* ---------------- MODULE 11: CALENDAR & EVENTS ---------------- */

const eventSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2500).optional(),
  category: z.enum([
    "birthday",
    "anniversary",
    "date",
    "appointment",
    "trip",
    "special_occasion",
    "custom",
  ]),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().trim().optional(),
  isAllDay: z.boolean().default(true),
  recurrenceRule: z.enum(["none", "yearly", "monthly", "weekly"]).default("none"),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).default("#E8A0B5"),
  location: z.string().trim().max(200).optional(),
  showCountdown: z.boolean().default(false),
  reminderDaysBefore: z.array(z.number().int().min(0).max(365)).default([1, 7]),
});

export async function saveEventAction(input: z.infer<typeof eventSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid event" };
  }

  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const timePart =
    !d.isAllDay && d.startTime && /^\d{2}:\d{2}$/.test(d.startTime)
      ? `${d.startTime}:00`
      : "09:00:00";
  const startAtIso = new Date(`${d.localDate}T${timePart}`).toISOString();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    title: d.title,
    description: d.description || null,
    category: d.category,
    local_date: d.localDate,
    start_at: startAtIso,
    is_all_day: d.isAllDay,
    recurrence_rule: d.recurrenceRule,
    color: d.color,
    location: d.location || null,
    show_countdown: d.showCountdown,
    reminder_days_before: d.reminderDaysBefore,
  };

  const { error } = d.id
    ? await supabase
        .from("events")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("events").insert(row);

  if (error) return { ok: false, error: error.message };

  await logWorkspaceActivity({
    workspaceId: ctx.workspace.id,
    authorProfileId: d.authorProfileId,
    entityType: "event",
    action: d.id ? "updated" : "created",
    summary: `${d.id ? "Updated" : "Scheduled"} event: ${d.title}`,
  });

  revalidatePath("/calendar");
  revalidatePath("/events");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deleteEventAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("events")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/calendar");
  revalidatePath("/events");
  revalidatePath("/dashboard");
  return { ok: true };
}

/* ---------------- MODULE 12: TO-DO LIST ---------------- */

const taskSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  assignedProfileId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(2000).optional(),
  status: z.enum(["pending", "in_progress", "completed", "cancelled"]),
  priority: z.enum(["low", "medium", "high"]),
  category: z.string().trim().min(1).max(60).default("general"),
  dueDate: z.string().trim().optional(),
  tags: tagsSchema,
});

export async function saveTaskAction(input: z.infer<typeof taskSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid task" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    assigned_profile_id: d.assignedProfileId ?? null,
    title: d.title,
    description: d.description || null,
    status: d.status,
    priority: d.priority,
    category: d.category,
    due_date: d.dueDate || null,
    completed_at: d.status === "completed" ? new Date().toISOString() : null,
    tags: d.tags,
  };

  const { error } = d.id
    ? await supabase
        .from("tasks")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("tasks").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function updateTaskStatusAction(
  taskId: string,
  status: "pending" | "in_progress" | "completed" | "cancelled"
) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("tasks")
    .update({
      status,
      completed_at: status === "completed" ? new Date().toISOString() : null,
    })
    .eq("id", taskId)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function deleteTaskAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { ok: true };
}

/* ---------------- MODULE 14: PLACES TO VISIT ---------------- */

const placeSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  name: z.string().trim().min(1).max(150),
  address: z.string().trim().max(250).optional(),
  city: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  description: z.string().trim().max(1500).optional(),
  category: z.string().trim().min(1).max(60).default("cafe"),
  estimatedBudget: z.number().nonnegative().nullable().optional(),
  websiteUrl: z.string().trim().optional(),
  photoUrls: z.array(z.string()).default([]),
  notes: z.string().trim().max(1500).optional(),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  visitStatus: z.enum(["wishlist", "planned", "visited"]).default("wishlist"),
  visitDate: z.string().trim().optional(),
  relatedMemoryId: z.string().uuid().nullable().optional(),
});

export async function savePlaceAction(input: z.infer<typeof placeSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = placeSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid place" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    name: d.name,
    address: d.address || null,
    city: d.city || null,
    country: d.country || null,
    latitude: d.latitude ?? null,
    longitude: d.longitude ?? null,
    description: d.description || null,
    category: d.category,
    estimated_budget: d.estimatedBudget ?? null,
    currency: ctx.workspace.default_currency,
    website_url: d.websiteUrl || null,
    photo_urls: d.photoUrls,
    notes: d.notes || null,
    priority: d.priority,
    visit_status: d.visitStatus,
    visit_date: d.visitDate || null,
    related_memory_id: d.relatedMemoryId ?? null,
  };

  const { error } = d.id
    ? await supabase
        .from("places")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("places").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/places");
  revalidatePath("/dashboard");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function deletePlaceAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("places")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/places");
  return { ok: true };
}

/* ---------------- MODULE 15: PROMISES TRACKER ---------------- */

const promiseSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  promiserProfileId: z.string().uuid().nullable().optional(),
  recipientProfileId: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(2000).optional(),
  dueDate: z.string().trim().optional(),
  status: z.enum([
    "not_started",
    "in_progress",
    "completed",
    "postponed",
    "cancelled",
  ]),
  completedDate: z.string().trim().optional(),
  relatedEventId: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(1500).optional(),
});

export async function savePromiseAction(input: z.infer<typeof promiseSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = promiseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Invalid promise",
    };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    promiser_profile_id: d.promiserProfileId ?? d.authorProfileId,
    recipient_profile_id: d.recipientProfileId ?? null,
    title: d.title,
    description: d.description || null,
    due_date: d.dueDate || null,
    status: d.status,
    completed_date:
      d.status === "completed"
        ? d.completedDate || new Date().toISOString().slice(0, 10)
        : null,
    related_event_id: d.relatedEventId ?? null,
    notes: d.notes || null,
  };

  const { error } = d.id
    ? await supabase
        .from("promises")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("promises").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/promises");
  revalidatePath("/dashboard");
  return { ok: true };
}

export async function deletePromiseAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("promises")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/promises");
  return { ok: true };
}

/* ---------------- MODULE 16: COUPLE BUCKET LIST ---------------- */

const bucketSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(1500).optional(),
  category: z.string().trim().min(1).max(60).default("travel"),
  priority: z.enum(["low", "medium", "high"]).default("medium"),
  targetDate: z.string().trim().optional(),
  imageUrls: z.array(z.string()).default([]),
  isCompleted: z.boolean().default(false),
  completedDate: z.string().trim().optional(),
  relatedMemoryId: z.string().uuid().nullable().optional(),
});

export async function saveBucketItemAction(
  input: z.infer<typeof bucketSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = bucketSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid goal" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    title: d.title,
    description: d.description || null,
    category: d.category,
    priority: d.priority,
    target_date: d.targetDate || null,
    image_urls: d.imageUrls,
    is_completed: d.isCompleted,
    completed_date: d.isCompleted
      ? d.completedDate || new Date().toISOString().slice(0, 10)
      : null,
    related_memory_id: d.relatedMemoryId ?? null,
  };

  const { error } = d.id
    ? await supabase
        .from("bucket_list_items")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("bucket_list_items").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/bucket-list");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function toggleBucketCompletedAction(
  id: string,
  isCompleted: boolean
) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("bucket_list_items")
    .update({
      is_completed: isCompleted,
      completed_date: isCompleted
        ? new Date().toISOString().slice(0, 10)
        : null,
    })
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/bucket-list");
  revalidatePath("/statistics");
  return { ok: true };
}

export async function deleteBucketItemAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("bucket_list_items")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/bucket-list");
  return { ok: true };
}

/* ---------------- MODULE 18: MOOD & CARE TRACKER ---------------- */

const careSchema = z.object({
  id: z.string().uuid().optional(),
  authorProfileId: z.string().uuid(),
  subjectProfileId: z.string().uuid().nullable().optional(),
  entryType: z.enum([
    "mood_checkin",
    "thing_that_helps",
    "support_preference",
    "happy_activity",
    "avoid_situation",
    "care_reminder",
  ]),
  entryDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  moodLabel: z.string().trim().max(60).optional(),
  title: z.string().trim().min(1).max(160),
  details: z.string().trim().max(2000).optional(),
  reminderFrequency: z.string().trim().max(80).optional(),
});

export async function saveCareEntryAction(input: z.infer<typeof careSchema>) {
  const ctx = await requireWorkspaceContext();
  const parsed = careSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid care entry" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();

  const row = {
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    subject_profile_id: d.subjectProfileId ?? null,
    entry_type: d.entryType,
    entry_date: d.entryDate,
    mood_label: d.moodLabel || null,
    title: d.title,
    details: d.details || null,
    reminder_frequency: d.reminderFrequency || null,
  };

  const { error } = d.id
    ? await supabase
        .from("care_entries")
        .update(row)
        .eq("id", d.id)
        .eq("workspace_id", ctx.workspace.id)
    : await supabase.from("care_entries").insert(row);

  if (error) return { ok: false, error: error.message };
  revalidatePath("/care-tracker");
  return { ok: true };
}

export async function deleteCareEntryAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("care_entries")
    .delete()
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/care-tracker");
  return { ok: true };
}
