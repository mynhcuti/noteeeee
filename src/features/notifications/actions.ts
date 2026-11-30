"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { evaluateWorkspaceReminders } from "@/lib/notifications/dispatcher";

export async function markNotificationReadAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllNotificationsReadAction() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("notifications")
    .update({ is_read: true, read_at: new Date().toISOString() })
    .eq("workspace_id", ctx.workspace.id)
    .eq("is_read", false);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function dismissNotificationAction(id: string) {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  await supabase
    .from("notifications")
    .update({ is_dismissed: true, is_read: true })
    .eq("id", id)
    .eq("workspace_id", ctx.workspace.id);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function triggerManualReminderScanAction() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const count = await evaluateWorkspaceReminders(supabase, ctx.workspace.id);
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
  return { ok: true, count };
}

const customReminderSchema = z.object({
  authorProfileId: z.string().uuid(),
  title: z.string().trim().min(1).max(160),
  message: z.string().trim().max(1000).optional(),
  triggerAtIso: z.string().min(10),
});

export async function createCustomReminderAction(
  input: z.infer<typeof customReminderSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = customReminderSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid reminder" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("reminder_rules").insert({
    workspace_id: ctx.workspace.id,
    author_profile_id: d.authorProfileId,
    title: d.title,
    message: d.message || null,
    event_type: "custom",
    trigger_at: new Date(d.triggerAtIso).toISOString(),
    channels: ["in_app", "email", "web_push"],
  });
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notifications");
  return { ok: true };
}

const notifPrefsSchema = z.object({
  inAppEnabled: z.boolean(),
  emailEnabled: z.boolean(),
  emailRecipient: z.string().trim().optional(),
  webPushEnabled: z.boolean(),
  reminderIntervalsDays: z.array(z.number().int().min(0).max(365)).min(1),
  preferredNotifyTime: z.string().trim().default("09:00:00"),
  timezone: z.string().trim().default("Asia/Ho_Chi_Minh"),
});

export async function saveNotificationPreferencesAction(
  input: z.infer<typeof notifPrefsSchema>
) {
  const ctx = await requireWorkspaceContext();
  const parsed = notifPrefsSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Invalid notification preferences" };
  }
  const d = parsed.data;
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("notification_preferences").upsert(
    {
      workspace_id: ctx.workspace.id,
      in_app_enabled: d.inAppEnabled,
      email_enabled: d.emailEnabled,
      email_recipient: d.emailRecipient || null,
      web_push_enabled: d.webPushEnabled,
      reminder_intervals_days: d.reminderIntervalsDays,
      preferred_notify_time: d.preferredNotifyTime,
      timezone: d.timezone,
    },
    { onConflict: "workspace_id" }
  );
  if (error) return { ok: false, error: error.message };
  revalidatePath("/notifications");
  revalidatePath("/settings");
  return { ok: true };
}
