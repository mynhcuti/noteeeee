"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Clock, ExternalLink, Loader2, Search } from "lucide-react";
import type { GlobalSearchResultItem } from "@/lib/search/server";
import type { SupportedLocale } from "@/types/database";
import { formatLocalizedDate } from "@/lib/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  PageHeader,
  PaperNoteCard,
  ScrapbookEmptyState,
} from "@/components/scrapbook/primitives";

const RECENT_SEARCH_KEY = "gg_recent_searches";

export function SearchView() {
  const locale = useLocale() as SupportedLocale;

  const [query, setQuery] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [tagFilter, setTagFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<GlobalSearchResultItem[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCH_KEY);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const executeSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim();
    if (!q && !tagFilter.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({
        q,
        module: moduleFilter,
        tag: tagFilter,
        from: dateFrom,
        to: dateTo,
      });
      const res = await fetch(`/api/search?${params.toString()}`);
      const json = (await res.json()) as { results?: GlobalSearchResultItem[] };
      setResults(json.results ?? []);

      if (q) {
        const nextRecents = [
          q,
          ...recentSearches.filter((x) => x !== q),
        ].slice(0, 6);
        setRecentSearches(nextRecents);
        window.localStorage.setItem(
          RECENT_SEARCH_KEY,
          JSON.stringify(nextRecents)
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const grouped = useMemo(() => {
    const map = new Map<string, GlobalSearchResultItem[]>();
    for (const r of results) {
      const arr = map.get(r.module) ?? [];
      arr.push(r);
      map.set(r.module, arr);
    }
    return Array.from(map.entries());
  }, [results]);

  const suggestions =
    locale === "vi"
      ? ["hoa", "sinh nhật", "cà phê", "lời hứa", "kỷ niệm"]
      : ["flowers", "birthday", "coffee", "promise", "anniversary"];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge={locale === "vi" ? "Tìm Kiếm Toàn Cục" : "Global Smart Search"}
        title={
          locale === "vi"
            ? "Tra Cứu Nhanh Toàn Bộ Sổ Lưu Niệm"
            : "Search Everything Across Your Scrapbook"
        }
        subtitle={
          locale === "vi"
            ? "Tìm kiếm phía máy chủ trên tất cả phân hệ sở thích, ghi chú, nhật ký, quà tặng, lời hứa và lịch trình."
            : "Server-side search across preferences, notes, journal, gifts, events, places, promises, and tasks."
        }
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executeSearch();
        }}
        className="scrapbook-card rounded-3xl p-5 flex flex-col gap-4"
      >
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === "vi"
                  ? "Nhập từ khóa cần tìm..."
                  : "Type keywords to search..."
              }
              className="pl-9"
            />
          </div>
          <Button type="submit" disabled={loading}>
            {loading ? <Loader2 className="animate-spin" /> : <Search />}
            <span>{locale === "vi" ? "Tìm kiếm" : "Search"}</span>
          </Button>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="h-9 rounded-xl border border-input bg-card px-3 text-xs"
          >
            <option value="all">
              {locale === "vi" ? "Tất cả phân hệ" : "All Modules"}
            </option>
            <option value="preferences">Preferences</option>
            <option value="food">Food & Lifestyle</option>
            <option value="notes">Notes</option>
            <option value="journal">Journal</option>
            <option value="memories">Memories</option>
            <option value="timeline">Timeline</option>
            <option value="events">Events</option>
            <option value="gifts">Gifts & Wishlist</option>
            <option value="places">Places</option>
            <option value="promises">Promises</option>
            <option value="tasks">Tasks</option>
          </select>

          <Input
            value={tagFilter}
            onChange={(e) => setTagFilter(e.target.value)}
            placeholder={locale === "vi" ? "Lọc theo #tag" : "Filter by #tag"}
            className="h-9 text-xs"
          />
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="h-9 text-xs"
          />
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="h-9 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-muted-foreground">
            {locale === "vi" ? "Gợi ý:" : "Suggestions:"}
          </span>
          {suggestions.map((sug) => (
            <button
              key={sug}
              type="button"
              onClick={() => {
                setQuery(sug);
                void executeSearch(sug);
              }}
              className="rounded-full bg-secondary px-2.5 py-0.5 text-foreground hover:bg-primary hover:text-primary-foreground cursor-pointer transition-colors"
            >
              {sug}
            </button>
          ))}

          {recentSearches.length > 0 && (
            <>
              <span className="ml-3 inline-flex items-center gap-1 text-muted-foreground">
                <Clock className="size-3" />
                {locale === "vi" ? "Gần đây:" : "Recent:"}
              </span>
              {recentSearches.map((rec) => (
                <button
                  key={rec}
                  type="button"
                  onClick={() => {
                    setQuery(rec);
                    void executeSearch(rec);
                  }}
                  className="rounded-full border border-border px-2.5 py-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  {rec}
                </button>
              ))}
            </>
          )}
        </div>
      </form>

      {grouped.length === 0 ? (
        <ScrapbookEmptyState
          icon={Search}
          title={
            locale === "vi"
              ? "Nhập từ khóa để tra cứu dữ liệu đã lưu"
              : "Search your saved relationship records"
          }
          description={
            locale === "vi"
              ? "Kết quả được phân nhóm rõ ràng theo từng mục và không bao giờ tiết lộ các ghi chú đang khóa mật mã."
              : "Results are grouped by module and respect passcode-locked notes."
          }
        />
      ) : (
        <div className="flex flex-col gap-6">
          {grouped.map(([modName, items]) => (
            <div key={modName} className="flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <h2 className="font-serif text-lg font-semibold capitalize">
                  {modName}
                </h2>
                <Badge variant="secondary">{items.length}</Badge>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {items.map((it) => (
                  <Link key={`${modName}-${it.id}`} href={it.href}>
                    <PaperNoteCard
                      paperStyle="plain"
                      className="h-full flex flex-col justify-between gap-2 hover:border-primary"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-medium text-foreground">
                            {it.title}
                          </h3>
                          <ExternalLink className="size-3.5 text-primary shrink-0" />
                        </div>
                        {it.snippet && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                            {it.snippet}
                          </p>
                        )}
                      </div>
                      {it.date && (
                        <span className="text-[11px] text-muted-foreground">
                          {formatLocalizedDate(it.date, locale)}
                        </span>
                      )}
                    </PaperNoteCard>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
