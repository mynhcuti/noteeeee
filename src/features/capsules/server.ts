import type {
  MemoryCapsuleItemRecord,
  MemoryCapsuleRecord,
} from "@/types/database";

export function sanitizeCapsulesWithServerClock(
  capsules: MemoryCapsuleRecord[],
  items: MemoryCapsuleItemRecord[]
): MemoryCapsuleRecord[] {
  const itemsByCapsule = new Map<string, MemoryCapsuleItemRecord[]>();
  for (const item of items) {
    const arr = itemsByCapsule.get(item.capsule_id) ?? [];
    arr.push(item);
    itemsByCapsule.set(item.capsule_id, arr);
  }

  const serverNowMs = new Date().getTime();
  return capsules.map((cap) => {
    const canUnlockNow = new Date(cap.unlock_at).getTime() <= serverNowMs;
    return {
      ...cap,
      can_unlock_now: canUnlockNow,
      items:
        cap.is_opened && canUnlockNow
          ? itemsByCapsule.get(cap.id) ?? []
          : [],
    };
  });
}
