/** Placeholder shown instantly while a signed-in page streams in its data. */
export function PageSkeleton() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-6 w-40 rounded bg-muted" />
      <div className="aspect-[4/3] rounded-xl bg-muted" />
      <div className="h-32 rounded-xl bg-muted" />
    </div>
  );
}
