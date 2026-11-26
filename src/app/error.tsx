"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="max-w-sm text-sm text-neutral-600">
        We could not complete that. Please try again — if the problem continues, contact us and we will help.
      </p>
      <button type="button" onClick={reset} className="btn btn-primary">Try again</button>
    </main>
  );
}
