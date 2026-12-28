"use client";
import { Pocket } from "./pocket";
import { Buddies } from "@/components/scrapbook/buddies";

import React, { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  BarChart3,
  Bell,

  BookOpen,
  CalendarDays,
  CalendarHeart,
  CheckSquare,
  Compass,
  Gift,
  Globe,
  HandHeart,
  Handshake,
  Heart,
  Hourglass,
  Images,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Milestone,
  NotebookPen,
  Search,
  Settings,
  Sparkles,
  UserRound,
  Users,
  Utensils,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { WorkspaceContextData } from "@/types/database";
import {
  setActiveProfileCookieAction,
  signOutAction,
} from "@/features/auth/actions";
import { switchLocaleAction } from "@/i18n/actions";
import { Button } from "@/components/ui/button";

interface NavItem {
  key: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

interface NavGroup {
  groupKey: string;
  items: NavItem[];
}

export function AppShell({
  context,
  children,
}: {
  context: WorkspaceContextData;
  children: React.ReactNode;
}) {
  const tNav = useTranslations("nav");
  const tApp = useTranslations("app");
  const tAuth = useTranslations("auth");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const navGroups: NavGroup[] = [
    {
      groupKey: "overview",
      items: [
        { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
        { key: "calendar", href: "/calendar", icon: CalendarHeart },
        {
          key: "notifications",
          href: "/notifications",
          icon: Bell,
          badgeCount: context.unreadNotificationsCount,
        },
      ],
    },
    {
      groupKey: "herProfile",
      items: [
        { key: "profile", href: "/profile", icon: UserRound },
        { key: "preferences", href: "/preferences", icon: Heart },
        { key: "foodLifestyle", href: "/food-lifestyle", icon: Utensils },
        { key: "importantPeople", href: "/important-people", icon: Users },
        { key: "giftsHistory", href: "/gifts", icon: Gift },
        { key: "notes", href: "/notes", icon: NotebookPen },
      ],
    },
    {
      groupKey: "ourMemories",
      items: [
        { key: "journal", href: "/journal", icon: BookOpen },
        { key: "albums", href: "/albums", icon: Images },
        { key: "timeline", href: "/timeline", icon: Milestone },
        { key: "memoryCapsules", href: "/memory-capsules", icon: Hourglass },
      ],
    },
    {
      groupKey: "planning",
      items: [
        { key: "tasks", href: "/tasks", icon: CheckSquare },
        { key: "events", href: "/events", icon: CalendarDays },
        { key: "places", href: "/places", icon: MapPin },
        { key: "promises", href: "/promises", icon: Handshake },
        { key: "bucketList", href: "/bucket-list", icon: Compass },
        { key: "budget", href: "/budget", icon: Wallet },
        { key: "careTracker", href: "/care-tracker", icon: HandHeart },
      ],
    },
    {
      groupKey: "intelligence",
      items: [
        { key: "aiAssistant", href: "/ai-assistant", icon: Sparkles },
        { key: "search", href: "/search", icon: Search },
        { key: "statistics", href: "/statistics", icon: BarChart3 },
      ],
    },
    {
      groupKey: "system",
      items: [{ key: "settings", href: "/settings", icon: Settings }],
    },
  ];

  // Global Ctrl+K / Cmd+K shortcut to Smart Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        router.push("/search");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  const handleSwitchProfile = (profileId: string) => {
    startTransition(async () => {
      await setActiveProfileCookieAction(profileId);
      router.refresh();
    });
  };

  const handleSwitchLocale = () => {
    const nextLocale = locale === "vi" ? "en" : "vi";
    startTransition(async () => {
      await switchLocaleAction(nextLocale);
      router.refresh();
    });
  };

  const renderSidebarContent = (onNavigate?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 px-5 py-5 border-b border-border/80">
        <div className="flex w-16 shrink-0 items-center justify-center rounded-2xl bg-secondary border border-border text-primary shadow-xs">
          <Buddies className="w-16 shrink-0" />
        </div>
        <div className="min-w-0 flex-1">
          <Link prefetch={false}
            href="/dashboard"
            onClick={onNavigate}
            className="block truncate font-serif text-lg font-semibold text-foreground"
          >
            {context.workspace.name}
          </Link>
          <p className="truncate font-hand text-sm text-muted-foreground">
            {context.workspace.tagline}
          </p>
        </div>
      </div>

      <nav
        data-lenis-prevent
        className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-5"
      >
        {navGroups.map((group) => (
          <div key={group.groupKey} className="flex flex-col gap-1">
            <div className="px-3 text-[11px] font-semibold tracking-wide text-muted-foreground/85">
              {tNav(`groups.${group.groupKey}`)}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive =
                pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link prefetch={false}
                  key={item.key}
                  href={item.href}
                  onClick={onNavigate}
                  className={cn(
                    "flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm transition-colors",
                    isActive
                      ? "bg-secondary font-semibold text-foreground border border-primary-pink/40 shadow-2xs"
                      : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground"
                  )}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        isActive ? "text-primary" : "text-muted-foreground"
                      )}
                    />
                    <span className="truncate">
                      {tNav(`items.${item.key}`)}
                    </span>
                  </span>
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                      {item.badgeCount > 99 ? "99+" : item.badgeCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="border-t border-border/80 p-3">
        <form action={signOutAction}>
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="w-full justify-start text-muted-foreground hover:text-destructive"
          >
            <LogOut />
            <span>{tAuth("signOut")}</span>
          </Button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="book-shell min-h-screen flex">
      {/* Persistent Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col border-r border-border bg-card/85 backdrop-blur-xs sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile & Tablet Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-foreground/35 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-card border-r border-border shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 bg-background/90 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu />
            </Button>

            <Link prefetch={false}
              href="/search" aria-label={tApp("searchPlaceholder")}
              className="flex items-center gap-2 rounded-xl border border-border bg-card px-3 py-1.5 text-xs sm:text-sm text-muted-foreground hover:border-primary-pink transition-colors max-w-[200px] sm:max-w-xs"
            >
              <Search className="size-3.5 text-primary shrink-0" />
              <span className="truncate">{tApp("searchPlaceholder")}</span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {/* Active Attribution Switcher (Person A / Person B) */}
            <div
              className="flex items-center gap-1 rounded-xl border border-border bg-card p-1"
              title={tApp("writingAs")}
            >
              <span className="hidden xl:inline px-2 text-xs text-muted-foreground">
                {tApp("writingAs")}:
              </span>
              {context.profiles.map((prof) => {
                const isSelected = context.activeProfileId === prof.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    disabled={isPending}
                    onClick={() => handleSwitchProfile(prof.id)}
                    className={cn(
                      "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                      isSelected
                        ? "bg-secondary text-foreground shadow-2xs border border-primary-pink/40"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span
                      className="size-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: prof.profile_color || "#E8A0B5",
                      }}
                    />
                    <span className="max-w-22 truncate">
                      {prof.nickname || prof.display_name}
                    </span>
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={handleSwitchLocale}
              title="Switch Language"
            >
              <Globe />
              <span className="uppercase">{locale}</span>
            </Button>

            <Button variant="outline" size="icon" asChild>
              <Link prefetch={false} href="/notifications" aria-label="Notifications" className="relative">
                <Bell />
                {context.unreadNotificationsCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                    {context.unreadNotificationsCount > 9
                      ? "9+"
                      : context.unreadNotificationsCount}
                  </span>
                )}
              </Link>
            </Button>
          </div>
        </header>

        <Pocket menu={()=>setMobileMenuOpen(true)} />
        <main data-page={pathname.slice(1)} className="max-lg:pb-28 mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
