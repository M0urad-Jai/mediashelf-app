import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center px-4 text-center">
      <div>
        <div className="font-display text-6xl font-semibold bg-accent-gradient bg-clip-text text-transparent mb-3">
          404
        </div>
        <p className="text-ink-soft mb-6">That page isn&apos;t on the shelf.</p>
        <Link href="/" className="btn-primary">Back to your library</Link>
      </div>
    </div>
  );
}
