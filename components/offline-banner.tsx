"use client";
import { useOffline } from "next/offline";

export function OfflineBanner() {
  const offline = useOffline();
  if (!offline) return null;
  return (
    <div className="mx-auto mt-2 w-full max-w-lg px-4">
      <p className="rounded-lg bg-amber-500/15 px-3 py-2 text-center text-xs text-amber-200">
        You&apos;re offline — anything you save will send when you reconnect.
      </p>
    </div>
  );
}
