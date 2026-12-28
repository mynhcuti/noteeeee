"use client";
import { celebrate } from "@/components/scrapbook/celebrate";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import Link from "next/link";
import { toast } from "sonner";
import { Mail, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveJournalEntryAction } from "@/features/memories/actions";
import type { JournalEntryRecord, RelationshipProfile } from "@/types/database";
import { sendHeartAction } from "./actions";

const questions = [
  ["Hôm nay có điều gì làm cậu mỉm cười?", "What made you smile today?"],
  [
    "Nếu được sống lại một ngày bên nhau, cậu chọn ngày nào?",
    "Which day together would you relive?",
  ],
  ["Cuối tuần này mình đi đâu nhỉ?", "Where should we go this weekend?"],
  ["Cậu muốn được ôm nhất vào lúc nào?", "When do you most want a hug?"],
  ["Món nào làm cậu nhớ đến hai đứa?", "Which dish reminds you of us?"],
  ["Có điều gì cậu muốn hai đứa cùng thử?", "What should we try together?"],
  ["Hôm nay mình có thể làm gì cho cậu?", "What can I do for you today?"],
  ["Lần đầu gặp nhau cậu đã nghĩ gì?", "What was your first impression of me?"],
  [
    "Cậu thích thói quen nhỏ nào của mình?",
    "Which little habit of mine do you like?",
  ],
  ["Điều gì khiến cậu thấy được yêu thương?", "What makes you feel loved?"],
];
const moods = [
  ["happy", "😊", "Vui", "Happy"],
  ["romantic", "🥰", "Thương", "Loving"],
  ["peaceful", "😌", "Bình yên", "Peaceful"],
  ["thoughtful", "🥺", "Suy tư", "Thoughtful"],
  ["nostalgic", "😿", "Nhớ", "Nostalgic"],
];
export type Day = {
  today: string;
  hour: number;
  growth: number;
  answers: JournalEntryRecord[];
  flashbacks: {
    title: string;
    date: string;
    href: string;
    url?: string | null;
  }[];
};

export function Daily({
  day,
  profiles,
  author,
}: {
  day: Day;
  profiles: RelationshipProfile[];
  author: string;
}) {
  const vi = useLocale() === "vi";
  const question =
    questions[Math.floor(Date.parse(day.today) / 86400000) % questions.length][
      vi ? 0 : 1
    ];
  const mine = day.answers.find((a) => a.author_profile_id === author);
  const [answer, setAnswer] = useState(mine?.content ?? "");
  const [mood, setMood] = useState(mine?.mood ?? "");
  const [busy, start] = useTransition();
  const router = useRouter();
  const level = Math.floor(Math.sqrt(day.growth));
  const [sent, setSent] = useState(false);
  function save() {
    start(async () => {
      const res = await saveJournalEntryAction({
        id: mine?.id,
        authorProfileId: author,
        entryDate: day.today,
        title: question,
        content: answer.trim() || moods.find((m) => m[0] === mood)?.[1] || "",
        mood,
        photoUrls: mine?.photo_urls ?? [],
        tags: mine?.tags ?? ["daily-paws"],
        isFavorite: mine?.is_favorite ?? false,
        weather: mine?.weather ?? undefined,
        location: mine?.location ?? undefined,
        relatedEventId: mine?.related_event_id,
      });
      if (!res.ok) return void toast.error(res.error);
      celebrate("♥", 5);
      toast.success(vi ? "Đã lưu vào nhật ký ♡" : "Saved to the journal ♡");
      router.refresh();
    });
  }
  return (
    <div className="daily">
      <div className="scrapbook-card space-y-3">
        <h2 className="font-serif text-2xl font-bold">{question}</h2>
        <div className="flex gap-1 flex-wrap">
          {moods.map(([id, icon, v, e]) => (
            <button
              key={id}
              aria-label={vi ? v : e}
              title={vi ? v : e}
              aria-pressed={mood === id}
              onClick={() => setMood(id)}
              className="size-11 rounded-full text-2xl aria-pressed:bg-secondary aria-pressed:ring-2 aria-pressed:ring-primary"
            >
              {icon}
            </button>
          ))}
        </div>
        <textarea
          className="w-full resize-y"
          aria-label={question}
          placeholder={vi ? "Kể mình nghe nhé…" : "Tell me about it…"}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
        />
        <Button
          disabled={busy || !author || (!mood && !answer.trim())}
          onClick={save}
        >
          {vi ? "Lưu vào nhật ký" : "Save to journal"}
        </Button>
        {profiles.map((p) => {
          const entry = day.answers.find((a) => a.author_profile_id === p.id);
          return (
            entry && (
              <p key={p.id} className="line-clamp-3 text-sm">
                <strong>{p.nickname || p.display_name}</strong>{" "}
                {moods.find((m) => m[0] === entry.mood)?.[1]} {entry.content}
              </p>
            )
          );
        })}
      </div>
      <div className="scrapbook-card flex flex-col justify-center gap-4 text-center">
        <div className="text-5xl">
          {["🌱", "🌿", "🌷", "🌻", "🌳", "🌸"][Math.min(level, 5)]}
        </div>
        <h2 className="font-serif text-2xl font-bold">
          {vi ? "Vườn của hai đứa" : "Our garden"} · {level + 1}
        </h2>
        <progress
          aria-label={vi ? "Vườn chung" : "Our garden"}
          className="w-full accent-primary"
          value={day.growth - level ** 2}
          max={level * 2 + 1}
        />
        <p className="text-sm text-muted-foreground">
          {vi
            ? `Thêm ${(level + 1) ** 2 - day.growth} kỷ niệm, ghi chú hoặc trang nhật ký để vườn lớn lên.`
            : `Add ${(level + 1) ** 2 - day.growth} memories, notes or journal entries to grow.`}
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button
            disabled={busy || sent}
            onClick={() =>
              start(async () => {
                if (await sendHeartAction()) {
                  celebrate();
                  setSent(true);
                  toast.success(
                    vi
                      ? "Đã gửi vào hộp thư chung"
                      : "Sent to your shared inbox",
                  );
                } else
                  toast.error(
                    vi
                      ? "Kiểm tra thông báo trong ứng dụng hoặc thử lại sau một phút."
                      : "Check in-app notifications or try again in a minute.",
                  );
              })
            }
          >
            <Heart className={sent ? "fill-current" : ""} />
            {sent ? (vi ? "Đã gửi" : "Sent") : vi ? "Nhớ cậu" : "Miss you"}
          </Button>
          <Button asChild variant="secondary">
            <Link prefetch={false} href="/memory-capsules#new">
              <Mail />
              {vi ? "Viết thư" : "Write a letter"}
            </Link>
          </Button>
        </div>
        {day.flashbacks.length > 0 && (
          <h3 className="font-hand text-xl">
            {vi ? "Ngày này năm ấy" : "On this day"}
          </h3>
        )}
        {day.flashbacks.map((m, i) => (
          <Link prefetch={false}
            key={i}
            href={m.href}
            className="flex gap-2 items-center text-sm text-left"
          >
            {m.url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.url}
                alt=""
                className="size-14 object-cover rounded-xl"
              />
            )}
            {m.date.slice(0, 4)} · {m.title}
          </Link>
        ))}
      </div>
    </div>
  );
}
