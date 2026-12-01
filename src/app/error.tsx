"use client";
import { ErrorState } from "@/components/ui/Layout";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <ErrorState message="This page could not be shown." onRetry={retry} />
    </div>
  );
}
