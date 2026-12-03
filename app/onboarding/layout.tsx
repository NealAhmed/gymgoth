import { Suspense } from "react";

export default function OnboardingLayout({ children }: LayoutProps<"/onboarding">) {
  return (
    <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-muted" />}>{children}</Suspense>
    </main>
  );
}
