"use client";
import { Stickers } from "@/components/scrapbook/stickers";
import { celebrate } from "@/components/scrapbook/celebrate";
import { useQuickCreate } from "@/components/navigation/pocket";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  BookOpen,
  Calendar as CalendarIcon,
  Edit3,
  Heart,
  List,
  Loader2,
  MapPin,
  Plus,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  JournalEntryRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  deleteJournalEntryAction,
  saveJournalEntryAction,
} from "@/features/memories/actions";
import { formatLocalizedDate } from "@/lib/utils/format";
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
  PolaroidCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

const MOOD_OPTIONS = [
  { id: "happy", vi: "Vui vẻ ☀", en: "Happy ☀" },
  { id: "grateful", vi: "Biết ơn ♥", en: "Grateful ♥" },
  { id: "romantic", vi: "Ngọt ngào ✿", en: "Romantic ✿" },
  { id: "peaceful", vi: "Bình yên ~", en: "Peaceful ~" },
  { id: "nostalgic", vi: "Bồi hồi ✦", en: "Nostalgic ✦" },
  { id: "thoughtful", vi: "Suy tư …", en: "Thoughtful …" },
];

export function JournalView({
  profiles,
  activeProfileId,
  entries,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  entries: JournalEntryRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [viewMode, setViewMode] = useState<"timeline" | "calendar">("timeline");
  const [search, setSearch] = useState("");
  const [moodFilter, setMoodFilter] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<JournalEntryRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [entryDate, setEntryDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [mood, setMood] = useState("");
  const [location, setLocation] = useState("");
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);
  const [tags, setTags] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);

  const openModal = (entry?: JournalEntryRecord, prefillDate?: string) => {
    if (entry) {
      setEditing(entry);
      setAuthorId(entry.author_profile_id || defaultAuthor);
      setEntryDate(entry.entry_date);
      setTitle(entry.title);
      setContent(entry.content);
      setMood(entry.mood ?? "");
      setLocation(entry.location ?? "");
      setPhotoUrls(entry.photo_urls ?? []);
      setTags(entry.tags.join(", "));
      setIsFavorite(entry.is_favorite);
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setEntryDate(prefillDate || new Date().toISOString().slice(0, 10));
      setTitle("");
      setContent("");
      setMood("");
      setLocation("");
      setPhotoUrls([]);
      setTags("");
      setIsFavorite(false);
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveJournalEntryAction({
        id: editing?.id,
        authorProfileId: authorId,
        entryDate,
        title,
        content,
        mood: mood || undefined,
        location: location || undefined,
        photoUrls,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        isFavorite,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      celebrate("♥",5);
      toast.success(locale === "vi" ? "Đã lưu trang nhật ký!" : "Journal saved!");
      setOpen(false);
      router.refresh();
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((e) => {
      if (moodFilter !== "all" && e.mood !== moodFilter) return false;
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.content.toLowerCase().includes(q) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [entries, search, moodFilter]);

  // Calendar grid helper
  const calendarDays = useMemo(() => {
    const [y, m] = selectedMonth.split("-").map(Number);
    const firstWeekday = new Date(y, m - 1, 1).getDay();
    const totalDays = new Date(y, m, 0).getDate();
    const cells: Array<{ day: number | null; isoDate?: string }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ day: null });
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ day: d, isoDate: iso });
    }
    return cells;
  }, [selectedMonth]);

  useQuickCreate(() => openModal());

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Nhật ký Chung" : "Couple Journal"}
        title={
          locale === "vi"
            ? "Nhật ký hai đứa"
            : "Our Shared Daily Journal"
        }
        subtitle={
          locale === "vi"
            ? "Viết lại cảm xúc, những buổi hẹn hò và khoảnh khắc thường nhật. Nhãn tâm trạng chỉ là dòng cảm nhận cá nhân tự nguyện."
            : "Write daily reflections and memories together. Mood tags are optional personal expressions, never clinical assessments."
        }
        actions={
          <>
            <div className="flex rounded-xl border border-border bg-card p-1">
              <Button
                size="sm"
                variant={viewMode === "timeline" ? "secondary" : "ghost"}
                onClick={() => setViewMode("timeline")}
              >
                <List />
                <span>{locale === "vi" ? "Dòng nhật ký" : "Timeline"}</span>
              </Button>
              <Button
                size="sm"
                variant={viewMode === "calendar" ? "secondary" : "ghost"}
                onClick={() => setViewMode("calendar")}
              >
                <CalendarIcon />
                <span>{locale === "vi" ? "Lịch tháng" : "Calendar"}</span>
              </Button>
            </div>
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Viết trang mới" : "New Entry"}</span>
            </Button>
          </>
        }
      />

      {viewMode === "timeline" ? (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Tìm trong nhật ký..."
                    : "Search journal entries..."
                }
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant={moodFilter === "all" ? "default" : "outline"}
                onClick={() => setMoodFilter("all")}
              >
                {locale === "vi" ? "Mọi cảm xúc" : "All Moods"}
              </Button>
              {MOOD_OPTIONS.map((m) => (
                <Button
                  key={m.id}
                  size="sm"
                  variant={moodFilter === m.id ? "default" : "outline"}
                  onClick={() => setMoodFilter(m.id)}
                >
                  {locale === "vi" ? m.vi : m.en}
                </Button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <ScrapbookEmptyState
              icon={BookOpen}
              title={
                locale === "vi"
                  ? "Cuốn nhật ký đang chờ trang đầu tiên"
                  : "Your shared diary awaits its first page"
              }
              description={
                locale === "vi"
                  ? "Mỗi trang nhật ký sẽ lưu rõ ngày tháng, ảnh chụp kỷ niệm và người viết."
                  : "Every entry preserves the date, photos, optional mood, and author profile."
              }
              action={
                <Button onClick={() => openModal()}>
                  <Plus />
                  <span>{locale === "vi" ? "Viết trang đầu tiên" : "Write First Entry"}</span>
                </Button>
              }
            />
          ) : (
            <div className="flex flex-col gap-5">
              {filtered.map((entry) => {
                const moodLabel = MOOD_OPTIONS.find(
                  (m) => m.id === entry.mood
                )?.[locale];
                return (
                  <PaperNoteCard
                    key={entry.id}
                    paperStyle="lined"
                    className="p-6 sm:p-8"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground mb-1">
                          <span className="font-semibold text-primary">
                            {formatLocalizedDate(entry.entry_date, locale, {
                              weekday: "long",
                              day: "2-digit",
                              month: "long",
                              year: "numeric",
                            })}
                          </span>
                          {entry.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3" />
                              {entry.location}
                            </span>
                          )}
                          {moodLabel && (
                            <Badge variant="secondary">{moodLabel}</Badge>
                          )}
                          {entry.is_favorite && (
                            <Star className="size-3.5 fill-primary text-primary" />
                          )}
                        </div>
                        <h2 className="font-serif text-xl sm:text-2xl font-semibold text-foreground">
                          {entry.title}
                        </h2>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <AuthorBadge
                          profileId={entry.author_profile_id}
                          profiles={profiles}
                        />
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          onClick={() => openModal(entry)}
                        >
                          <Edit3 className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          onClick={() => {
                            startTransition(async () => {
                              await deleteJournalEntryAction(entry.id);
                              router.refresh();
                            });
                          }}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </div>
                    </div>

                    <p className="text-sm sm:text-base text-foreground/95 whitespace-pre-line leading-8">
                      {entry.content}
                    </p>

                    {entry.photo_urls.length > 0 && (
                      <div className="mt-5 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                        {entry.photo_urls.map((url, idx) => (
                          <PolaroidCard
                            key={url}
                            imageUrl={url}
                            alt={entry.title}
                            tilt={idx % 2 === 0 ? "left" : "right"}
                          />
                        ))}
                      </div>
                    )}

                    {entry.tags.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {entry.tags.map((t) => (
                          <Badge key={t} variant="outline">
                            #{t}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </PaperNoteCard>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Calendar View */
        <div className="scrapbook-card rounded-3xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-serif text-xl font-semibold">
              {locale === "vi" ? "Lịch Nhật ký" : "Journal Calendar"}
            </h3>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-44"
            />
          </div>

          <div className="grid grid-cols-7 gap-2 text-center text-xs font-medium text-muted-foreground mb-2">
            {["CN/Sun", "T2/Mon", "T3/Tue", "T4/Wed", "T5/Thu", "T6/Fri", "T7/Sat"].map(
              (d) => (
                <div key={d}>{d.split("/")[locale === "vi" ? 0 : 1]}</div>
              )
            )}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {calendarDays.map((cell, idx) => {
              if (!cell.day || !cell.isoDate) {
                return <div key={idx} className="h-24 rounded-xl bg-muted/20" />;
              }
              const dayEntries = entries.filter(
                (e) => e.entry_date === cell.isoDate
              );
              return (
                <div
                  key={cell.isoDate}
                  onClick={() =>
                    dayEntries[0]
                      ? openModal(dayEntries[0])
                      : openModal(undefined, cell.isoDate)
                  }
                  className="h-24 rounded-xl border border-border bg-card p-2 flex flex-col justify-between hover:border-primary cursor-pointer transition-colors overflow-hidden"
                >
                  <span className="text-xs font-semibold">{cell.day}</span>
                  <div className="flex flex-col gap-1">
                    {dayEntries.slice(0, 2).map((de) => (
                      <span
                        key={de.id}
                        className="truncate rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-foreground"
                      >
                        {de.title}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Journal Editor Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa trang nhật ký"
                  : "Edit Journal Entry"
                : locale === "vi"
                  ? "Viết trang nhật ký mới"
                  : "Write Journal Entry"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Chọn người viết và ngày kỷ niệm của trang nhật ký này."
                : "Select who is writing this page and attach optional photos."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người viết trang này" : "Written by"}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Ngày *" : "Date *"}</Label>
                <Input
                  type="date"
                  required
                  value={entryDate}
                  onChange={(e) => setEntryDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? "Cảm xúc (tùy chọn)"
                    : "Mood (optional)"}
                </Label>
                <select
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="">—</option>
                  {MOOD_OPTIONS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {locale === "vi" ? m.vi : m.en}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Địa điểm" : "Location"}</Label>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
              <Input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Ví dụ: Chiều mưa uống cacao nóng cùng nhau"
                    : "e.g. Rainy afternoon hot cocoa together"
                }
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Nội dung *" : "Entry Content *"}</Label>
              <Textarea
                required
                rows={6}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="lined-paper"
              />
              <Stickers add={symbol=>setContent(text=>text+symbol)} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 items-center">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Thẻ (Tags)" : "Tags"}</Label>
                <Input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="hẹn hò, cuối tuần"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-medium pt-5">
                <Switch checked={isFavorite} onCheckedChange={setIsFavorite} />
                <span>
                  {locale === "vi"
                    ? "Đánh dấu là trang nhật ký yêu thích"
                    : "Mark as favorite entry"}
                </span>
              </label>
            </div>

            <MediaUploader
              folder="journal"
              multiple
              existingUrls={photoUrls}
              onUploaded={(files) =>
                setPhotoUrls((prev) => [...prev, ...files.map((f) => f.url)])
              }
              onRemoveUrl={(u) =>
                setPhotoUrls((prev) => prev.filter((item) => item !== u))
              }
            />

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="animate-spin" /> : <Heart />}
                <span>{locale === "vi" ? "Lưu nhật ký" : "Save Entry"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
