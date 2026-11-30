"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Cake,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ImportantPersonRecord,
  MemoryRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  deleteImportantPersonAction,
  saveImportantPersonAction,
} from "./actions";
import { formatLocalizedDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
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
  AuthorBadge,
  PageHeader,
  PaperNoteCard,
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

export function ImportantPeopleView({
  profiles,
  activeProfileId,
  people,
  memories,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  people: ImportantPersonRecord[];
  memories: Pick<MemoryRecord, "id" | "title" | "memory_date">[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ImportantPersonRecord | null>(null);

  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [importantNotes, setImportantNotes] = useState("");
  const [birthday, setBirthday] = useState("");
  const [selectedMemoryIds, setSelectedMemoryIds] = useState<string[]>([]);

  const openModal = (person?: ImportantPersonRecord) => {
    if (person) {
      setEditing(person);
      setAuthorId(person.author_profile_id || defaultAuthor);
      setName(person.name);
      setRelationship(person.relationship);
      setPhotoUrl(person.photo_url ?? "");
      setDescription(person.description ?? "");
      setImportantNotes(person.important_notes ?? "");
      setBirthday(person.birthday ?? "");
      setSelectedMemoryIds(person.related_memory_ids ?? []);
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setName("");
      setRelationship("");
      setPhotoUrl("");
      setDescription("");
      setImportantNotes("");
      setBirthday("");
      setSelectedMemoryIds([]);
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveImportantPersonAction({
        id: editing?.id,
        authorProfileId: authorId,
        name,
        relationship,
        photoUrl,
        description,
        importantNotes,
        birthday,
        relatedMemoryIds: selectedMemoryIds,
        tags: [],
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu thông tin!" : "Person saved!");
      setOpen(false);
      router.refresh();
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.relationship.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
    );
  }, [people, search]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Gia đình & Bạn thân" : "Important People"}
        title={
          locale === "vi"
            ? "Những Người Quan trọng với Cô ấy"
            : "Important People Directory"
        }
        subtitle={
          locale === "vi"
            ? "Danh bạ tùy chọn giúp ghi nhớ gia đình, bạn thân và những lưu ý tinh tế khi gặp gỡ (không bắt buộc nhập dữ liệu riêng tư thừa)."
            : "Optional directory of family and close friends so you remember names, birthdays, and thoughtful context."
        }
        actions={
          <Button onClick={() => openModal()}>
            <Plus />
            <span>{locale === "vi" ? "Thêm người thân / bạn" : "Add Person"}</span>
          </Button>
        }
      />

      <div className="relative max-w-md">
        <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={
            locale === "vi"
              ? "Tìm theo tên hoặc mối quan hệ..."
              : "Search by name or relationship..."
          }
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <ScrapbookEmptyState
          icon={Users}
          title={
            locale === "vi"
              ? "Chưa lưu người thân hay bạn bè nào"
              : "No important people added yet"
          }
          description={
            locale === "vi"
              ? "Thêm thông tin ngắn gọn về bố mẹ, anh chị em hoặc bạn thân của cô ấy khi cần."
              : "Add optional notes about family members or close friends."
          }
          action={
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm mục đầu tiên" : "Add Person"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((person) => (
            <PaperNoteCard
              key={person.id}
              paperStyle="plain"
              className="flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="size-12">
                      {person.photo_url && (
                        <AvatarImage src={person.photo_url} alt={person.name} />
                      )}
                      <AvatarFallback>
                        {person.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-foreground">
                        {person.name}
                      </h3>
                      <Badge variant="secondary">{person.relationship}</Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => openModal(person)}
                    >
                      <Edit3 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        startTransition(async () => {
                          await deleteImportantPersonAction(person.id);
                          router.refresh();
                        });
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {person.birthday && (
                  <div className="inline-flex items-center gap-1.5 text-xs text-primary font-medium">
                    <Cake className="size-3.5" />
                    <span>{formatLocalizedDate(person.birthday, locale)}</span>
                  </div>
                )}

                {person.description && (
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {person.description}
                  </p>
                )}

                {person.important_notes && (
                  <div className="rounded-xl bg-cream/60 p-3 text-xs text-foreground">
                    {person.important_notes}
                  </div>
                )}

                {person.related_memory_ids.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {person.related_memory_ids.map((mid) => {
                      const mem = memories.find((m) => m.id === mid);
                      if (!mem) return null;
                      return (
                        <Badge key={mid} variant="outline" className="text-[11px]">
                          ♥ {mem.title}
                        </Badge>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end border-t border-border/60 pt-2.5">
                <AuthorBadge
                  profileId={person.author_profile_id}
                  profiles={profiles}
                />
              </div>
            </PaperNoteCard>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa thông tin"
                  : "Edit Person"
                : locale === "vi"
                  ? "Thêm người quan trọng"
                  : "Add Important Person"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Chỉ cần lưu tên, mối quan hệ và những điều đáng nhớ."
                : "Only record helpful context—no unnecessary third-party personal data required."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người tạo" : "Recorded by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Tên *" : "Name *"}</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Mối quan hệ *" : "Relationship *"}
                </Label>
                <Input
                  required
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder={
                    locale === "vi" ? "Ví dụ: Mẹ / Bạn thân đại học" : "e.g. Sister / Best friend"
                  }
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi" ? "Sinh nhật (tùy chọn)" : "Birthday (optional)"}
              </Label>
              <Input
                type="date"
                value={birthday}
                onChange={(e) => setBirthday(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Giới thiệu ngắn" : "Description"}</Label>
              <Textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi" ? "Lưu ý quan trọng" : "Important Notes"}
              </Label>
              <Textarea
                rows={2}
                value={importantNotes}
                onChange={(e) => setImportantNotes(e.target.value)}
              />
            </div>

            {memories.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Kỷ niệm liên quan" : "Related Memories"}
                </Label>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto rounded-xl border border-border p-2">
                  {memories.map((m) => {
                    const checked = selectedMemoryIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setSelectedMemoryIds((prev) =>
                            checked
                              ? prev.filter((x) => x !== m.id)
                              : [...prev, m.id]
                          )
                        }
                        className={`rounded-full px-2.5 py-1 text-xs border cursor-pointer ${
                          checked
                            ? "bg-secondary border-primary text-foreground font-medium"
                            : "bg-card border-border text-muted-foreground"
                        }`}
                      >
                        {m.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <MediaUploader
              folder="profiles"
              existingUrls={photoUrl ? [photoUrl] : []}
              onUploaded={(files) => {
                if (files[0]?.url) setPhotoUrl(files[0].url);
              }}
              onRemoveUrl={() => setPhotoUrl("")}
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
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu lại" : "Save"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
