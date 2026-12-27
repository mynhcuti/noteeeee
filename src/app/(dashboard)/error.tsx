"use client";

import { Buddies } from "@/components/scrapbook/buddies";
import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="scrapbook-card mx-auto my-12 flex max-w-lg flex-col items-center gap-4 rounded-2xl p-8 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-destructive/15 text-destructive">
        <AlertTriangle className="size-6" />
      </div>
      <Buddies mood="sad" className="w-40" /><h2 className="font-serif text-xl font-semibold text-foreground">
        Không thể tải trang này / Unable to load this section
      </h2>
      <p className="text-sm text-muted-foreground">
        {error.message ||
          "Đã xảy ra sự cố tạm thời khi kết nối dữ liệu. Hãy thử tải lại."}
      </p>
      <Button onClick={reset} variant="secondary">
        <RotateCcw />
        <span>Thử lại / Try again</span>
      </Button>
    </div>
  );
}
