import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireWorkspaceContext } from "@/lib/workspace/server";
import { getNotificationChannelReadiness } from "@/lib/notifications/dispatcher";
import { NotificationsView } from "@/features/notifications/notifications-view";
import type {
  DeliveryLogRecord,
  NotificationPreferencesRecord,
  NotificationRecord,
} from "@/types/database";

export default async function NotificationsPage() {
  const ctx = await requireWorkspaceContext();
  const supabase = await createSupabaseServerClient();
  const wsId = ctx.workspace.id;

  const [{ data: notifs }, { data: prefs }, { data: logs }] = await Promise.all(
    [
      supabase
        .from("notifications")
        .select("*")
        .eq("workspace_id", wsId)
        .eq("is_dismissed", false)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("notification_preferences")
        .select("*")
        .eq("workspace_id", wsId)
        .maybeSingle(),
      supabase
        .from("email_delivery_logs")
        .select("*")
        .eq("workspace_id", wsId)
        .order("created_at", { ascending: false })
        .limit(30),
    ]
  );

  const fallbackPrefs: NotificationPreferencesRecord = (prefs as NotificationPreferencesRecord | null) ?? {
    id: wsId,
    workspace_id: wsId,
    in_app_enabled: true,
    email_enabled: false,
    email_recipient: ctx.user.email,
    web_push_enabled: false,
    reminder_intervals_days: [0, 1, 7],
    preferred_notify_time: "09:00:00",
    timezone: ctx.workspace.timezone,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <NotificationsView
      profiles={ctx.profiles}
      activeProfileId={ctx.activeProfileId}
      notifications={(notifs ?? []) as NotificationRecord[]}
      prefs={fallbackPrefs}
      deliveryLogs={(logs ?? []) as DeliveryLogRecord[]}
      channelReadiness={getNotificationChannelReadiness()}
    />
  );
}
