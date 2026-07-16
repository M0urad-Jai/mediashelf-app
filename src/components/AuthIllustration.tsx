import { BookOpen, Film, Disc3, Tv, Sparkles } from "lucide-react";

// Purely decorative — no real artwork asset, just gradient blocks and
// floating media icons to fill the "simple illustration on desktop" spec.
export default function AuthIllustration() {
  return (
    <div className="hidden lg:flex flex-1 relative overflow-hidden bg-base-surface items-center justify-center">
      <div
        className="absolute inset-0 opacity-40"
        style={{
          background:
            "radial-gradient(circle at 30% 20%, rgba(109,124,255,0.35), transparent 50%), radial-gradient(circle at 70% 80%, rgba(69,217,184,0.25), transparent 50%)",
        }}
      />
      <div className="relative grid grid-cols-3 gap-5 -rotate-6">
        {[BookOpen, Film, Disc3, Tv, Sparkles, BookOpen].map((Icon, i) => (
          <div
            key={i}
            className="w-20 h-28 rounded-xl bg-base-raised border border-base-border flex items-center justify-center shadow-card"
            style={{ transform: `translateY(${(i % 2) * 20}px)` }}
          >
            <Icon size={22} className="text-accent-bright" />
          </div>
        ))}
      </div>
    </div>
  );
}
