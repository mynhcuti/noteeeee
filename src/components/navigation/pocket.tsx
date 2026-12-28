"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale } from "next-intl";
import { useEffect, useEffectEvent, useState } from "react";
import {
  CalendarHeart,
  House,
  Images,
  Menu,
  Plus,
  BookHeart,
  StickyNote,
  Mail,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export function useQuickCreate(open: () => void) {
  const create = useEffectEvent(open);
  useEffect(() => {
    function check() {
      if (location.hash !== "#new") return;
      history.replaceState(
        history.state,
        "",
        location.pathname + location.search,
      );
      create();
    }
    window.addEventListener("hashchange", check);
    const frame = requestAnimationFrame(check);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", check);
    };
  }, []);
}
export function Pocket({ menu }: { menu: () => void }) {
  const vi = useLocale() === "vi";
  const path = usePathname();
  const [show, setShow] = useState(false);
  const items = [
    ["/albums", Images, vi ? "Kỷ niệm" : "Memory"],
    ["/journal", BookHeart, vi ? "Nhật ký" : "Journal"],
    ["/notes", StickyNote, vi ? "Ghi chú" : "Note"],
    ["/memory-capsules", Mail, vi ? "Thư hẹn ngày mở" : "Scheduled letter"],
  ] as const;
  const add = vi ? "Thêm nhanh" : "Quick add";
  return (
    <>
      <nav
        className="pocket fixed bottom-0 inset-x-0 z-40 grid grid-cols-5 bg-card lg:hidden"
        aria-label={vi ? "Lối tắt" : "Shortcuts"}
      >
        <Link prefetch={false}
          aria-current={path === "/dashboard" ? "page" : undefined}
          href="/dashboard"
        >
          <House />
          {vi ? "Nhà mình" : "Home"}
        </Link>
        <Link prefetch={false}
          aria-current={path === "/albums" ? "page" : undefined}
          href="/albums"
        >
          <Images />
          Album
        </Link>
        <button aria-label={add} onClick={() => setShow(true)}>
          <Plus />
        </button>
        <Link prefetch={false}
          aria-current={path === "/calendar" ? "page" : undefined}
          href="/calendar"
        >
          <CalendarHeart />
          {vi ? "Lịch hẹn" : "Calendar"}
        </Link>
        <button onClick={menu}>
          <Menu />
          {vi ? "Thêm" : "More"}
        </button>
      </nav>
      <Dialog open={show} onOpenChange={setShow}>
        <DialogContent>
          <DialogTitle>{add}</DialogTitle>
          {items.map(([url, Icon, label]) => (
            <Link prefetch={false}
              key={url}
              href={url + "#new"}
              className="flex gap-3 rounded-2xl bg-secondary p-4"
              onClick={(e) => {
                setShow(false);
                if (path === url) {
                  e.preventDefault();
                  window.location.hash = "new";
                }
              }}
            >
              <Icon />
              {label}
            </Link>
          ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
