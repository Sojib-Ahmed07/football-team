"use client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const dbMissing = error.message.includes("DATABASE_URL");
  return (
    <div className="card mx-auto max-w-lg space-y-3 text-center">
      <h1 className="text-xl font-bold">Something went wrong</h1>
      <p className="text-sm text-zinc-400">
        {dbMissing
          ? "The database isn't connected. Add DATABASE_URL to .env.local and restart `npm run dev`."
          : error.message || "Unexpected error."}
      </p>
      <button className="btn-primary" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
