export default function Loading() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
      <div className="size-10 animate-spin rounded-full border-4 border-neutral-300 border-t-brand-500" />
    </div>
  );
}
