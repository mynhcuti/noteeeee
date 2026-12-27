import { Buddies } from "@/components/scrapbook/buddies";
import { Skeleton } from "@/components/ui/primitives";

export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-6"><Buddies mood="wait" className="mx-auto w-40 animate-pulse" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    </div>
  );
}
