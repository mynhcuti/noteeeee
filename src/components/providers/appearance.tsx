"use client";
import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";

const themes = [
  ["berry", "Strawberry Milk", "#ffa6bf"],
  ["matcha", "Matcha Latte", "#9ec8a4"],
  ["blue", "Blueberry", "#afbdfa"],
  ["peach", "Peach Soda", "#ffb386"],
  ["night", "Midnight Love", "#48364e"],
  ["teddy", "Teddy Bear", "#c69977"],
];
const key = "scrapbook-look";
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}
function read() {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}
export function useAppearance() {
  const [theme = "berry", motion, paper = "dots", pets] = useSyncExternalStore(
    subscribe,
    read,
    () => "berry::dots:",
  ).split(":");
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme || "berry";
    root.classList.toggle("dark", theme === "night");
    root.dataset.paper = paper;
    root.classList.toggle("still", motion === "still");
    root.classList.toggle("hide-pets", pets === "off");
  }, [theme, motion, paper, pets]);
  return { theme: theme || "berry", still: motion === "still", paper, pets };
}

export function Appearance() {
  const vi = useLocale() === "vi";
  const { theme, still, paper, pets } = useAppearance();
  function save(color = theme, stop = still, texture = paper, hide = pets) {
    localStorage.setItem(
      key,
      [color, stop ? "still" : "", texture, hide].join(":"),
    );
    window.dispatchEvent(new Event("storage"));
  }
  return (
    <section className="scrapbook-card rounded-3xl p-5 space-y-4">
      <h2 className="font-serif text-xl font-bold">
        {vi
          ? "Trang trí sổ trên thiết bị này"
          : "Decorate this device’s scrapbook"}
      </h2>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {themes.map(([id, name, color]) => (
          <button
            key={id}
            aria-pressed={theme === id}
            className="flex items-center gap-2 rounded-2xl border p-3 text-sm aria-pressed:border-primary aria-pressed:bg-secondary"
            onClick={() => save(id)}
          >
            <span
              className="size-6 shrink-0 rounded-full"
              style={{ background: color }}
            />
            {name}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-5 text-sm">
        <label>
          {vi ? "Nền giấy " : "Paper "}
          <select
            className="bg-card border rounded-lg p-2"
            value={paper}
            onChange={(e) => save(theme, still, e.target.value)}
          >
            <option value="dots">{vi ? "Chấm bi" : "Dots"}</option>
            <option value="grid">{vi ? "Ca rô" : "Gingham"}</option>
            <option value="plain">{vi ? "Trơn" : "Plain"}</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={still}
            onChange={() => save(theme, !still)}
          />{" "}
          {vi ? "Giảm chuyển động" : "Reduce motion"}
        </label>
        <label>
          <input
            type="checkbox"
            checked={pets !== "off"}
            onChange={() =>
              save(theme, still, paper, pets === "off" ? "" : "off")
            }
          />{" "}
          {vi ? "Hiện Cún và Miu" : "Show Pup and Kitty"}
        </label>
      </div>
    </section>
  );
}
