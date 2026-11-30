"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight,
  BookOpen,
  CalendarHeart,
  CheckSquare,
  Gift,
  Handshake,
  Heart,
  Loader2,
  MapPin,
  NotebookPen,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import type {
  AppSettings,
  EventRecord,
  GiftWishlistRecord,
  JournalEntryRecord,
  MemoryRecord,
  PlaceRecord,
  PromiseRecord,
  RelationshipProfile,
  SupportedLocale,
  TaskRecord,
  Workspace,
} from "@/types/database";
import {
  calculateDaysUntilEvent,
  calculateRelationshipDuration,
  formatCurrency,
  formatLocalizedDate,
} from "@/lib/utils/format";
import { saveNoteAction } from "@/features/notes/actions";
import { updateHiddenWidgetsAction } from "./actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/primitives";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AuthorBadge,
  PaperNoteCard,
  PolaroidCard,
  ProfileAttributionSelect,
  WashiTape,
} from "@/components/scrapbook/primitives";

const WIDGET_KEYS = [
  { id: "countdown", vi: "Đếm ngược & Ngày đặc biệt", en: "Love Countdown & Important Dates" },
  { id: "memories", vi: "Kỷ niệm Polaroid gần đây", en: "Recent Memories" },
  { id: "journal", vi: "Nhật ký mới viết", en: "Recent Journal Entries" },
  { id: "quick_note", vi: "Ghi chú nhanh", en: "Quick Note" },
  { id: "planning", vi: "Sự kiện, Việc cần làm & Lời hứa", en: "Events, Tasks & Promises" },
  { id: "gifts_places", vi: "Wishlist quà tặng & Nơi muốn đến", en: "Wishlist & Saved Places" },
  { id: "monthly_summary", vi: "Hoạt động trong tháng & AI", en: "Monthly Activity & AI Shortcut" },
];

export interface DashboardDataProps {
  workspace: Workspace;
  profiles: RelationshipProfile[];
  settings: AppSettings;
  activeProfileId: string | null;
  events: EventRecord[];
  memories: MemoryRecord[];
  journals: JournalEntryRecord[];
  tasks: TaskRecord[];
  promises: PromiseRecord[];
  wishlist: GiftWishlistRecord[];
  places: PlaceRecord[];
  monthlyCounts: {
    memoriesThisMonth: number;
    journalsThisMonth: number;
    notesThisMonth: number;
    photosThisMonth: number;
  };
}

export function DashboardView({
  workspace,
  profiles,
  settings,
  activeProfileId,
  events,
  memories,
  journals,
  tasks,
  promises,
  wishlist,
  places,
  monthlyCounts,
}: DashboardDataProps) {
  const t = useTranslations("dashboard");
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  // Quick Note form
  const [noteAuthor, setNoteAuthor] = useState(defaultAuthor);
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  // Widget Customizer
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [hiddenWidgets, setHiddenWidgets] = useState<string[]>(
    settings.hidden_widgets ?? []
  );

  const isVisible = (id: string) => !hiddenWidgets.includes(id);

  const duration = calculateRelationshipDuration(
    workspace.relationship_start_date
  );

  // Compute upcoming events & countdowns sorted by daysUntil >= 0
  const upcomingWithDays = events
    .map((ev) => ({
      event: ev,
      calc: calculateDaysUntilEvent(ev.local_date, ev.recurrence_rule),
    }))
    .filter((item) => !item.calc.isPast && item.calc.daysUntil >= 0)
    .sort((a, b) => a.calc.daysUntil - b.calc.daysUntil);

  const primaryCountdown =
    upcomingWithDays.find(
      (u) =>
        u.event.show_countdown ||
        u.event.category === "anniversary" ||
        u.event.category === "birthday"
    ) ?? upcomingWithDays[0];

  const coupleNames = profiles
    .map((p) => p.nickname || p.display_name)
    .join(" & ");

  const handleQuickNote = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveNoteAction({
        authorProfileId: noteAuthor,
        title: noteTitle,
        content: noteContent,
        categoryName: "Quick Note",
        paperStyle: "sticky_pink",
        tags: [],
        isPinned: false,
        isFavorite: false,
        isLocked: false,
        newAttachments: [],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi"
          ? "Đã dán ghi chú nhanh vào sổ!"
          : "Quick note pinned to your scrapbook!"
      );
      setNoteTitle("");
      setNoteContent("");
      router.refresh();
    });
  };

  const handleSaveWidgetPrefs = () => {
    startTransition(async () => {
      const res = await updateHiddenWidgetsAction(hiddenWidgets);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi" ? "Đã lưu bố cục bảng!" : "Dashboard layout saved!"
      );
      setCustomizerOpen(false);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-6">
      {/* 1, 2, 3: Welcome + Couple Profile Summary + Relationship Duration */}
      <section className="relative scrapbook-card rounded-3xl p-6 sm:p-8 overflow-hidden">
        <WashiTape
          variant="pink"
          tilt="left"
          className="absolute -top-2.5 left-10 w-28"
        />

        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {profiles.map((p) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-secondary/70 px-3 py-1 text-xs font-medium"
                >
                  <span
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: p.profile_color }}
                  />
                  <span>{p.display_name}</span>
                  {p.nickname && (
                    <span className="text-muted-foreground">({p.nickname})</span>
                  )}
                </span>
              ))}
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl font-semibold text-foreground mt-1">
              {t("greeting", { names: coupleNames })}
            </h1>
            <p className="font-hand text-lg text-muted-foreground">
              {workspace.tagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {duration ? (
              <div className="rounded-2xl border border-primary-pink/50 bg-secondary/80 px-5 py-4 text-center shadow-2xs">
                <div className="text-xs font-medium text-muted-foreground">
                  {t("togetherFor")}
                </div>
                <div className="font-serif text-3xl font-bold text-primary mt-0.5">
                  {duration.totalDays.toLocaleString()}{" "}
                  <span className="text-base font-normal text-foreground">
                    {t("days")}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {duration.years} {t("years")} · {duration.months}{" "}
                  {t("months")} · {duration.days} {t("days")}
                </div>
              </div>
            ) : (
              <Link
                href="/profile"
                className="rounded-2xl border border-dashed border-border bg-cream/60 px-4 py-3 text-xs text-muted-foreground hover:border-primary max-w-xs"
              >
                {t("setStartDateHint")}
              </Link>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setCustomizerOpen(true)}
            >
              <SlidersHorizontal />
              <span>{t("customizeWidgets")}</span>
            </Button>
          </div>
        </div>
      </section>

      {/* 4 & 5: Love Countdown + Upcoming Important Dates */}
      {isVisible("countdown") && (
        <section className="grid gap-4 lg:grid-cols-3">
          <PaperNoteCard
            paperStyle="sticky_pink"
            className="flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Heart className="size-4 fill-current" />
                {t("loveCountdown")}
              </span>
              <Link
                href="/calendar"
                className="text-xs text-primary hover:underline"
              >
                {locale === "vi" ? "Mở lịch" : "Calendar"}
              </Link>
            </div>

            {primaryCountdown ? (
              <div className="py-2">
                <div className="font-serif text-xl font-semibold text-foreground">
                  {primaryCountdown.event.title}
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-serif text-4xl font-bold text-primary">
                    {primaryCountdown.calc.daysUntil}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {primaryCountdown.calc.daysUntil === 0
                      ? locale === "vi"
                        ? "là hôm nay! ♥"
                        : "is today! ♥"
                      : locale === "vi"
                        ? "ngày nữa"
                        : "days left"}
                  </span>
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  {formatLocalizedDate(primaryCountdown.calc.nextDate, locale)}
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4">
                {locale === "vi"
                  ? "Chưa có ngày kỷ niệm hay sinh nhật nào được thêm."
                  : "No upcoming countdown dates added yet."}
              </p>
            )}
          </PaperNoteCard>

          <PaperNoteCard paperStyle="plain" className="lg:col-span-2">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
                <CalendarHeart className="size-4 text-primary" />
                {t("upcomingDates")} & {t("upcomingEvents")}
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/events">
                  <span>{locale === "vi" ? "Tất cả" : "View all"}</span>
                  <ArrowRight />
                </Link>
              </Button>
            </div>

            {upcomingWithDays.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                {locale === "vi"
                  ? "Chưa có lịch hẹn hoặc ngày quan trọng sắp tới. Hãy thêm sự kiện đầu tiên trong mục Lịch."
                  : "No upcoming events yet. Add birthdays, anniversaries, or dates in Calendar."}
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {upcomingWithDays.slice(0, 4).map(({ event, calc }) => (
                  <div
                    key={event.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/35 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">
                        {event.title}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {formatLocalizedDate(calc.nextDate, locale)}
                      </div>
                    </div>
                    <Badge variant="cream">
                      {calc.daysUntil === 0 ? "Today" : `${calc.daysUntil}d`}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </PaperNoteCard>
        </section>
      )}

      {/* 14 & 15: AI Assistant Shortcut + Monthly Activity Summary */}
      {isVisible("monthly_summary") && (
        <section className="grid gap-4 lg:grid-cols-3">
          <div className="scrapbook-card rounded-2xl p-5 bg-gradient-to-br from-secondary/90 via-card to-cream/70 flex flex-col justify-between gap-3 lg:col-span-2">
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
                <Sparkles className="size-5" />
              </div>
              <div>
                <h2 className="font-serif text-xl font-semibold text-foreground">
                  {t("aiShortcut")}
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {t("aiShortcutDesc")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button size="sm" asChild>
                <Link href="/ai-assistant">
                  <Sparkles />
                  <span>
                    {locale === "vi"
                      ? "Trò chuyện cùng Trợ lý AI"
                      : "Open AI Assistant"}
                  </span>
                </Link>
              </Button>
              <Button size="sm" variant="outline" asChild>
                <Link href="/preferences">
                  <span>
                    {locale === "vi" ? "Xem Sở thích" : "Browse Preferences"}
                  </span>
                </Link>
              </Button>
            </div>
          </div>

          <PaperNoteCard paperStyle="sticky_cream" className="bg-cream/65">
            <h2 className="font-serif text-lg font-semibold mb-3">
              {t("monthlySummary")}
            </h2>
            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div className="rounded-xl bg-card/85 p-2.5 border border-border">
                <div className="font-serif text-2xl font-bold text-primary">
                  {monthlyCounts.memoriesThisMonth}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {locale === "vi" ? "Kỷ niệm tháng này" : "Memories"}
                </div>
              </div>
              <div className="rounded-xl bg-card/85 p-2.5 border border-border">
                <div className="font-serif text-2xl font-bold text-primary">
                  {monthlyCounts.journalsThisMonth}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {locale === "vi" ? "Trang nhật ký" : "Journal pages"}
                </div>
              </div>
              <div className="rounded-xl bg-card/85 p-2.5 border border-border">
                <div className="font-serif text-2xl font-bold text-primary">
                  {monthlyCounts.photosThisMonth}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {locale === "vi" ? "Ảnh tải lên" : "Photos"}
                </div>
              </div>
              <div className="rounded-xl bg-card/85 p-2.5 border border-border">
                <div className="font-serif text-2xl font-bold text-primary">
                  {monthlyCounts.notesThisMonth}
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {locale === "vi" ? "Ghi chú mới" : "Notes"}
                </div>
              </div>
            </div>
          </PaperNoteCard>
        </section>
      )}

      {/* 6: Recent Memories Polaroids */}
      {isVisible("memories") && (
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-foreground">
              {t("recentMemories")}
            </h2>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/albums">
                <span>{locale === "vi" ? "Mở Album" : "Open Albums"}</span>
                <ArrowRight />
              </Link>
            </Button>
          </div>

          {memories.length === 0 ? (
            <PaperNoteCard paperStyle="plain" className="text-sm text-muted-foreground">
              {locale === "vi"
                ? "Chưa có kỷ niệm nổi bật nào. Hãy thêm ảnh và câu chuyện trong mục Album ảnh."
                : "No highlight memories recorded yet. Visit Photo Albums to add your first memory."}
            </PaperNoteCard>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {memories.slice(0, 4).map((m, idx) => (
                <PolaroidCard
                  key={m.id}
                  imageUrl={m.cover_image_url}
                  alt={m.title}
                  caption={m.title}
                  dateLabel={formatLocalizedDate(m.memory_date, locale)}
                  tilt={idx % 2 === 0 ? "left" : "right"}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 7 & 13: Recent Journal Entries + Quick Note Creation */}
      {(isVisible("journal") || isVisible("quick_note")) && (
        <section className="grid gap-5 lg:grid-cols-5">
          {isVisible("journal") && (
            <PaperNoteCard paperStyle="lined" className="lg:col-span-3">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
                  <BookOpen className="size-4 text-primary" />
                  {t("recentJournal")}
                </h2>
                <Button variant="ghost" size="sm" asChild>
                  <Link href="/journal">
                    <span>{locale === "vi" ? "Xem nhật ký" : "Open Journal"}</span>
                    <ArrowRight />
                  </Link>
                </Button>
              </div>
              {journals.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  {locale === "vi"
                    ? "Chưa có trang nhật ký nào được viết."
                    : "No journal entries written yet."}
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {journals.slice(0, 3).map((j) => (
                    <div
                      key={j.id}
                      className="rounded-xl border border-border bg-card/90 p-3.5"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className="text-xs font-medium text-primary">
                          {formatLocalizedDate(j.entry_date, locale)}
                        </span>
                        <AuthorBadge
                          profileId={j.author_profile_id}
                          profiles={profiles}
                        />
                      </div>
                      <h3 className="font-serif font-semibold text-foreground">
                        {j.title}
                      </h3>
                      <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                        {j.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </PaperNoteCard>
          )}

          {isVisible("quick_note") && (
            <PaperNoteCard paperStyle="sticky_pink" className="lg:col-span-2">
              <h2 className="font-serif text-lg font-semibold flex items-center gap-2 mb-3">
                <NotebookPen className="size-4 text-primary" />
                {t("quickNote")}
              </h2>
              <form onSubmit={handleQuickNote} className="flex flex-col gap-3">
                <ProfileAttributionSelect
                  profiles={profiles}
                  value={noteAuthor}
                  onChange={setNoteAuthor}
                  label={locale === "vi" ? "Người ghi" : "Author"}
                />
                <Input
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder={
                    locale === "vi" ? "Tiêu đề ngắn..." : "Quick note title..."
                  }
                />
                <Textarea
                  required
                  rows={3}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  placeholder={
                    locale === "vi"
                      ? "Điều vừa chợt nhớ ra..."
                      : "Jot something sweet or important..."
                  }
                />
                <Button type="submit" size="sm" disabled={isPending}>
                  {isPending && <Loader2 className="animate-spin" />}
                  <span>
                    {locale === "vi" ? "Dán vào Sổ ghi chú" : "Save Quick Note"}
                  </span>
                </Button>
              </form>
            </PaperNoteCard>
          )}
        </section>
      )}

      {/* 9 & 10: Pending Tasks + Active Promises */}
      {isVisible("planning") && (
        <section className="grid gap-5 md:grid-cols-2">
          <PaperNoteCard paperStyle="plain">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
                <CheckSquare className="size-4 text-primary" />
                {t("pendingTasks")}
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/tasks">
                  <span>{locale === "vi" ? "Mở việc cần làm" : "Tasks"}</span>
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            {tasks.length === 0 ? (
              <p className="text-sm text-muted-foreground py-3">
                {locale === "vi"
                  ? "Không có công việc nào đang chờ xử lý."
                  : "No pending tasks."}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {tasks.slice(0, 4).map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/30 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">{task.title}</span>
                    <Badge variant="outline">{task.priority}</Badge>
                  </div>
                ))}
              </div>
            )}
          </PaperNoteCard>

          <PaperNoteCard paperStyle="sticky_cream">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
                <Handshake className="size-4 text-primary" />
                {t("activePromises")}
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/promises">
                  <span>{locale === "vi" ? "Lời hứa" : "Promises"}</span>
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            {promises.length === 0 ? (
              <p className="text-sm text-muted-foreground py-3">
                {locale === "vi"
                  ? "Chưa có lời hứa nào đang theo dõi."
                  : "No active promises recorded yet."}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {promises.slice(0, 4).map((pr) => (
                  <div
                    key={pr.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-card/85 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">{pr.title}</span>
                    <Badge variant="secondary">{pr.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </PaperNoteCard>
        </section>
      )}

      {/* 11 & 12: Gift Wishlist Highlights + Saved Places */}
      {isVisible("gifts_places") && (
        <section className="grid gap-5 md:grid-cols-2">
          <PaperNoteCard paperStyle="plain">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
                <Gift className="size-4 text-primary" />
                {t("wishlistHighlights")}
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/gifts">
                  <span>{locale === "vi" ? "Quà tặng" : "Gifts"}</span>
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            {wishlist.length === 0 ? (
              <p className="text-sm text-muted-foreground py-3">
                {locale === "vi"
                  ? "Wishlist quà tặng đang trống."
                  : "No gift wishlist items yet."}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {wishlist.slice(0, 4).map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-secondary/25 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">{w.name}</span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {w.estimated_price
                        ? formatCurrency(w.estimated_price, w.currency, locale)
                        : w.priority}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </PaperNoteCard>

          <PaperNoteCard paperStyle="plain">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-serif text-lg font-semibold flex items-center gap-2">
                <MapPin className="size-4 text-primary" />
                {t("savedPlaces")}
              </h2>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/places">
                  <span>{locale === "vi" ? "Địa điểm" : "Places"}</span>
                  <ArrowRight />
                </Link>
              </Button>
            </div>
            {places.length === 0 ? (
              <p className="text-sm text-muted-foreground py-3">
                {locale === "vi"
                  ? "Chưa lưu quán cà phê hay điểm du lịch nào."
                  : "No saved places yet."}
              </p>
            ) : (
              <div className="flex flex-col gap-2">
                {places.slice(0, 4).map((pl) => (
                  <div
                    key={pl.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-cream/40 px-3 py-2 text-sm"
                  >
                    <span className="truncate font-medium">
                      {pl.name}
                      {pl.city ? ` · ${pl.city}` : ""}
                    </span>
                    <Badge variant="outline">{pl.visit_status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </PaperNoteCard>
        </section>
      )}

      {/* Widget Visibility Customizer */}
      <Dialog open={customizerOpen} onOpenChange={setCustomizerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("customizeWidgets")}</DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Bật hoặc ẩn các khu vực trên Bảng lưu niệm theo sở thích của hai bạn."
                : "Show or hide sections on your shared Scrapbook Dashboard."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            {WIDGET_KEYS.map((wk) => {
              const shown = !hiddenWidgets.includes(wk.id);
              return (
                <div
                  key={wk.id}
                  className="flex items-center justify-between rounded-xl border border-border px-3.5 py-2.5 text-sm"
                >
                  <span>{locale === "vi" ? wk.vi : wk.en}</span>
                  <Switch
                    checked={shown}
                    onCheckedChange={(checked) =>
                      setHiddenWidgets((prev) =>
                        checked
                          ? prev.filter((x) => x !== wk.id)
                          : [...prev, wk.id]
                      )
                    }
                  />
                </div>
              );
            })}
          </div>
          <DialogFooter>
            <Button onClick={handleSaveWidgetPrefs} disabled={isPending}>
              {isPending && <Loader2 className="animate-spin" />}
              <span>{locale === "vi" ? "Lưu bố cục" : "Save Layout"}</span>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
