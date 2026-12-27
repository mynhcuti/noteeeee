"use client";

import { useAppearance } from "./appearance";
import React, { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { LenisProvider } from "./lenis-provider";

interface AppProvidersProps {
  children: React.ReactNode;
  reduceMotion?: boolean;
}

export function AppProviders({
  children,
  reduceMotion = false,
}: AppProvidersProps) {
  const { still } = useAppearance();
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <LenisProvider forceReducedMotion={reduceMotion || still}>
        {children}
        <Toaster
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{
            className: "font-sans border border-border",
          }}
        />
      </LenisProvider>
    </QueryClientProvider>
  );
}
