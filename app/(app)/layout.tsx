import { Suspense } from "react";
import Link from "next/link";
import { Settings } from "lucide-react";
import { BottomNav, BottomNavView } from "@/components/bottom-nav";
import { OfflineBanner } from "@/components/offline-banner";
import { PageSkeleton } from "@/components/page-skeleton";
import { requireOnboarded } from "@/lib/session";

async function Gate({ children }: { children: React.ReactNode }) {
  await requireOnboarded();
  return children;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <header className="mx-auto flex w-full max-w-lg items-center justify-between px-4 pt-[max(env(safe-area-inset-top),0.75rem)]">
        <Link href="/today" className="font-semibold tracking-tight">🦇 Gym Goth</Link>
        <Link href="/settings" aria-label="Settings" className="p-1 text-muted-foreground"><Settings className="size-5" /></Link>
      </header>
      <Suspense><OfflineBanner /></Suspense>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 pt-3 pb-24">
        <Suspense fallback={<PageSkeleton />}><Gate>{children}</Gate></Suspense>
      </main>
      <Suspense fallback={<BottomNavView path="" />}><BottomNav /></Suspense>
    </>
  );
}
