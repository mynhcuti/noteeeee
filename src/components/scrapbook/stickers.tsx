"use client";
import { useLocale } from "next-intl";
export function Stickers({ add }: { add: (value: string) => void }) {
  const vi = useLocale() === "vi";
  return (
    <div
      role="group"
      aria-label={vi ? "Dán hình" : "Add stickers"}
      className="flex flex-wrap gap-1"
    >
      {["🐶", "🐱", "🐾", "💌", "🌷", "🎀", "🧁", "🌙"].map((symbol) => (
        <button
          type="button"
          key={symbol}
          className="size-11 rounded-2xl text-xl hover:bg-secondary active:scale-90 transition"
          onClick={() => add(symbol)}
        >
          {symbol}
        </button>
      ))}
    </div>
  );
}
