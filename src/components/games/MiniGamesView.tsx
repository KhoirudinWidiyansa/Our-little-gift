"use client";

import { useEffect, useState } from "react";
import { AVAILABLE_GAMES, listGameSessions, type GameInfo, type GameSession } from "@/services/games";
import { useAuth } from "@/contexts/AuthContext";
import { Icon } from "@/components/ui/Icon";
import { FourPointStar } from "@/components/home/SectionHeading";
import { QuizEngine } from "@/components/games/QuizEngine";
import { MemoryPuzzle } from "@/components/games/MemoryPuzzle";
import { HeartCatcher } from "@/components/games/HeartCatcher";
import { formatRelativeDate } from "@/lib/date";

export function MiniGamesView() {
  const { session } = useAuth();
  const relationshipId = session?.relationship?.id || "rel_1";

  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<GameSession[]>([]);

  async function loadSessions() {
    try {
      const data = await listGameSessions(relationshipId);
      setSessions(data);
    } catch {
      // Ignore
    }
  }

  useEffect(() => {
    loadSessions();
  }, [relationshipId]);

  if (activeGameId === "quiz") {
    return (
      <QuizEngine
        onBack={() => setActiveGameId(null)}
        onFinished={() => {
          setActiveGameId(null);
          loadSessions();
        }}
      />
    );
  }

  if (activeGameId === "puzzle") {
    return (
      <MemoryPuzzle
        onBack={() => setActiveGameId(null)}
        onFinished={() => {
          setActiveGameId(null);
          loadSessions();
        }}
      />
    );
  }

  if (activeGameId === "catcher") {
    return (
      <HeartCatcher
        onBack={() => setActiveGameId(null)}
        onFinished={() => {
          setActiveGameId(null);
          loadSessions();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-8 pb-16">
      {/* Top Banner Header */}
      <section className="relative overflow-hidden rounded-3xl border border-deep-burgundy/10 bg-gradient-to-br from-white via-cosmic-cream/60 to-blush-pink/30 p-6 sm:p-10 shadow-sm">
        <div className="flex flex-col gap-2">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-dusty-rose/15 px-3 py-1 font-sans text-[11px] font-semibold uppercase tracking-wider text-dusty-rose">
            <FourPointStar size={11} className="text-stardust-gold" />
            Ruang Bermain Pasangan
          </span>

          <h1 className="font-serif text-3xl font-semibold tracking-tight text-deep-burgundy sm:text-4xl">
            Mini Games
          </h1>
          <p className="max-w-xl font-sans text-sm text-midnight-ink/70 leading-relaxed">
            Mainkan game interaktif bertema hubungan kalian, kumpulkan kenangan manis, dan raih reward spesial di akhir permainan.
          </p>
        </div>
      </section>

      {/* Available Games Grid (US-MG-01) */}
      <section className="flex flex-col gap-4">
        <h2 className="font-serif text-2xl font-semibold text-deep-burgundy">
          Pilih Permainan
        </h2>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {AVAILABLE_GAMES.map((game: GameInfo) => (
            <article
              key={game.id}
              className="flex flex-col justify-between rounded-3xl border border-deep-burgundy/10 bg-white/80 p-6 shadow-sm transition hover:border-dusty-rose/40 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blush-pink/60 text-dusty-rose">
                    <Icon name={game.icon} size={22} filled={game.icon === "heart"} />
                  </span>
                  <span className="rounded-full bg-cosmic-cream px-3 py-1 font-sans text-[11px] font-semibold text-dusty-rose border border-deep-burgundy/10">
                    {game.tag}
                  </span>
                </div>

                <h3 className="mt-4 font-serif text-xl font-semibold text-deep-burgundy">
                  {game.title}
                </h3>
                <p className="mt-2 font-sans text-xs leading-relaxed text-midnight-ink/70">
                  {game.description}
                </p>
              </div>

              <div className="mt-6 border-t border-deep-burgundy/5 pt-4">
                <div className="flex items-center justify-between text-xs text-midnight-ink/50 font-sans mb-3">
                  <span>Tingkat: {game.difficulty}</span>
                  <span>Durasi: {game.duration}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveGameId(game.id)}
                  className="w-full rounded-full bg-deep-burgundy py-2.5 font-sans text-sm font-semibold text-cosmic-cream shadow transition hover:bg-dusty-rose active:scale-95"
                >
                  Main Sekarang
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Session History (MG-FR-07) */}
      {sessions.length > 0 ? (
        <section className="flex flex-col gap-3 border-t border-deep-burgundy/10 pt-6">
          <h3 className="font-serif text-lg font-semibold text-deep-burgundy">
            Riwayat Permainan ({sessions.length})
          </h3>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {sessions.slice(0, 6).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between rounded-2xl border border-deep-burgundy/10 bg-white/60 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-deep-burgundy capitalize">
                    {s.gameId === "quiz" ? "Kuis Hubungan" : s.gameId === "puzzle" ? "Memory Puzzle" : "Catch Hearts"}
                  </span>
                  <p className="text-[11px] text-midnight-ink/50">
                    {formatRelativeDate(s.completedAt)}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-serif font-bold text-dusty-rose text-sm">
                    {s.score}/{s.maxScore}
                  </span>
                  <p className="text-[10px] text-emerald-700 font-medium">
                    {s.percentage}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
