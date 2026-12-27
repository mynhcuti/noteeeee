"use client";

import React from "react";
import { usePathname } from "next/navigation";
import {
  PiggyBank, Coffee, HeartHandshake, MapPinned, NotebookPen, Flower2, Ticket, Star, UserRound, Mail, Bell, CalendarHeart, Camera,
  CheckCircle2,
  Eye,
  Heart,
  HelpCircle,
  MessageCircleHeart,
  Pin,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  ConfirmationStatus,
  PaperStyle,
  RelationshipProfile,
  SupportedLocale,
} from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";

import { Buddies } from "@/components/scrapbook/buddies";

export function WashiTape({
  variant = "pink",
  tilt = "left",
  className,
}: {
  variant?: "pink" | "cream";
  tilt?: "left" | "right" | "flat";
  className?: string;
}) {
  const rotateClass =
    tilt === "left"
      ? "-rotate-2"
      : tilt === "right"
        ? "rotate-2"
        : "rotate-0";
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none h-5 w-24 rounded-xs select-none",
        variant === "pink" ? "washi-tape" : "washi-tape-cream",
        rotateClass,
        className
      )}
    />
  );
}

export function PolaroidCard({
  imageUrl,
  alt,
  caption,
  dateLabel,
  tilt = "none",
  showTape = true,
  className,
  children,
  onClick,
}: {
  imageUrl?: string | null;
  alt: string;
  caption?: string | null;
  dateLabel?: string | null;
  tilt?: "left" | "right" | "none";
  showTape?: boolean;
  className?: string;
  children?: React.ReactNode;
  onClick?: () => void;
}) {
  const tiltClass =
    tilt === "left"
      ? "-rotate-1 hover:rotate-0"
      : tilt === "right"
        ? "rotate-1 hover:rotate-0"
        : "";

  return (
    <div
      onClick={onClick}
      className={cn(
        "polaroid-frame relative rounded-xl transition-transform duration-200",
        tiltClass,
        onClick && "cursor-pointer",
        className
      )}
    >
      {showTape && (
        <WashiTape
          variant={tilt === "right" ? "cream" : "pink"}
          tilt={tilt === "right" ? "right" : "left"}
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10"
        />
      )}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-secondary/60">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageUrl}
            alt={alt}
            loading="lazy"
            className="size-full object-cover"
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground">
            <Heart className="size-6 text-primary-pink" />
            <span className="font-hand text-base">{alt}</span>
          </div>
        )}
      </div>
      {(caption || dateLabel || children) && (
        <div className="mt-3 flex flex-col gap-1 px-1">
          {caption && (
            <p className="font-hand text-lg leading-snug text-foreground line-clamp-2">
              {caption}
            </p>
          )}
          {dateLabel && (
            <span className="text-xs text-muted-foreground">{dateLabel}</span>
          )}
          {children}
        </div>
      )}
    </div>
  );
}

const PAPER_STYLES: Record<PaperStyle, string> = {
  plain: "bg-card border-border",
  lined: "lined-paper border-border",
  sticky_pink: "bg-secondary/90 border-primary-pink/40",
  sticky_cream: "bg-cream/95 border-amber-200/70",
  craft: "bg-[#EFE4D4] dark:bg-[#332A24] border-[#DECBB3] dark:border-[#4A3D34]",
};

export function PaperNoteCard({
  paperStyle = "plain",
  pinned = false,
  className,
  children,
}: {
  paperStyle?: PaperStyle;
  pinned?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "paper-sheet relative rounded-2xl border p-5 shadow-xs transition-shadow hover:shadow-md",
        PAPER_STYLES[paperStyle],
        className
      )}
    >
      {pinned && (
        <span
          title="Pinned"
          className="absolute -top-2.5 right-5 inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs"
        >
          <Pin className="size-3.5" />
        </span>
      )}
      {children}
    </div>
  );
}

export function DecorativeDivider({ label }: { label?: string }) {
  return (
    <div className="my-6 flex items-center gap-3">
      <div className="h-px flex-1 bg-border" />
      <span className="inline-flex items-center gap-1.5 font-hand text-base text-muted-foreground">
        <Heart className="size-3.5 fill-primary-pink text-primary-pink" />
        {label}
      </span>
      <div className="h-px flex-1 bg-border" />
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  actions?: React.ReactNode;
}) {
  const path=usePathname();
  const emblem:Record<string,typeof Sparkles>={
    "/budget":PiggyBank,"/food-lifestyle":Coffee,"/promises":HeartHandshake,"/places":MapPinned,
    "/notes":Pin,"/journal":NotebookPen,"/care-tracker":Flower2,"/events":Ticket,
    "/bucket-list":Star,"/profile":UserRound,"/memory-capsules":Mail,"/notifications":Bell,
    "/calendar":CalendarHeart,"/albums":Camera,"/tasks":CheckCircle2,"/preferences":Heart
  };
  const Emblem=emblem[path]??Sparkles;
  return (
    <header className="book-heading mb-6 flex flex-col gap-4 border-b border-border/80 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-1.5">
        {badge && (
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-secondary px-3 py-0.5 text-xs font-medium text-foreground border border-border">
            <Emblem className="size-5 text-primary" />
            <span>{badge}</span>
          </div>
        )}
        <h1 className="font-serif text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {["/albums","/timeline","/gifts","/memory-capsules","/events","/calendar","/notifications"].includes(path)&&
        <Buddies className="hidden xl:block w-32 shrink-0 self-center" mood={["/albums","/timeline"].includes(path)?"camera":path==="/gifts"?"gift":path==="/events"||path==="/calendar"?"party":"mail"}/>}
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}

export function ScrapbookEmptyState({
  icon: Icon = Heart,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="relative flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-card/70 px-6 py-12 text-center">
      <WashiTape
        variant="cream"
        tilt="left"
        className="absolute -top-2.5 left-1/2 -translate-x-1/2"
      />
      <Buddies mood="wait" className="w-32" />
      <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary text-primary">
        <Icon className="size-6" />
      </div>
      <div className="flex max-w-md flex-col gap-1">
        <h3 className="font-serif text-lg font-semibold text-foreground">
          {title}
        </h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function VerificationBadge({
  status,
  locale = "vi",
}: {
  status: ConfirmationStatus;
  locale?: SupportedLocale;
}) {
  const labels: Record<ConfirmationStatus, { vi: string; en: string }> = {
    confirmed: { vi: "Đã xác nhận", en: "Confirmed" },
    expressed: { vi: "Cô ấy chia sẻ", en: "Personally expressed" },
    observation: { vi: "Quan sát", en: "Observation" },
    unverified: { vi: "Chưa kiểm chứng", en: "Unverified" },
  };

  const styles: Record<ConfirmationStatus, string> = {
    confirmed:
      "bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-800",
    expressed:
      "bg-secondary text-foreground border-primary-pink/50",
    observation:
      "bg-cream text-foreground border-amber-300/60",
    unverified:
      "bg-muted/60 text-muted-foreground border-border",
  };

  const Icon =
    status === "confirmed"
      ? CheckCircle2
      : status === "expressed"
        ? MessageCircleHeart
        : status === "observation"
          ? Eye
          : HelpCircle;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[status]
      )}
    >
      <Icon className="size-3" />
      {labels[status][locale]}
    </span>
  );
}

export function AuthorBadge({
  profileId,
  profiles,
}: {
  profileId: string | null | undefined;
  profiles: RelationshipProfile[];
}) {
  const profile = profiles.find((p) => p.id === profileId);
  if (!profile) return null;

  return (
    <Badge
      variant="outline"
      className="gap-1.5 text-xs font-normal bg-card/80"
    >
      <span
        className="size-2 rounded-full"
        style={{ backgroundColor: profile.profile_color || "#E8A0B5" }}
      />
      <span>{profile.nickname || profile.display_name}</span>
    </Badge>
  );
}

export function ProfileAttributionSelect({
  profiles,
  value,
  onChange,
  label,
  required = true,
  error,
}: {
  profiles: RelationshipProfile[];
  value: string;
  onChange: (profileId: string) => void;
  label: string;
  required?: boolean;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="flex items-center gap-1.5">
        <UserCheck className="size-3.5 text-primary" />
        <span>
          {label}
          {required ? " *" : ""}
        </span>
      </Label>
      <div className="grid grid-cols-2 gap-2.5">
        {profiles.map((profile) => {
          const selected = value === profile.id;
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => onChange(profile.id)}
              className={cn(
                "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all cursor-pointer",
                selected
                  ? "border-primary bg-secondary/90 font-medium text-foreground ring-2 ring-primary/25"
                  : "border-border bg-card text-muted-foreground hover:bg-secondary/40 hover:text-foreground"
              )}
            >
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white shadow-xs"
                style={{ backgroundColor: profile.profile_color || "#C97895" }}
              >
                {(profile.nickname || profile.display_name)
                  .slice(0, 1)
                  .toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-foreground font-medium">
                  {profile.display_name}
                </div>
                {profile.nickname && (
                  <div className="truncate text-xs text-muted-foreground">
                    {profile.nickname}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
