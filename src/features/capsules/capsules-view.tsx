"use client";
import { Stickers } from "@/components/scrapbook/stickers";
import { Buddies } from "@/components/scrapbook/buddies";
import { useQuickCreate } from "@/components/navigation/pocket";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Hourglass,
  Loader2,
  Lock,
  LockOpen,
  MailOpen,
  Plus,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  MemoryCapsuleRecord,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import {
  createMemoryCapsuleAction,
  deleteMemoryCapsuleAction,
  openMemoryCapsuleAction,
} from "./actions";
import { formatLocalizedDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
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

export function CapsulesView({
  profiles,
  activeProfileId,
  capsules,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  capsules: MemoryCapsuleRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [createOpen, setCreateOpen] = useState(false);
  const [viewingCapsule, setViewingCapsule] =
    useState<MemoryCapsuleRecord | null>(null);

  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [unlockDate, setUnlockDate] = useState("");
  const [letterBody, setLetterBody] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockDate) {
      toast.error(
        locale === "vi" ? "Vui lòng chọn ngày mở hộp." : "Select unlock date."
      );
      return;
    }
    startTransition(async () => {
      const items = [
        {
          itemType: "letter" as const,
          title,
          body: letterBody,
        },
        ...photos.map((url) => ({
          itemType: "photo" as const,
          mediaUrl: url,
        })),
      ];
      const res = await createMemoryCapsuleAction({
        authorProfileId: authorId,
        recipientProfileId: profiles.find(p=>p.id!==authorId)?.id ?? null,
        title,
        description,
        coverImageUrl: photos[0] || undefined,
        unlockAtIso: new Date(unlockDate).toISOString(),
        items,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi"
          ? "Đã niêm phong Hộp thời gian!"
          : "Memory Capsule sealed!"
      );
      setCreateOpen(false);
      setTitle("");
      setLetterBody("");
      setPhotos([]);
      router.refresh();
    });
  };

  const handleOpenCeremony = (cap: MemoryCapsuleRecord) => {
    startTransition(async () => {
      const res = await openMemoryCapsuleAction(cap.id, defaultAuthor);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(
        locale === "vi"
          ? "Hộp thời gian đã được mở!"
          : "Memory Capsule unlocked!"
      );
      router.refresh();
    });
  };

  useQuickCreate(() => setCreateOpen(true));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Thư Gửi Tương Lai" : "Time-Locked Keepsakes"}
        title={locale === "vi" ? "Thư gửi tương lai" : "Memory Capsules"}
        subtitle={
          locale === "vi"
            ? "Niêm phong những bức thư tay và kỷ vật ảnh cho một cột mốc tương lai — máy chủ sẽ giữ kín nội dung cho đến đúng ngày mở."
            : "Seal letters, messages, and photos for a future anniversary. Server-side clock validation protects contents until the unlock date."
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus />
            <span>
              {locale === "vi" ? "Niêm phong hộp mới" : "Seal New Capsule"}
            </span>
          </Button>
        }
      />

      {capsules.length === 0 ? (
        <ScrapbookEmptyState
          icon={Hourglass}
          title={
            locale === "vi"
              ? "Chưa có Hộp thời gian nào được niêm phong"
              : "No memory capsules sealed yet"
          }
          description={
            locale === "vi"
              ? "Viết một lá thư gửi cho ngày kỷ niệm 1 năm tới hoặc sinh nhật người thương."
              : "Write a letter to your future selves and choose the date it unlocks."
          }
          action={
            <Button onClick={() => setCreateOpen(true)}>
              <Plus />
              <span>{locale === "vi" ? "Tạo hộp đầu tiên" : "Create Capsule"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {capsules.map((cap) => {
            const sealed = !cap.can_unlock_now && !cap.is_opened;
            return (
              <PaperNoteCard
                key={cap.id}
                paperStyle={cap.is_opened ? "lined" : "craft"}
                className="flex flex-col justify-between gap-4"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between">
                    <Badge variant={sealed ? "cream" : "default"}>
                      {sealed ? (
                        <>
                          <Lock className="size-3" />
                          {locale === "vi" ? "Đang niêm phong" : "Sealed"}
                        </>
                      ) : cap.is_opened ? (
                        <>
                          <MailOpen className="size-3" />
                          {locale === "vi" ? "Đã mở" : "Opened"}
                        </>
                      ) : (
                        <>
                          <LockOpen className="size-3" />
                          {locale === "vi" ? "Sẵn sàng mở!" : "Ready to Open!"}
                        </>
                      )}
                    </Badge>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        startTransition(async () => {
                          await deleteMemoryCapsuleAction(cap.id);
                          router.refresh();
                        });
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>

                  <h3 className="font-serif text-xl font-semibold">
                    {cap.title}
                  </h3>
                  {cap.description && (
                    <p className="text-sm text-muted-foreground">
                      {cap.description}
                    </p>
                  )}

                  <div className="text-xs font-medium text-primary">
                    {locale === "vi" ? "Ngày mở khóa: " : "Unlocks on: "}
                    {formatLocalizedDate(cap.unlock_at, locale)}
                  </div>

                  {sealed ? (
                    <div className="rounded-xl border border-dashed border-border bg-card/70 p-4 text-center text-xs text-muted-foreground">
                      {locale === "vi"
                        ? "Nội dung được khóa trên máy chủ cho đến ngày hẹn."
                        : "Contents are withheld by the server until the unlock date."}
                    </div>
                  ) : !cap.is_opened ? (
                    <Button
                      onClick={() => handleOpenCeremony(cap)}
                      disabled={isPending}
                    >
                      <LockOpen />
                      <span>
                        {locale === "vi"
                          ? "Mở niêm phong ngay ♥"
                          : "Unseal Capsule ♥"}
                      </span>
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      onClick={() => setViewingCapsule(cap)}
                    >
                      <MailOpen />
                      <span>
                        {locale === "vi" ? "Đọc bức thư bên trong" : "Read Contents"}
                      </span>
                    </Button>
                  )}
                </div>

                <div className="flex justify-end border-t border-border/50 pt-2">
                  <AuthorBadge
                    profileId={cap.author_profile_id}
                    profiles={profiles}
                  />
                </div>
              </PaperNoteCard>
            );
          })}
        </div>
      )}

      {/* Read Opened Capsule Dialog */}
      <Dialog
        open={Boolean(viewingCapsule)}
        onOpenChange={(v) => !v && setViewingCapsule(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <Buddies className="w-36 mx-auto" /><DialogTitle>{viewingCapsule?.title}</DialogTitle>
            <DialogDescription>
              {viewingCapsule?.opened_at
                ? `${locale === "vi" ? "Đã mở ngày " : "Opened on "} ${formatLocalizedDate(
                    viewingCapsule.opened_at,
                    locale
                  )}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-4 max-h-[70vh] overflow-y-auto">
            {viewingCapsule?.items?.map((item) =>
              item.item_type === "photo" && item.media_url ? (
                <PolaroidCard
                  key={item.id}
                  imageUrl={item.media_url}
                  alt={viewingCapsule.title}
                />
              ) : (
                <PaperNoteCard key={item.id} paperStyle="lined">
                  {item.title && (
                    <h4 className="font-serif text-lg font-semibold mb-2">
                      {item.title}
                    </h4>
                  )}
                  <p className="text-sm whitespace-pre-line leading-8">
                    {item.body}
                  </p>
                </PaperNoteCard>
              )
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Seal New Capsule Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {locale === "vi"
                ? "Niêm Phong Hộp Thời Gian Mới"
                : "Seal a New Memory Capsule"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Có thể chọn ngày hôm nay để thử mở ngay hoặc một ngày trong tương lai."
                : "Choose a future date (or today) when this capsule becomes unlockable."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người gửi" : "Sealed by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Tên hộp *" : "Capsule Title *"}</Label>
                <Input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Ngày giờ mở thư *" : "Unlock date and time *"}
                </Label>
                <Input
                  type="datetime-local"
                  required
                  value={unlockDate}
                  onChange={(e) => setUnlockDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi"
                  ? "Lời nhắn bên ngoài phong bì"
                  : "Outer Envelope Description"}
              </Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>
                {locale === "vi" ? "Bức thư bên trong *" : "Letter Inside *"}
              </Label>
              <Textarea
                required
                rows={5}
                value={letterBody}
                onChange={(e) => setLetterBody(e.target.value)}
                className="lined-paper"
              />
              <Stickers add={symbol=>setLetterBody(text=>text+symbol)} />
            </div>

            <MediaUploader
              folder="capsules"
              multiple
              existingUrls={photos}
              onUploaded={(files) =>
                setPhotos((prev) => [...prev, ...files.map((f) => f.url)])
              }
              onRemoveUrl={(u) =>
                setPhotos((prev) => prev.filter((x) => x !== u))
              }
            />

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>
                  {locale === "vi" ? "Niêm phong hộp" : "Seal Capsule"}
                </span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
