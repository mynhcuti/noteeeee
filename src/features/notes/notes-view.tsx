"use client";
import { Stickers } from "@/components/scrapbook/stickers";
import { useQuickCreate } from "@/components/navigation/pocket";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Bold,
  CheckSquare,
  Edit3,
  FileText,
  Heading2,
  History,
  Italic,
  List,
  Loader2,
  Lock,
  LockOpen,
  NotebookPen,
  Paperclip,
  Pin,
  Plus,
  Quote,
  RotateCcw,
  Search,
  ShieldAlert,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  EventRecord,
  MemoryRecord,
  NoteRecord,
  NoteRevision,
  PaperStyle,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  deleteNoteAction,
  deleteNoteAttachmentAction,
  getNoteRevisionsAction,
  lockAllNotesInSessionAction,
  restoreNoteRevisionAction,
  saveNoteAction,
  toggleNoteFlagAction,
  unlockNoteAction,
} from "./actions";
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
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";
import {
  MediaUploader,
  type UploadedFileResult,
} from "@/components/media/media-uploader";

interface NotesViewProps {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  hasWorkspacePasscode: boolean;
  notes: NoteRecord[];
  events: Pick<EventRecord, "id" | "title" | "local_date">[];
  memories: Pick<MemoryRecord, "id" | "title" | "memory_date">[];
}

export function NotesView({
  profiles,
  activeProfileId,
  hasWorkspacePasscode,
  notes,
  events,
  memories,
}: NotesViewProps) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortBy, setSortBy] = useState<"updated" | "created" | "title">(
    "updated"
  );
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  // Editor Dialog
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NoteRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [categoryName, setCategoryName] = useState("Things to Remember");
  const [paperStyle, setPaperStyle] = useState<PaperStyle>("lined");
  const [tags, setTags] = useState("");
  const [isPinned, setIsPinned] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [newPasscode, setNewPasscode] = useState("");
  const [relatedEventId, setRelatedEventId] = useState("");
  const [relatedMemoryId, setRelatedMemoryId] = useState("");
  const [stagedAttachments, setStagedAttachments] = useState<
    UploadedFileResult[]
  >([]);

  // Unlock Dialog
  const [unlockTarget, setUnlockTarget] = useState<NoteRecord | null>(null);
  const [unlockPasscode, setUnlockPasscode] = useState("");

  // Revision History Dialog
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const [revisionNote, setRevisionNote] = useState<NoteRecord | null>(null);
  const [revisions, setRevisions] = useState<NoteRevision[]>([]);

  const categories = useMemo(() => {
    const set = new Set<string>(["Things to Remember", "Gift Ideas", "Dates"]);
    notes.forEach((n) => {
      if (n.category_name) set.add(n.category_name);
    });
    return Array.from(set);
  }, [notes]);

  const openEditor = (note?: NoteRecord) => {
    if (note) {
      if (note.is_locked && !note.is_unlocked_in_session) {
        setUnlockTarget(note);
        setUnlockPasscode("");
        return;
      }
      setEditingNote(note);
      setAuthorId(note.author_profile_id || defaultAuthor);
      setTitle(note.title);
      setContent(note.content);
      setCategoryName(note.category_name || "General");
      setPaperStyle(note.paper_style || "lined");
      setTags(note.tags.join(", "));
      setIsPinned(note.is_pinned);
      setIsFavorite(note.is_favorite);
      setIsLocked(note.is_locked);
      setNewPasscode("");
      setRelatedEventId(note.related_event_id ?? "");
      setRelatedMemoryId(note.related_memory_id ?? "");
      setStagedAttachments([]);
    } else {
      setEditingNote(null);
      setAuthorId(defaultAuthor);
      setTitle("");
      setContent("");
      setCategoryName("Things to Remember");
      setPaperStyle("lined");
      setTags("");
      setIsPinned(false);
      setIsFavorite(false);
      setIsLocked(false);
      setNewPasscode("");
      setRelatedEventId("");
      setRelatedMemoryId("");
      setStagedAttachments([]);
    }
    setEditorOpen(true);
  };

  const insertFormatting = (prefix: string, suffix = "") => {
    setContent((prev) => `${prev}${prev.endsWith("\n") || !prev ? "" : "\n"}${prefix}${suffix}`);
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveNoteAction({
        id: editingNote?.id,
        authorProfileId: authorId,
        title,
        content,
        categoryName,
        paperStyle,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
        isPinned,
        isFavorite,
        isLocked,
        newPasscode: newPasscode || undefined,
        relatedEventId: relatedEventId || null,
        relatedMemoryId: relatedMemoryId || null,
        newAttachments: stagedAttachments,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu ghi chú!" : "Note saved!");
      setEditorOpen(false);
      router.refresh();
    });
  };

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockTarget) return;
    startTransition(async () => {
      const res = await unlockNoteAction(unlockTarget.id, unlockPasscode);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi" ? "Đã mở khóa ghi chú." : "Note unlocked for session."
      );
      setUnlockTarget(null);
      setUnlockPasscode("");
      router.refresh();
    });
  };

  const openRevisions = (note: NoteRecord) => {
    setRevisionNote(note);
    startTransition(async () => {
      const res = await getNoteRevisionsAction(note.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setRevisions(res.revisions ?? []);
      setRevisionsOpen(true);
    });
  };

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (onlyFavorites && !n.is_favorite) return false;
      if (categoryFilter !== "all" && n.category_name !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const inTitle = n.title.toLowerCase().includes(q);
      const inCat = n.category_name.toLowerCase().includes(q);
      const inTags = n.tags.some((t) => t.toLowerCase().includes(q));
      const inBody =
        (!n.is_locked || n.is_unlocked_in_session) &&
        n.content.toLowerCase().includes(q);
      return inTitle || inCat || inTags || inBody;
    });

    return list.sort((a, b) => {
      if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "created") {
        return (
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      }
      return (
        new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
      );
    });
  }, [notes, search, categoryFilter, sortBy, onlyFavorites]);

  const anyUnlocked = notes.some((n) => n.is_locked && n.is_unlocked_in_session);

  useQuickCreate(() => openEditor());

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Sổ tay Ghi nhớ" : "Notes & Keepsakes"}
        title={
          locale === "vi"
            ? "Bảng giấy nhớ"
            : "Things to Remember & Scrapbook Notes"
        }
        subtitle={
          locale === "vi"
            ? "Lưu mọi mẩu chuyện, danh sách, tệp đính kèm, lịch sử chỉnh sửa và ghi chú khóa bằng mật mã."
            : "Rich notes with attachments, revision history, event/memory links, and optional passcode viewing lock."
        }
        actions={
          <>
            {anyUnlocked && (
              <Button
                variant="outline"
                onClick={() => {
                  startTransition(async () => {
                    await lockAllNotesInSessionAction();
                    router.refresh();
                  });
                }}
              >
                <Lock />
                <span>
                  {locale === "vi" ? "Khóa lại phiên xem" : "Re-lock Notes"}
                </span>
              </Button>
            )}
            <Button onClick={() => openEditor()}>
              <Plus />
              <span>{locale === "vi" ? "Viết ghi chú mới" : "New Note"}</span>
            </Button>
          </>
        }
      />

      {/* Search, Filter & Sort Controls */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                locale === "vi"
                  ? "Tìm tiêu đề, nội dung, thẻ hoặc danh mục..."
                  : "Search titles, content, tags, categories..."
              }
              className="pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={onlyFavorites ? "default" : "outline"}
              onClick={() => setOnlyFavorites((v) => !v)}
            >
              <Star className={onlyFavorites ? "fill-current" : ""} />
              <span>{locale === "vi" ? "Yêu thích" : "Favorites"}</span>
            </Button>

            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "updated" | "created" | "title")
              }
              className="h-9 rounded-xl border border-input bg-card px-3 text-xs"
              aria-label="Sort notes"
            >
              <option value="updated">
                {locale === "vi" ? "Mới cập nhật" : "Recently Updated"}
              </option>
              <option value="created">
                {locale === "vi" ? "Ngày tạo" : "Date Created"}
              </option>
              <option value="title">
                {locale === "vi" ? "Theo tên A-Z" : "Title A-Z"}
              </option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant={categoryFilter === "all" ? "default" : "outline"}
            onClick={() => setCategoryFilter("all")}
          >
            {locale === "vi" ? "Tất cả" : "All"}
          </Button>
          {categories.map((c) => (
            <Button
              key={c}
              size="sm"
              variant={categoryFilter === c ? "default" : "outline"}
              onClick={() => setCategoryFilter(c)}
            >
              {c}
            </Button>
          ))}
        </div>
      </div>

      {filteredNotes.length === 0 ? (
        <ScrapbookEmptyState
          icon={NotebookPen}
          title={
            locale === "vi"
              ? "Chưa có mẩu ghi chú nào"
              : "No notes in your scrapbook yet"
          }
          description={
            locale === "vi"
              ? "Viết lại điều cô ấy dặn, ý tưởng bất ngờ cho dịp kỷ niệm, hoặc bức thư tay nhỏ."
              : "Create pinned reminders, gift plans, or passcode-protected surprise notes."
          }
          action={
            <Button onClick={() => openEditor()}>
              <Plus />
              <span>{locale === "vi" ? "Tạo ghi chú đầu tiên" : "Write First Note"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredNotes.map((note) => {
            const lockedHidden = note.is_locked && !note.is_unlocked_in_session;
            return (
              <PaperNoteCard
                key={note.id}
                paperStyle={note.paper_style}
                pinned={note.is_pinned}
                className="flex flex-col justify-between gap-3"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary">{note.category_name}</Badge>
                    <div className="flex items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => {
                          startTransition(async () => {
                            await toggleNoteFlagAction(
                              note.id,
                              "is_pinned",
                              !note.is_pinned
                            );
                            router.refresh();
                          });
                        }}
                        title="Pin"
                      >
                        <Pin
                          className={`size-3.5 ${
                            note.is_pinned ? "fill-primary text-primary" : ""
                          }`}
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => {
                          startTransition(async () => {
                            await toggleNoteFlagAction(
                              note.id,
                              "is_favorite",
                              !note.is_favorite
                            );
                            router.refresh();
                          });
                        }}
                        title="Favorite"
                      >
                        <Star
                          className={`size-3.5 ${
                            note.is_favorite ? "fill-primary text-primary" : ""
                          }`}
                        />
                      </Button>
                      {!lockedHidden && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-7"
                          onClick={() => openRevisions(note)}
                          title="Revision History"
                        >
                          <History className="size-3.5" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7"
                        onClick={() => openEditor(note)}
                      >
                        <Edit3 className="size-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 text-muted-foreground hover:text-destructive"
                        onClick={() => {
                          startTransition(async () => {
                            await deleteNoteAction(note.id);
                            router.refresh();
                          });
                        }}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>

                  <h3 className="font-serif text-lg font-semibold text-foreground flex items-center gap-1.5">
                    {note.is_locked &&
                      (lockedHidden ? (
                        <Lock className="size-4 text-primary shrink-0" />
                      ) : (
                        <LockOpen className="size-4 text-emerald-600 shrink-0" />
                      ))}
                    <span>{note.title}</span>
                  </h3>

                  {lockedHidden ? (
                    <div className="rounded-xl border border-dashed border-border bg-card/85 p-4 text-center flex flex-col items-center gap-2">
                      <Lock className="size-5 text-primary" />
                      <p className="text-xs text-muted-foreground">
                        {locale === "vi"
                          ? "Ghi chú này đang được ẩn bằng mã khóa ứng dụng (tránh lộ bất ngờ)."
                          : "Protected by an application viewing passcode."}
                      </p>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          setUnlockTarget(note);
                          setUnlockPasscode("");
                        }}
                      >
                        <LockOpen />
                        <span>{locale === "vi" ? "Mở khóa để xem" : "Unlock Note"}</span>
                      </Button>
                    </div>
                  ) : (
                    <>
                      <p className="text-sm text-foreground/90 whitespace-pre-line line-clamp-6 leading-relaxed">
                        {note.content}
                      </p>

                      {note.attachments && note.attachments.length > 0 && (
                        <div className="flex flex-col gap-1.5 pt-1">
                          {note.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card/85 px-2.5 py-1.5 text-xs"
                            >
                              <a
                                href={att.public_or_signed_url ?? "#"}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center gap-1.5 truncate text-primary hover:underline"
                              >
                                <Paperclip className="size-3.5 shrink-0" />
                                <span className="truncate">{att.file_name}</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  startTransition(async () => {
                                    await deleteNoteAttachmentAction(att.id);
                                    router.refresh();
                                  });
                                }}
                                className="text-muted-foreground hover:text-destructive cursor-pointer"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                  <div className="flex flex-wrap gap-1">
                    {note.tags.map((tag) => (
                      <Badge key={tag} variant="outline" className="text-[10px]">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-muted-foreground">
                      {formatLocalizedDate(note.updated_at, locale)}
                    </span>
                    <AuthorBadge
                      profileId={note.author_profile_id}
                      profiles={profiles}
                    />
                  </div>
                </div>
              </PaperNoteCard>
            );
          })}
        </div>
      )}

      {/* Note Editor Dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {editingNote
                ? locale === "vi"
                  ? "Chỉnh sửa ghi chú"
                  : "Edit Note"
                : locale === "vi"
                  ? "Tạo ghi chú mới"
                  : "Create Note"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Mọi thay đổi quan trọng đều được lưu vào lịch sử phiên bản để dễ dàng khôi phục."
                : "Edits automatically save a revision snapshot so you can restore earlier versions."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveNote} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người viết" : "Author"}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5 sm:col-span-2">
                <Label>{locale === "vi" ? "Tiêu đề *" : "Title *"}</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Danh mục" : "Category"}</Label>
                <Input
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-secondary/45 px-2.5 py-1.5">
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => insertFormatting("## ")}
                  title="Heading"
                >
                  <Heading2 className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => insertFormatting("**", "**")}
                  title="Bold"
                >
                  <Bold className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => insertFormatting("_", "_")}
                  title="Italic"
                >
                  <Italic className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => insertFormatting("- ")}
                  title="Bullet"
                >
                  <List className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => insertFormatting("- [ ] ")}
                  title="Checklist"
                >
                  <CheckSquare className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={() => insertFormatting("> ")}
                  title="Quote"
                >
                  <Quote className="size-3.5" />
                </Button>
              </div>

              <select
                value={paperStyle}
                onChange={(e) => setPaperStyle(e.target.value as PaperStyle)}
                className="rounded-lg border border-input bg-card px-2 py-1 text-xs"
              >
                <option value="lined">
                  {locale === "vi" ? "Giấy kẻ ngang" : "Lined Paper"}
                </option>
                <option value="plain">
                  {locale === "vi" ? "Giấy trắng mịn" : "Plain Card"}
                </option>
                <option value="sticky_pink">
                  {locale === "vi" ? "Giấy nhớ hồng" : "Pink Sticky"}
                </option>
                <option value="sticky_cream">
                  {locale === "vi" ? "Giấy nhớ kem" : "Cream Sticky"}
                </option>
                <option value="craft">
                  {locale === "vi" ? "Giấy Kraft cổ điển" : "Kraft Paper"}
                </option>
              </select>
            </div>

            <Textarea
              rows={7}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                locale === "vi"
                  ? "Viết nội dung ghi chú tại đây..."
                  : "Write your note content..."
              }
              className={paperStyle === "lined" ? "lined-paper" : ""}
            />
              <Stickers add={symbol=>setContent(text=>text+symbol)} />

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Thẻ (Tags)" : "Tags"}</Label>
                <Input
                  value={tags}
                  onChange={(e) => setTags(e.target.value)}
                  placeholder="kỷ niệm, bí mật"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Gắn với Sự kiện" : "Linked Event"}
                </Label>
                <select
                  value={relatedEventId}
                  onChange={(e) => setRelatedEventId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-xs"
                >
                  <option value="">—</option>
                  {events.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.title} ({ev.local_date})
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Gắn với Kỷ niệm" : "Linked Memory"}
                </Label>
                <select
                  value={relatedMemoryId}
                  onChange={(e) => setRelatedMemoryId(e.target.value)}
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-xs"
                >
                  <option value="">—</option>
                  {memories.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <MediaUploader
              folder="notes"
              accept="image/jpeg,image/png,image/webp,image/gif,application/pdf,text/plain"
              multiple
              label={
                locale === "vi"
                  ? "Đính kèm ảnh / PDF / TXT"
                  : "Attach Image / PDF / TXT"
              }
              onUploaded={(files) =>
                setStagedAttachments((prev) => [...prev, ...files])
              }
            />
            {stagedAttachments.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {stagedAttachments.map((f) => (
                  <Badge key={f.storagePath} variant="secondary">
                    <FileText className="size-3" />
                    {f.fileName}
                  </Badge>
                ))}
              </div>
            )}

            <div className="rounded-2xl border border-border bg-cream/60 p-3.5 flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <Switch checked={isPinned} onCheckedChange={setIsPinned} />
                  <span>{locale === "vi" ? "Ghim lên đầu" : "Pin note"}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <Switch
                    checked={isFavorite}
                    onCheckedChange={setIsFavorite}
                  />
                  <span>{locale === "vi" ? "Yêu thích" : "Favorite"}</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-medium">
                  <Switch checked={isLocked} onCheckedChange={setIsLocked} />
                  <span>
                    {locale === "vi" ? "Khóa bằng mật mã" : "Lock with passcode"}
                  </span>
                </label>
              </div>

              {isLocked && (
                <div className="flex flex-col gap-2 border-t border-border/60 pt-2.5">
                  <div className="flex items-start gap-2 text-[11px] text-muted-foreground">
                    <ShieldAlert className="size-4 text-primary shrink-0 mt-0.5" />
                    <span>
                      {locale === "vi"
                        ? "Lưu ý minh bạch: Đây là lớp khóa ẩn nội dung trên giao diện & API cho đến khi nhập mã (giúp tránh vô tình xem trước quà bất ngờ), không phải quyền riêng tư tách biệt tài khoản vì hai bạn dùng chung tài khoản."
                        : "Transparency note: Passcode lock hides note contents until unlocked (ideal for surprise planning), not separate per-account isolation since both partners share the workspace."}
                    </span>
                  </div>
                  <Input
                    type="password"
                    value={newPasscode}
                    onChange={(e) => setNewPasscode(e.target.value)}
                    placeholder={
                      hasWorkspacePasscode
                        ? locale === "vi"
                          ? "Để trống để dùng mã khóa chung, hoặc nhập mã riêng (>=4 ký tự)"
                          : "Leave blank to use workspace passcode, or set custom (min 4 chars)"
                        : locale === "vi"
                          ? "Nhập mã khóa (ít nhất 4 ký tự) *"
                          : "Enter passcode (at least 4 characters) *"
                    }
                  />
                </div>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
              >
                {locale === "vi" ? "Hủy" : "Cancel"}
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu ghi chú" : "Save Note"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Unlock Dialog */}
      <Dialog
        open={Boolean(unlockTarget)}
        onOpenChange={(v) => !v && setUnlockTarget(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi" ? "Mở khóa ghi chú" : "Unlock Protected Note"}
            </DialogTitle>
            <DialogDescription>
              {unlockTarget?.title}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUnlockSubmit} className="flex flex-col gap-4">
            <Input
              type="password"
              required
              autoFocus
              value={unlockPasscode}
              onChange={(e) => setUnlockPasscode(e.target.value)}
              placeholder={locale === "vi" ? "Nhập mã khóa..." : "Enter passcode..."}
            />
            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending ? <Loader2 className="animate-spin" /> : <LockOpen />}
                <span>{locale === "vi" ? "Mở khóa" : "Unlock"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Revision History Dialog */}
      <Dialog open={revisionsOpen} onOpenChange={setRevisionsOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi"
                ? `Lịch sử chỉnh sửa: ${revisionNote?.title ?? ""}`
                : `Revision History: ${revisionNote?.title ?? ""}`}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Xem lại các phiên bản trước và khôi phục bất kỳ lúc nào."
                : "Inspect previous saved versions and restore if needed."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto">
            {revisions.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                {locale === "vi"
                  ? "Chưa có phiên bản lịch sử nào."
                  : "No revisions recorded yet."}
              </p>
            ) : (
              revisions.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl border border-border bg-secondary/35 p-3.5 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="cream">v{rev.revision_number}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {formatLocalizedDate(rev.created_at, locale)}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={isPending}
                      onClick={() => {
                        if (!revisionNote) return;
                        startTransition(async () => {
                          const res = await restoreNoteRevisionAction(
                            revisionNote.id,
                            rev.id,
                            defaultAuthor
                          );
                          if (!res.ok) {
                            toast.error(res.error);
                            return;
                          }
                          toast.success(
                            locale === "vi"
                              ? `Đã khôi phục phiên bản v${rev.revision_number}`
                              : `Restored revision v${rev.revision_number}`
                          );
                          setRevisionsOpen(false);
                          router.refresh();
                        });
                      }}
                    >
                      <RotateCcw />
                      <span>{locale === "vi" ? "Khôi phục" : "Restore"}</span>
                    </Button>
                  </div>
                  <div className="font-medium text-sm text-foreground">
                    {rev.title}
                  </div>
                  <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-4">
                    {rev.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
