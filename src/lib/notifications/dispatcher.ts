import * as webpush from "web-push";
import type { SupabaseClient } from "@supabase/supabase-js";
import { calculateDaysUntilEvent } from "@/lib/utils/format";
import type { EventRecord } from "@/types/database";

export function getNotificationChannelReadiness() {
  const emailConfigured = Boolean(
    process.env.EMAIL_API_KEY?.trim() && process.env.EMAIL_FROM?.trim()
  );
  const webPushConfigured = Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim() &&
      process.env.VAPID_SUBJECT?.trim()
  );
  return {
    emailConfigured,
    webPushConfigured,
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || null,
  };
}

async function sendResendEmail(params: {
  to: string;
  subject: string;
  bodyText: string;
}): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  const apiKey = process.env.EMAIL_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    return { ok: false, error: "EMAIL_API_KEY or EMAIL_FROM not configured" };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text: params.bodyText,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as {
      id?: string;
      message?: string;
    };
    if (!res.ok) {
      return { ok: false, error: json.message || `HTTP ${res.status}` };
    }
    return { ok: true, messageId: json.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Email send failed",
    };
  }
}

export async function dispatchWorkspaceNotification(params: {
  supabase: SupabaseClient;
  workspaceId: string;
  eventType: string;
  title: string;
  body: string;
  actionUrl: string;
  idempotencyKey: string;
}): Promise<{ createdNew: boolean }> {
  const { supabase, workspaceId, idempotencyKey } = params;

  const { data: prefs } = await supabase
    .from("notification_preferences")
    .select("*")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  let notificationId: string | null = null;

  if (prefs?.in_app_enabled ?? true) {
    const { data: existing } = await supabase
      .from("notifications")
      .select("id")
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();

    if (existing?.id) {
      return { createdNew: false };
    }

    const { data: inserted, error } = await supabase
      .from("notifications")
      .insert({
        workspace_id: workspaceId,
        event_type: params.eventType,
        title: params.title,
        body: params.body,
        action_url: params.actionUrl,
        idempotency_key: idempotencyKey,
      })
      .select("id")
      .maybeSingle();

    if (error) {
      return { createdNew: false };
    }
    notificationId = (inserted?.id as string | undefined) ?? null;
  }

  const readiness = getNotificationChannelReadiness();

  // Email Delivery
  if (prefs?.email_enabled && prefs.email_recipient) {
    const emailIdem = `email:${idempotencyKey}`;
    if (!readiness.emailConfigured) {
      await supabase.from("email_delivery_logs").upsert(
        {
          workspace_id: workspaceId,
          notification_id: notificationId,
          channel: "email",
          recipient: prefs.email_recipient,
          subject: params.title,
          status: "skipped_unconfigured",
          error_message: "EMAIL_API_KEY / EMAIL_FROM not configured on server.",
          idempotency_key: emailIdem,
        },
        { onConflict: "idempotency_key" }
      );
    } else {
      const sendRes = await sendResendEmail({
        to: prefs.email_recipient as string,
        subject: params.title,
        bodyText: params.body,
      });
      await supabase.from("email_delivery_logs").upsert(
        {
          workspace_id: workspaceId,
          notification_id: notificationId,
          channel: "email",
          recipient: prefs.email_recipient,
          subject: params.title,
          status: sendRes.ok ? "sent" : "failed",
          provider_message_id: sendRes.messageId ?? null,
          error_message: sendRes.error ?? null,
          idempotency_key: emailIdem,
        },
        { onConflict: "idempotency_key" }
      );
    }
  }

  // Web Push Delivery
  if (prefs?.web_push_enabled) {
    const pushIdem = `push:${idempotencyKey}`;
    if (!readiness.webPushConfigured) {
      await supabase.from("email_delivery_logs").upsert(
        {
          workspace_id: workspaceId,
          notification_id: notificationId,
          channel: "web_push",
          subject: params.title,
          status: "skipped_unconfigured",
          error_message: "VAPID keys not configured on server.",
          idempotency_key: pushIdem,
        },
        { onConflict: "idempotency_key" }
      );
    } else {
      webpush.setVapidDetails(
        process.env.VAPID_SUBJECT!.trim(),
        process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!.trim(),
        process.env.VAPID_PRIVATE_KEY!.trim()
      );

      const { data: subs } = await supabase
        .from("push_subscriptions")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("is_active", true);

      for (const sub of subs ?? []) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint as string,
              keys: {
                p256dh: sub.p256dh as string,
                auth: sub.auth_key as string,
              },
            },
            JSON.stringify({
              title: params.title,
              body: params.body,
              url: params.actionUrl,
            })
          );
          await supabase.from("email_delivery_logs").upsert(
            {
              workspace_id: workspaceId,
              notification_id: notificationId,
              channel: "web_push",
              recipient: String(sub.endpoint).slice(0, 60),
              subject: params.title,
              status: "sent",
              idempotency_key: `${pushIdem}:${sub.id}`,
            },
            { onConflict: "idempotency_key" }
          );
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode: number }).statusCode)
              : 0;
          // Handle expired push subscriptions automatically
          if (statusCode === 404 || statusCode === 410) {
            await supabase
              .from("push_subscriptions")
              .update({ is_active: false })
              .eq("id", sub.id);
          }
          await supabase.from("email_delivery_logs").upsert(
            {
              workspace_id: workspaceId,
              notification_id: notificationId,
              channel: "web_push",
              recipient: String(sub.endpoint).slice(0, 60),
              subject: params.title,
              status: "failed",
              error_message:
                err instanceof Error ? err.message : "Push delivery error",
              idempotency_key: `${pushIdem}:${sub.id}`,
            },
            { onConflict: "idempotency_key" }
          );
        }
      }
    }
  }

  return { createdNew: true };
}

/**
 * Scans upcoming events, task deadlines, promises, and custom reminder rules
 * for a workspace and dispatches idempotent notifications.
 */
export async function evaluateWorkspaceReminders(
  supabase: SupabaseClient,
  workspaceId: string
): Promise<number> {
  const { data: prefs } = await supabase
    .from("notification_preferences")
    .select("reminder_intervals_days")
    .eq("workspace_id", workspaceId)
    .maybeSingle();

  const intervals = new Set<number>(
    (prefs?.reminder_intervals_days as number[] | undefined) ?? [0, 1, 7]
  );

  let createdCount = 0;

  const [{ data: events }, { data: tasks }, { data: promises }, { data: rules }] =
    await Promise.all([
      supabase.from("events").select("*").eq("workspace_id", workspaceId),
      supabase
        .from("tasks")
        .select("id, title, due_date, status")
        .eq("workspace_id", workspaceId)
        .in("status", ["pending", "in_progress"])
        .not("due_date", "is", null),
      supabase
        .from("promises")
        .select("id, title, due_date, status, reminder_enabled")
        .eq("workspace_id", workspaceId)
        .in("status", ["not_started", "in_progress"])
        .eq("reminder_enabled", true)
        .not("due_date", "is", null),
      supabase
        .from("reminder_rules")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("is_active", true),
    ]);

  const {data: letters} = await supabase.from("memory_capsules")
    .select("id,unlock_at").eq("workspace_id",workspaceId)
    .eq("is_opened",false).lte("unlock_at",new Date().toISOString());
  for (const letter of letters ?? []) {
    const {data: delivered} = await supabase.from("email_delivery_logs")
      .select("id").eq("workspace_id",workspaceId).eq("status","sent")
      .or(`idempotency_key.eq.email:letter:${letter.id},idempotency_key.like.push:letter:${letter.id}:*`).limit(1);
    if(delivered?.length) continue;
    const result = await dispatchWorkspaceNotification({
      supabase, workspaceId, eventType:"letter_ready",
      title:"Có thư cho hai đứa ♡", body:"Đến giờ mở thư trong hộp thời gian rồi!",
      actionUrl:"/memory-capsules", idempotencyKey:"letter:"+letter.id
    });
    if(result.createdNew) createdCount++;
  }

  for (const ev of (events ?? []) as EventRecord[]) {
    const calc = calculateDaysUntilEvent(ev.local_date, ev.recurrence_rule);
    if (!calc.isPast && intervals.has(calc.daysUntil)) {
      const res = await dispatchWorkspaceNotification({
        supabase,
        workspaceId,
        eventType: ev.category,
        title:
          calc.daysUntil === 0
            ? `Hôm nay: ${ev.title}`
            : `Sắp tới (${calc.daysUntil} ngày): ${ev.title}`,
        body: `Sự kiện "${ev.title}" diễn ra vào ngày ${calc.nextDate}.`,
        actionUrl: "/calendar",
        idempotencyKey: `event:${ev.id}:${calc.nextDate}:d${calc.daysUntil}`,
      });
      if (res.createdNew) createdCount += 1;
    }
  }

  for (const t of tasks ?? []) {
    const calc = calculateDaysUntilEvent(String(t.due_date), "none");
    if (!calc.isPast && intervals.has(calc.daysUntil)) {
      const res = await dispatchWorkspaceNotification({
        supabase,
        workspaceId,
        eventType: "task_deadline",
        title: `Nhắc việc: ${t.title}`,
        body: `Công việc "${t.title}" đến hạn ngày ${t.due_date}.`,
        actionUrl: "/tasks",
        idempotencyKey: `task:${t.id}:${t.due_date}:d${calc.daysUntil}`,
      });
      if (res.createdNew) createdCount += 1;
    }
  }

  for (const p of promises ?? []) {
    const calc = calculateDaysUntilEvent(String(p.due_date), "none");
    if (!calc.isPast && intervals.has(calc.daysUntil)) {
      const res = await dispatchWorkspaceNotification({
        supabase,
        workspaceId,
        eventType: "promise_reminder",
        title: `Nhắc lời hứa dịu dàng: ${p.title}`,
        body: `Lời hứa "${p.title}" có ngày dự định ${p.due_date}.`,
        actionUrl: "/promises",
        idempotencyKey: `promise:${p.id}:${p.due_date}:d${calc.daysUntil}`,
      });
      if (res.createdNew) createdCount += 1;
    }
  }

  const nowMs = Date.now();
  for (const r of rules ?? []) {
    if (
      !r.last_triggered_at &&
      new Date(String(r.trigger_at)).getTime() <= nowMs
    ) {
      const res = await dispatchWorkspaceNotification({
        supabase,
        workspaceId,
        eventType: String(r.event_type),
        title: String(r.title),
        body: String(r.message || r.title),
        actionUrl: "/notifications",
        idempotencyKey: `rule:${r.id}`,
      });
      await supabase
        .from("reminder_rules")
        .update({
          last_triggered_at: new Date().toISOString(),
          is_active: false,
        })
        .eq("id", r.id);
      if (res.createdNew) createdCount += 1;
    }
  }

  return createdCount;
}
