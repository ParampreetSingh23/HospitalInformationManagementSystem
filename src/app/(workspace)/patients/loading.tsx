export default function LoadingPatients() {
  return (
    <div role="status" className="space-y-5">
      <span className="sr-only">Loading patient records…</span>
      <div className="h-9 w-48 animate-pulse rounded-lg bg-surface" />
      <div className="h-72 animate-pulse rounded-2xl bg-surface" />
    </div>
  );
}
