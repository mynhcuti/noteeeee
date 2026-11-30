"use client";

import React, { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  Edit3,
  ExternalLink,
  List,
  Loader2,
  Map as MapIcon,
  MapPin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type {
  PlaceRecord,
  PlaceVisitStatus,
  PriorityLevel,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import { deletePlaceAction, savePlaceAction } from "./actions";
import { formatCurrency, formatLocalizedDate } from "@/lib/utils/format";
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
  ProfileAttributionSelect,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";
import { MediaUploader } from "@/components/media/media-uploader";

export function PlacesView({
  profiles,
  activeProfileId,
  defaultCurrency,
  places,
}: {
  profiles: RelationshipProfile[];
  activeProfileId: string | null;
  defaultCurrency: string;
  places: PlaceRecord[];
}) {
  const locale = useLocale() as SupportedLocale;
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const defaultAuthor = activeProfileId || profiles[0]?.id || "";

  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selectedMapPlaceId, setSelectedMapPlaceId] = useState<string | null>(
    null
  );

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PlaceRecord | null>(null);
  const [authorId, setAuthorId] = useState(defaultAuthor);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("cafe");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("Vietnam");
  const [latStr, setLatStr] = useState("");
  const [lngStr, setLngStr] = useState("");
  const [budgetStr, setBudgetStr] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("medium");
  const [visitStatus, setVisitStatus] = useState<PlaceVisitStatus>("wishlist");
  const [visitDate, setVisitDate] = useState("");
  const [notes, setNotes] = useState("");
  const [photoUrls, setPhotoUrls] = useState<string[]>([]);

  const openModal = (p?: PlaceRecord) => {
    if (p) {
      setEditing(p);
      setAuthorId(p.author_profile_id || defaultAuthor);
      setName(p.name);
      setCategory(p.category);
      setAddress(p.address ?? "");
      setCity(p.city ?? "");
      setCountry(p.country ?? "");
      setLatStr(p.latitude !== null ? String(p.latitude) : "");
      setLngStr(p.longitude !== null ? String(p.longitude) : "");
      setBudgetStr(p.estimated_budget !== null ? String(p.estimated_budget) : "");
      setWebsiteUrl(p.website_url ?? "");
      setPriority(p.priority);
      setVisitStatus(p.visit_status);
      setVisitDate(p.visit_date ?? "");
      setNotes(p.notes ?? "");
      setPhotoUrls(p.photo_urls ?? []);
    } else {
      setEditing(null);
      setAuthorId(defaultAuthor);
      setName("");
      setCategory("cafe");
      setAddress("");
      setCity("");
      setCountry("Vietnam");
      setLatStr("");
      setLngStr("");
      setBudgetStr("");
      setWebsiteUrl("");
      setPriority("medium");
      setVisitStatus("wishlist");
      setVisitDate("");
      setNotes("");
      setPhotoUrls([]);
    }
    setOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await savePlaceAction({
        id: editing?.id,
        authorProfileId: authorId,
        name,
        category,
        address,
        city,
        country,
        latitude: latStr.trim() ? Number.parseFloat(latStr) : null,
        longitude: lngStr.trim() ? Number.parseFloat(lngStr) : null,
        estimatedBudget: budgetStr.trim() ? Number.parseFloat(budgetStr) : null,
        websiteUrl,
        priority,
        visitStatus,
        visitDate,
        notes,
        photoUrls,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.success(locale === "vi" ? "Đã lưu địa điểm!" : "Place saved!");
      setOpen(false);
      router.refresh();
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return places.filter((p) => {
      if (statusFilter !== "all" && p.visit_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.city ?? "").toLowerCase().includes(q) ||
        (p.address ?? "").toLowerCase().includes(q)
      );
    });
  }, [places, statusFilter, search]);

  const placesWithCoords = filtered.filter(
    (p) => p.latitude !== null && p.longitude !== null
  );
  const activeMapPlace =
    placesWithCoords.find((p) => p.id === selectedMapPlaceId) ??
    placesWithCoords[0] ??
    null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Bản đồ Hẹn hò" : "Location Wishlist"}
        title={
          locale === "vi"
            ? "Những Nơi Tụi Mình Muốn Đến"
            : "Places to Visit Together"
        }
        subtitle={
          locale === "vi"
            ? "Quán cà phê đẹp, nhà hàng kỷ niệm và thành phố mơ ước — không bao giờ tự bịa tọa độ hay địa chỉ."
            : "Save cafes, restaurants, and destinations—displaying map coordinates strictly when provided."
        }
        actions={
          <>
            <div className="flex rounded-xl border border-border bg-card p-1">
              <Button
                size="sm"
                variant={viewMode === "list" ? "secondary" : "ghost"}
                onClick={() => setViewMode("list")}
              >
                <List />
                <span>List</span>
              </Button>
              <Button
                size="sm"
                variant={viewMode === "map" ? "secondary" : "ghost"}
                onClick={() => setViewMode("map")}
              >
                <MapIcon />
                <span>Map</span>
              </Button>
            </div>
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm địa điểm" : "Add Place"}</span>
            </Button>
          </>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              locale === "vi"
                ? "Tìm tên quán, thành phố..."
                : "Search place or city..."
            }
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "all", vi: "Tất cả", en: "All" },
            { id: "wishlist", vi: "Chưa đi", en: "Wishlist" },
            { id: "planned", vi: "Đã lên lịch", en: "Planned" },
            { id: "visited", vi: "Đã ghé thăm", en: "Visited" },
          ].map((s) => (
            <Button
              key={s.id}
              size="sm"
              variant={statusFilter === s.id ? "default" : "outline"}
              onClick={() => setStatusFilter(s.id)}
            >
              {locale === "vi" ? s.vi : s.en}
            </Button>
          ))}
        </div>
      </div>

      {viewMode === "map" ? (
        <div className="scrapbook-card rounded-3xl p-5 grid gap-5 lg:grid-cols-[300px_1fr]">
          <div className="flex flex-col gap-2">
            <h3 className="font-serif text-base font-semibold">
              {locale === "vi"
                ? `Địa điểm có tọa độ (${placesWithCoords.length})`
                : `Mapped Places (${placesWithCoords.length})`}
            </h3>
            {placesWithCoords.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                {locale === "vi"
                  ? "Chưa có địa điểm nào được nhập vĩ độ/kinh độ. Ứng dụng không tự suy đoán tọa độ — hãy nhập tọa độ thực trong mục Chỉnh sửa để xem bản đồ."
                  : "No places have coordinates entered yet. Add latitude & longitude on a place to display it on OpenStreetMap."}
              </p>
            ) : (
              placesWithCoords.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedMapPlaceId(p.id)}
                  className={`rounded-xl border p-3 text-left text-xs cursor-pointer ${
                    activeMapPlace?.id === p.id
                      ? "border-primary bg-secondary font-medium"
                      : "border-border bg-card"
                  }`}
                >
                  <div>{p.name}</div>
                  <div className="text-muted-foreground">
                    {p.latitude}, {p.longitude}
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="min-h-80 rounded-2xl overflow-hidden border border-border bg-secondary/30 flex items-center justify-center">
            {activeMapPlace &&
            activeMapPlace.latitude !== null &&
            activeMapPlace.longitude !== null ? (
              <iframe
                title={activeMapPlace.name}
                className="w-full h-96 border-0"
                loading="lazy"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                  activeMapPlace.longitude - 0.015
                }%2C${activeMapPlace.latitude - 0.015}%2C${
                  activeMapPlace.longitude + 0.015
                }%2C${
                  activeMapPlace.latitude + 0.015
                }&layer=mapnik&marker=${activeMapPlace.latitude}%2C${
                  activeMapPlace.longitude
                }`}
              />
            ) : (
              <span className="text-sm text-muted-foreground px-4 text-center">
                {locale === "vi"
                  ? "Chọn một địa điểm có tọa độ thực tế để xem trên bản đồ."
                  : "Select a place with verified coordinates to preview on map."}
              </span>
            )}
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <ScrapbookEmptyState
          icon={MapPin}
          title={
            locale === "vi"
              ? "Chưa lưu địa điểm nào"
              : "No places on your wishlist yet"
          }
          description={
            locale === "vi"
              ? "Lưu lại quán cà phê, nhà hàng hoặc điểm du lịch hai bạn muốn nắm tay nhau ghé thăm."
              : "Add cafes, restaurants, and travel spots you want to visit together."
          }
          action={
            <Button onClick={() => openModal()}>
              <Plus />
              <span>{locale === "vi" ? "Thêm địa điểm" : "Add Place"}</span>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <PaperNoteCard
              key={p.id}
              paperStyle={p.visit_status === "visited" ? "sticky_cream" : "plain"}
              className="flex flex-col justify-between gap-3"
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <Badge variant="secondary">{p.visit_status}</Badge>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      onClick={() => openModal(p)}
                    >
                      <Edit3 className="size-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7 text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        startTransition(async () => {
                          await deletePlaceAction(p.id);
                          router.refresh();
                        });
                      }}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>

                {p.photo_urls[0] && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.photo_urls[0]}
                    alt={p.name}
                    loading="lazy"
                    className="aspect-video w-full rounded-xl object-cover border border-border"
                  />
                )}

                <h3 className="font-serif text-lg font-semibold">{p.name}</h3>
                {(p.address || p.city) && (
                  <p className="text-xs text-muted-foreground">
                    {[p.address, p.city, p.country].filter(Boolean).join(", ")}
                  </p>
                )}

                {p.estimated_budget !== null && (
                  <div className="text-xs font-medium text-primary">
                    {locale === "vi" ? "Chi phí dự kiến: " : "Est. budget: "}
                    {formatCurrency(p.estimated_budget, p.currency, locale)}
                  </div>
                )}

                {p.visit_date && (
                  <div className="text-xs text-emerald-700">
                    {locale === "vi" ? "Đã ghé ngày: " : "Visited: "}
                    {formatLocalizedDate(p.visit_date, locale)}
                  </div>
                )}

                {p.notes && (
                  <p className="text-sm text-muted-foreground">{p.notes}</p>
                )}

                {p.website_url && (
                  <a
                    href={p.website_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    <ExternalLink className="size-3" />
                    <span>Website</span>
                  </a>
                )}
              </div>

              <div className="flex justify-end border-t border-border/60 pt-2.5">
                <AuthorBadge
                  profileId={p.author_profile_id}
                  profiles={profiles}
                />
              </div>
            </PaperNoteCard>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? locale === "vi"
                  ? "Chỉnh sửa địa điểm"
                  : "Edit Place"
                : locale === "vi"
                  ? "Thêm địa điểm muốn đến"
                  : "Add Place to Visit"}
            </DialogTitle>
            <DialogDescription>
              {locale === "vi"
                ? "Lưu thông tin địa điểm thực tế (ngân sách ở đây là chi phí ước tính, không tính vào chi tiêu thực tế)."
                : "Estimated budget is stored for planning only and never counted as actual spending."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
            <ProfileAttributionSelect
              profiles={profiles}
              value={authorId}
              onChange={setAuthorId}
              label={locale === "vi" ? "Người lưu" : "Saved by"}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Tên địa điểm *" : "Name *"}</Label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Trạng thái" : "Visit Status"}</Label>
                <select
                  value={visitStatus}
                  onChange={(e) =>
                    setVisitStatus(e.target.value as PlaceVisitStatus)
                  }
                  className="flex h-10 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value="wishlist">Wishlist</option>
                  <option value="planned">Planned</option>
                  <option value="visited">Visited</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Địa chỉ" : "Address"}</Label>
                <Input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Thành phố" : "City"}</Label>
                <Input value={city} onChange={(e) => setCity(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>{locale === "vi" ? "Quốc gia" : "Country"}</Label>
                <Input
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi"
                    ? `Dự kiến (${defaultCurrency})`
                    : `Est. Budget (${defaultCurrency})`}
                </Label>
                <Input
                  type="number"
                  min="0"
                  step="any"
                  value={budgetStr}
                  onChange={(e) => setBudgetStr(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Latitude (optional)</Label>
                <Input
                  type="number"
                  step="any"
                  value={latStr}
                  onChange={(e) => setLatStr(e.target.value)}
                  placeholder="10.7769"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>Longitude (optional)</Label>
                <Input
                  type="number"
                  step="any"
                  value={lngStr}
                  onChange={(e) => setLngStr(e.target.value)}
                  placeholder="106.7009"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <Label>Website URL</Label>
                <Input
                  type="url"
                  value={websiteUrl}
                  onChange={(e) => setWebsiteUrl(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label>
                  {locale === "vi" ? "Ngày ghé thăm" : "Visit Date"}
                </Label>
                <Input
                  type="date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label>{locale === "vi" ? "Ghi chú" : "Notes"}</Label>
              <Textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <MediaUploader
              folder="places"
              multiple
              existingUrls={photoUrls}
              onUploaded={(files) =>
                setPhotoUrls((prev) => [...prev, ...files.map((f) => f.url)])
              }
              onRemoveUrl={(u) =>
                setPhotoUrls((prev) => prev.filter((x) => x !== u))
              }
            />

            <DialogFooter>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="animate-spin" />}
                <span>{locale === "vi" ? "Lưu địa điểm" : "Save Place"}</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
