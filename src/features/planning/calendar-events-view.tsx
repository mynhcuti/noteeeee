"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Heart,
  Loader2,
  MapPin,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EventCategory,
  EventRecord,
  RecurrenceRule,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import { deleteEventAction, saveEventAction } from "./actions";
import {
  calculateDaysUntilEvent,
  formatLocalizedDate,
} from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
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
  PageHeader,
  PaperNoteCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";

const EVENT_CATEGORIES: Array<{
  id: EventCategory;
  vi: string;
  en: string;
  color: string;
}> = [
  { id: "anniversary", vi: "Ngày kỷ niệm", en: "Anniversary", color: "#C97895" },
  { id: "birthday", vi: " Sinh nhật", en: "Birthday", color: "#E8A0B5" },
  { id: "date", vi: "Buổi hẹn hò", en: "Date Night", color: "#D98A6C" },
  { id: "trip", vi: "Chuyến đi chơi", en: "Trip", color: "#7B9EAF" },
  { id: "appointment", vi: "Lịch hẹn quan trọng", en: "Appointment", color: "#8C7AA9" },
  { id: "special_occasion", vi: "Dịp lễ đặc biệt", en: "Special Occasion", color: "#C49A45" },
  { id: "custom", vi: "Sự kiện khác", en: "Custom Event", color: "#A38E96" },
];

export function CalendarEventsView({
  profiles,
  activeProfileId,
  events,
  initialMode = "month",
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  events: EventRecord[];
  initialMode?: "month" | "week" | "agenda";
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [viewMode, setViewMode] = useState<"month" | "week" | "agenda">(
    initialMode
  );
  const [cursorDate, setCursorDate] = useState(() => new Date());

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EventRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<EventCategory>("date");
  const [localDate, setLocalDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [startTime, setStartTime] = useState("19:00");
  const [isAllDay, setIsAllDay] = useState(true);
  const [recurrenceRule, setRecurrenceRule] = useState<RecurrenceRule>("none");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [showCountdown, setShowCountdown] = useState(true);

  const openModal = (ev?: EventRecord, dateStr?: string) => {
    if (ev) {
      setEditing(ev);
      setAuthorId(ev.author_profile_id || defaultAuthor);
      setTitle(ev.title);
      setCategory(ev.category);
      setLocalDate(ev.local_date);
      setIsAllDay(ev.is_all_day);
      setRecurrenceRule(ev.recurrence_rule);
      setLocation(ev.location ?? "");
      setDescription(ev.description ?? "");
      setShowCountdown(ev.show_countdown);
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setTitle("");
      setCategory("date");
      setLocalDate(dateStr || new Date().toISOString().slice(0, 10));
      setIsAllDay(true);
      setRecurrenceRule("none");
      setLocation("");
      setDescription("");
      setShowCountdown(true);
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const catColor =
      EVENT_CATEGORIES.find((c) => c.id === category)?.color ?? "#E8A0B5";
    startTransition(async () => {
      const res = await saveEventAction({
        id: editing?.id,
        authorProfileId: authorId,
        title,
        category,
        localDate,
        startTime,
        isAllDay,
        recurrenceRule,
        color: catColor,
        location,
        description,
        showCountdown,
        reminderDaysBefore: [0, 1, 7],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu sự kiện!" : "Event saved!");
      setOpen(false);
      router.refresh();
    });
  };

  const eventsWithCountdown = useMemo(() => {
    return events
      .map((ev) => ({
        event: ev,
        calc: calculateDaysUntilEvent(ev.local_date, ev.recurrence_rule),
      }))
      .sort((a, b) => {
        if (a.calc.isPast !== b.calc.isPast) return a.calc.isPast ? 1 : -1;
        return a.calc.daysUntil - b.calc.daysUntil;
      });
  }, [events]);

  const countdownHighlights = eventsWithCountdown.filter(
    (x) =>
      !x.calc.isPast &&
      (x.event.show_countdown ||
        x.event.category === "anniversary" ||
        x.event.category === "birthday")
  );

  // Month grid cells
  const year = cursorDate.getFullYear();
  const month = cursorDate.getMonth();
  const monthCells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const arr: Array<{ day: number | null; iso?: string }> = [];
    for (let i = 0; i < firstWeekday; i++) arr.push({ day: null });
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      arr.push({ day: d, iso });
    }
    return arr;
  }, [year, month]);

  // Week days
  const weekDays = useMemo(() => {
    const start = new Date(cursorDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }).map((_, i) => {
      const dt = new Date(start);
      dt.setDate(start.getDate() + i);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      return { date: dt, iso };
    });
  }, [cursorDate]);

  const matchesCalendarDay = (ev: EventRecord, cellIso: string) => {
    if (ev.local_date === cellIso) return true;
    if (ev.recurrence_rule === "yearly") {
      return ev.local_date.slice(5) === cellIso.slice(5);
    }
    if (ev.recurrence_rule === "monthly") {
      return ev.local_date.slice(8) === cellIso.slice(8);
    }
    return false;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={
          locale === "vi" ? "Lịch Chung & Đếm Ngược" : "Unified Couple Calendar"
        }
        title={
          locale === "vi"
            ? "Lịch Kỷ Niệm, Sự Kiện & Đếm Ngược"
            : "Calendar, Events & Countdowns"
        }
        subtitle={
          locale === "vi"
            ? "Quản lý sinh nhật, ngày kỷ niệm lặp lại hằng năm, lịch hẹn hò và bộ đếm ngược."
            : "Track birthdays, recurring anniversaries, trips, and date plans across monthly, weekly, and agenda views."
        }
        actions={
          <>
            <div className="flex rounded-xl border border-border bg-card p-1">
              {(["month", "week", "agenda"] as const).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={viewMode === m ? "secondary" : "ghost"}
                  onClick={() => setViewMode(m)}
                >
                  {m === "month"
                    ? locale === "vi"
                      ? "Tháng"
                      : "Month"
                    : m === "week"
                      ? locale === "vi"
                        ? "Tuần"
                        : "Week"
                      : locale === "vi"
                        ? "Danh sách"
                        : "Agenda"}
                </Button>
              ))}
            </div>
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm sự kiện" : "New Event"}</span>
            </Button>
          </>
        }
      />

      {/* Countdown Cards Strip */}
      {countdownHighlights.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {countdownHighlights.slice(0, 4).map(({ event, calc }) => (
            <PaperNoteCard
              key={event.id}
              paperStyle="sticky_pink"
              className="flex flex-col justify-between gap-2"
            >
              <div className="flex items-center justify-between text-xs text-primary font-semibold">
                <span className="inline-flex items-center gap-1">
                  <Heart className="size-3.5 fill-current" />
                  {event.category}
                </span>
                {event.recurrence_rule !== "none" && (
                  <Repeat className="size-3.5" />
                )}
              </div>
              <div className="font-serif text-lg font-semibold truncate">
                {event.title}
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="font-serif text-3xl font-bold text-primary">
                  {calc.daysUntil}
                  <span className="text-xs font-normal text-muted-foreground ml-1">
                    {locale === "vi" ? "ngày" : "days"}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">
                  {formatLocalizedDate(calc.nextDate, locale)}
                </span>
              </div>
            </PaperNoteCard>
          ))}
        </div>
      )}

      {viewMode === "month" && (
        <div className="scrapbook-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-semibold">
              {new Intl.DateTimeFormat(locale === "vi" ? "vi-VN" : "en-US", {
                month: "long",
                year: "numeric",
              }).format(cursorDate)}
            </h2>
            <div className="flex items-center gap-1.5">
              <Button
                size="icon"
                variant="outline"
                onClick={() => setCursorDate(new Date(year, month - 1, 1))}
              >
                <ChevronLeft />
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setCursorDate(new Date())}
              >
                {locale === "vi" ? "Hôm nay" : "Today"}
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => setCursorDate(new Date(year, month + 1, 1))}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-muted-foreground mb-2">
            {(locale === "vi"
              ? ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]
              : ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
            ).map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((c, idx) => {
              if (!c.day || !c.iso) {
                return <div key={idx} className="h-24 rounded-xl bg-muted/20" />;
              }
              const dayEvents = events.filter((ev) =>
                matchesCalendarDay(ev, c.iso!)
              );
              return (
                <div
                  key={c.iso}
                  onClick={() =>
                    dayEvents[0]
                      ? openModal(dayEvents[0])
                      : openModal(undefined, c.iso)
                  }
                  className="h-24 sm:h-28 rounded-xl border border-border bg-card p-1.5 sm:p-2 flex flex-col justify-between hover:border-primary cursor-pointer overflow-hidden"
                >
                  <span className="text-xs font-semibold">{c.day}</span>
                  <div className="flex flex-col gap-1">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <span
                        key={ev.id}
                        style={{ borderLeftColor: ev.color }}
                        className="truncate rounded-md bg-secondary/80 border-l-3 px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                      >
                        {ev.title}
                      </span>
                    ))}
                    {dayEvents.length > 2 && (
                      <span className="text-[10px] text-muted-foreground">
                        +{dayEvents.length - 2}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === "week" && (
        <div className="scrapbook-card rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif text-xl font-semibold">
              {formatLocalizedDate(weekDays[0]?.iso, locale)} –{" "}
              {formatLocalizedDate(weekDays[6]?.iso, locale)}
            </h2>
            <div className="flex items-center gap-1.5">
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  const d = new Date(cursorDate);
                  d.setDate(d.getDate() - 7);
                  setCursorDate(d);
                }}
              >
                <ChevronLeft />
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={() => {
                  const d = new Date(cursorDate);
                  d.setDate(d.getDate() + 7);
                  setCursorDate(d);
                }}
              >
                <ChevronRight />
              </Button>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-7">
            {weekDays.map((wd) => {
              const dayEvents = events.filter((ev) =>
                matchesCalendarDay(ev, wd.iso)
              );
              return (
                <div
                  key={wd.iso}
                  className="min-h-40 rounded-2xl border border-border bg-card p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between border-b border-border/60 pb-1.5">
                    <span className="text-xs font-semibold">
                      {formatLocalizedDate(wd.iso, locale, {
                        weekday: "short",
                        day: "2-digit",
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => openModal(undefined, wd.iso)}
                      className="text-xs text-primary hover:underline cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                  {dayEvents.map((ev) => (
                    <div
                      key={ev.id}
                      onClick={() => openModal(ev)}
                      className="rounded-xl bg-secondary/70 p-2 text-xs font-medium cursor-pointer"
                    >
                      {ev.title}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === "agenda" && (
        <div className="flex flex-col gap-3">
          {eventsWithCountdown.length === 0 ? (
            <ScrapbookEmptyState
              icon={CalendarDays}
              title={
                locale === "vi"
                  ? "Chưa có sự kiện nào trong lịch"
                  : "No events scheduled yet"
              }
              description={
                locale === "vi"
                  ? "Tạo sinh nhật, ngày kỷ niệm, buổi hẹn hò hoặc chuyến du lịch sắp tới."
                  : "Create birthdays, anniversaries, dates, or trips."
              }
              action={
                <Button onClick={() => openModal()}>
                  <Plus />
                  <span>{locale === "vi" ? "Tạo sự kiện" : "Add Event"}</span>
                </Button>
              }
            />
          ) : (
            eventsWithCountdown.map(({ event, calc }) => (
              <PaperNoteCard
                key={event.id}
                paperStyle="plain"
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary">{event.category}</Badge>
                    <span className="text-xs font-semibold text-primary">
                      {formatLocalizedDate(calc.nextDate, locale)}
                    </span>
                    {event.recurrence_rule !== "none" && (
                      <Badge variant="cream">
                        <Repeat className="size-3" />
                        {event.recurrence_rule}
                      </Badge>
                    )}
                    {!calc.isPast && (
                      <Badge variant="outline">
                        <Clock className="size-3" />
                        {calc.daysUntil === 0
                          ? "Today"
                          : `in ${calc.daysUntil}d`}
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-serif text-lg font-semibold text-foreground">
                    {event.title}
                  </h3>
                  {event.location && (
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <MapPin className="size-3" />
                      {event.location}
                    </span>
                  )}
                  {event.description && (
                    <p className="text-sm text-muted-foreground">
                      {event.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <AuthorBadge
                    profileId={event.author_profile_id}
                    profiles={profiles}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => openModal(event)}
                  >
                    <Edit3 className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => {
                      startTransition(async () => {
                        await deleteEventAction(event.id);
                        router.refresh();
                      });
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </PaperNoteCard>
            ))
          )}
        </div>
      )}

      {/* Event Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa sự kiện"
                  : "Edit Event"
                : locale === "vi"
                  ? "Tạo sự kiện / Ngày kỷ niệm"
                  : "Create Event"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Sự kiện lặp lại sẽ giữ đúng ngày dương lịch địa phương mỗi tháng/năm."
                : "Recurring events preserve their intended local calendar date."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người tạo" : "Created by"}
            />

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tên sự kiện *" : "Title *"}</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Phân loại" : "Category"}</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  {EVENT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {locale === "vi" ? c.vi : c.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Lặp lại" : "Recurrence"}</Label>
                <select
                  value={recurrenceRule}
                  onChange={(e) =>
                    setRecurrenceRule(e.target.value as RecurrenceRule)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="none">
                    {locale === "vi" ? "Không lặp lại" : "One-time"}
                  </option>
                  <option value="yearly">
                    {locale === "vi" ? "Hằng năm" : "Yearly"}
                  </option>
                  <option value="monthly">
                    {locale === "vi" ? "Hằng tháng" : "Monthly"}
                  </option>
                  <option value="weekly">
                    {locale === "vi" ? "Hằng tuần" : "Weekly"}
                  </option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày *" : "Date *"}</Label>
                <Input
                  type="date"
                  required
                  value={localDate}
                  onChange={(e) => setLocalDate(e.target.value)}
                />
              </div>
              {!isAllDay && (
                <div className="flex flex-col gap-1.5">
                  <Label>{locale === "vi" ? "Giờ bắt đầu" : "Start Time"}</Label>
                  <Input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Địa điểm" : "Location"}</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Ghi chú" : "Description"}</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5">
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch checked={isAllDay} onCheckedChange={setIsAllDay} />
                <span>{locale === "vi" ? "Cả ngày" : "All-day"}</span>
              </label>
              <label className="flex items-center gap-2 text-xs font-medium">
                <Switch
                  checked={showCountdown}
                  onCheckedChange={setShowCountdown}
                />
                <span>
                  {locale === "vi" ? "Hiển thị thẻ đếm ngược" : "Show Countdown"}
                </span>
              </label>
            </div>

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu sự kiện" : "Save Event"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
