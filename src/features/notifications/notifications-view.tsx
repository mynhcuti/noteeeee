"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Bell,
  BellRing,
  CheckCheck,
  Loader2,
  Plus,
  RefreshCw,
  Settings,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  DeliveryLogRecord,
  NotificationPreferencesRecord,
  NotificationRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  createCustomReminderAction,
  dismissNotificationAction,
  markAllNotificationsReadAction,
  markNotificationReadAction,
  saveNotificationPreferencesAction,
  triggerManualReminderScanAction,
} from "./actions";
import { formatLocalizedDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  PageHeader,
  PaperNoteCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationsView({
  profiles,
  activeProfileId,
  notifications,
  prefs,
  deliveryLogs,
  channelReadiness,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  notifications: NotificationRecord[];
  prefs: NotificationPreferencesRecord;
  deliveryLogs: DeliveryLogRecord[];
  channelReadiness: {
    emailConfigured: boolean;
    webPushConfigured: boolean;
    vapidPublicKey: string | null;
  };
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [reminderOpen, setReminderOpen] = useState(false);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [remTitle, setRemTitle] = useState("");
  const [remMessage, setRemMessage] = useState("");
  const [remDate, setRemDate] = useState(
    new Date().toISOString().slice(0, 16)
  );

  // Prefs state
  const [inAppEnabled, setInAppEnabled] = useState(prefs.in_app_enabled);
  const [emailEnabled, setEmailEnabled] = useState(prefs.email_enabled);
  const [emailRecipient, setEmailRecipient] = useState(
    prefs.email_recipient ?? ""
  );
  const [webPushEnabled, setWebPushEnabled] = useState(prefs.web_push_enabled);
  const [notifyTime, setNotifyTime] = useState(
    prefs.preferred_notify_time?.slice(0, 5) || "09:00"
  );
  const [timezone, setTimezone] = useState(
    prefs.timezone || "Asia/Ho_Chi_Minh"
  );

  const handleSubscribeBrowserPush = async () => {
    if (!channelReadiness.vapidPublicKey) {
      toast.error(
        locale === "vi"
          ? "Máy chủ chưa cấu hình NEXT_PUBLIC_VAPID_PUBLIC_KEY."
          : "VAPID public key is not configured on the server."
      );
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      toast.error("Trình duyệt không hỗ trợ Web Push.");
      return;
    }
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      const perm = await Notification.requestPermission();
      if (perm !== "granted") {
        toast.error("Quyền thông báo chưa được cấp.");
        return;
      }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(
          channelReadiness.vapidPublicKey
        ),
      });
      const res = await fetch("/api/notifications/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error("Failed to register push subscription");
      setWebPushEnabled(true);
      toast.success(
        locale === "vi"
          ? "Đã đăng ký nhận thông báo đẩy trên thiết bị này!"
          : "Browser push subscription registered!"
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not enable Web Push."
      );
    }
  };

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveNotificationPreferencesAction({
        inAppEnabled,
        emailEnabled,
        emailRecipient,
        webPushEnabled,
        reminderIntervalsDays: prefs.reminder_intervals_days || [0, 1, 7],
        preferredNotifyTime: `${notifyTime}:00`,
        timezone,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi" ? "Đã lưu cài đặt thông báo!" : "Preferences saved!"
      );
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Lời Nhắc Dịu Dàng" : "Notifications & Reminders"}
        title={
          locale === "vi"
            ? "Hộp thư chung"
            : "Notifications, Channels & History"
        }
        subtitle={
          locale === "vi"
            ? "Hỗ trợ thông báo trong ứng dụng, Email và Web Push (hiển thị minh bạch trạng thái cấu hình của từng kênh)."
            : "In-app notifications, Email, and Web Push with idempotent reminder scheduling and delivery logs."
        }
        actions={
          <>
            <Button
              variant="secondary"
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await triggerManualReminderScanAction();
                  toast.success(
                    locale === "vi"
                      ? `Đã quét lịch trình (${res.count} lời nhắc mới).`
                      : `Scanned schedule (${res.count} new notifications).`
                  );
                  router.refresh();
                });
              }}
            >
              <RefreshCw />
              <span>
                {locale === "vi" ? "Quét lời nhắc ngay" : "Check Reminders"}
              </span>
            </Button>
            <Button onClick={() => setReminderOpen(true)}>
              <Plus />
              <span>{locale === "vi" ? "Tạo lời nhắc" : "Custom Reminder"}</span>
            </Button>
          </>
        }
      />

      <Tabs defaultValue="inbox">
        <TabsList>
          <TabsTrigger value="inbox">
            <Bell className="size-4" />
            <span>
              {locale === "vi" ? "Hộp thư" : "Inbox"} ({notifications.length})
            </span>
          </TabsTrigger>
          <TabsTrigger value="settings">
            <Settings className="size-4" />
            <span>{locale === "vi" ? "Kênh & Cấu hình" : "Channel Settings"}</span>
          </TabsTrigger>
          <TabsTrigger value="logs">
            <BellRing className="size-4" />
            <span>
              {locale === "vi" ? "Nhật ký gửi" : "Delivery Logs"} (
              {deliveryLogs.length})
            </span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="inbox" className="flex flex-col gap-4">
          {notifications.some((n) => !n.is_read) && (
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  startTransition(async () => {
                    await markAllNotificationsReadAction();
                    router.refresh();
                  });
                }}
              >
                <CheckCheck />
                <span>
                  {locale === "vi" ? "Đánh dấu đã đọc tất cả" : "Mark all read"}
                </span>
              </Button>
            </div>
          )}

          {notifications.length === 0 ? (
            <ScrapbookEmptyState
              icon={Bell}
              title={
                locale === "vi"
                  ? "Chưa có thông báo mới nào"
                  : "All caught up—no notifications yet"
              }
              description={
                locale === "vi"
                  ? "Nhấn 'Quét lời nhắc ngay' hoặc tạo lịch kỷ niệm để nhận lời nhắc tự động."
                  : "Upcoming anniversaries, tasks, and promises will notify you here."
              }
            />
          ) : (
            <div className="flex flex-col gap-3">
              {notifications.map((n) => (
                <PaperNoteCard
                  key={n.id}
                  paperStyle={n.is_read ? "plain" : "sticky_pink"}
                  className="flex items-start justify-between gap-4 py-4"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{n.event_type==="missing_you"?(locale==="vi"?"Nhớ cậu":"Miss you"):n.event_type==="letter_ready"?(locale==="vi"?"Thư tình":"Letter"):n.event_type}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatLocalizedDate(n.created_at, locale)}
                      </span>
                    </div>
                    <h3 className="font-serif text-base font-semibold">
                      {n.title}
                    </h3>
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                    {n.action_url && (
                      <Link
                        href={n.action_url}
                        className="text-xs font-medium text-primary hover:underline mt-1"
                      >
                        {locale === "vi" ? "Mở chi tiết →" : "Open module →"}
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {!n.is_read && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          startTransition(async () => {
                            await markNotificationReadAction(n.id);
                            router.refresh();
                          });
                        }}
                      >
                        {locale === "vi" ? "Đã đọc" : "Read"}
                      </Button>
                    )}
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      onClick={() => {
                        startTransition(async () => {
                          await dismissNotificationAction(n.id);
                          router.refresh();
                        });
                      }}
                    >
                      <X className="size-3.5" />
                    </Button>
                  </div>
                </PaperNoteCard>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="settings">
          <form
            onSubmit={handleSavePrefs}
            className="scrapbook-card rounded-3xl p-6 flex flex-col gap-4 max-w-2xl"
          >
            <div className="flex items-center justify-between rounded-xl border border-border p-3.5">
              <div>
                <div className="font-medium text-sm">In-App Notifications</div>
                <div className="text-xs text-muted-foreground">
                  {locale === "vi"
                    ? "Luôn sẵn sàng trên bảng thông báo ứng dụng."
                    : "Always available inside 2 bọn mình."}
                </div>
              </div>
              <Switch
                checked={inAppEnabled}
                onCheckedChange={setInAppEnabled}
              />
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-border p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm flex items-center gap-2">
                    <span>Email Notifications</span>
                    <Badge
                      variant={
                        channelReadiness.emailConfigured
                          ? "default"
                          : "secondary"
                      }
                    >
                      {channelReadiness.emailConfigured
                        ? "Configured"
                        : "Requires EMAIL_API_KEY"}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {channelReadiness.emailConfigured
                      ? "Resend email provider is ready."
                      : "Set EMAIL_API_KEY & EMAIL_FROM in .env.local to enable live email delivery."}
                  </div>
                </div>
                <Switch
                  checked={emailEnabled}
                  onCheckedChange={setEmailEnabled}
                />
              </div>
              <Input
                type="email"
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                placeholder="couple@example.com"
              />
            </div>

            <div className="flex flex-col gap-3 rounded-xl border border-border p-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-sm flex items-center gap-2">
                    <span>Web Push Notifications</span>
                    <Badge
                      variant={
                        channelReadiness.webPushConfigured
                          ? "default"
                          : "secondary"
                      }
                    >
                      {channelReadiness.webPushConfigured
                        ? "VAPID Ready"
                        : "Requires VAPID Keys"}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {channelReadiness.webPushConfigured
                      ? "Service worker (/sw.js) & VAPID keys ready."
                      : "Generate VAPID keys (`npx web-push generate-vapid-keys`) in .env.local."}
                  </div>
                </div>
                <Switch
                  checked={webPushEnabled}
                  onCheckedChange={setWebPushEnabled}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={handleSubscribeBrowserPush}
                className="w-fit"
              >
                <BellRing />
                <span>
                  {locale === "vi"
                    ? "Đăng ký trình duyệt này nhận Push"
                    : "Register Browser Push"}
                </span>
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Giờ nhắc ưu tiên" : "Preferred Time"}
                </Label>
                <Input
                  type="time"
                  value={notifyTime}
                  onChange={(e) => setNotifyTime(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Timezone</Label>
                <Input
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                />
              </div>
            </div>

            <Button type="submit" disabled={isPending} className="w-fit">
              {isPending && <Loader2 className="animate-spin" />}
              <span>{locale === "vi" ? "Lưu cấu hình" : "Save Preferences"}</span>
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="logs">
          {deliveryLogs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6">
              {locale === "vi"
                ? "Chưa có nhật ký gửi Email / Push nào."
                : "No external delivery logs recorded yet."}
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {deliveryLogs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-xl border border-border bg-card px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-semibold uppercase mr-2">
                      [{log.channel}]
                    </span>
                    <span>{log.subject}</span>
                    {log.error_message && (
                      <span className="text-destructive ml-2">
                        ({log.error_message})
                      </span>
                    )}
                  </div>
                  <Badge variant="outline">{log.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={reminderOpen} onOpenChange={setReminderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Tạo Lời Nhắc Tùy Chỉnh" : "New Custom Reminder"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Đặt lời nhắc cho một khoảnh khắc hoặc việc quan trọng."
                : "Schedule a custom reminder."}
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startTransition(async () => {
                const res = await createCustomReminderAction({
                  authorProfileId: authorId,
                  title: remTitle,
                  message: remMessage,
                  triggerAtIso: new Date(remDate).toISOString(),
                });
                if (!res.ok) {
                  toast.error(res.error);
                  return;
                }
                toast.success(locale === "vi" ? "Đã tạo lời nhắc!" : "Reminder saved!");
                setReminderOpen(false);
                setRemTitle("");
                setRemMessage("");
                router.refresh();
              });
            }}
            className="flex flex-col gap-4"
          >
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người tạo" : "Created by"}
            />
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
              <Input
                required
                value={remTitle}
                onChange={(e) => setRemTitle(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Thời điểm nhắc *" : "Trigger At *"}</Label>
              <Input
                type="datetime-local"
                required
                value={remDate}
                onChange={(e) => setRemDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Lời nhắn" : "Message"}</Label>
              <Textarea
                rows={2}
                value={remMessage}
                onChange={(e) => setRemMessage(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu lời nhắc" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
