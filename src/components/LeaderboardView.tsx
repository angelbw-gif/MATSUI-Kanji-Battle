import { useEffect, useState } from 'react';
import { Flame, RefreshCw, Trophy } from 'lucide-react';
import { formatResponseSeconds } from '../shared/gameRules.ts';
import type { JlptLevel, LeaderboardEntry } from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface LeaderboardViewProps {
  currentUserId: string;
  userJlptLevel: JlptLevel;
}

const FILTERS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function LeaderboardView({ currentUserId, userJlptLevel }: LeaderboardViewProps) {
  const [level, setLevel] = useState<JlptLevel>(userJlptLevel);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchBoard(selected: JlptLevel) {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getLeaderboard(selected);
      setEntries(res.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat leaderboard global.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLevel(userJlptLevel);
  }, [userJlptLevel]);

  useEffect(() => {
    void fetchBoard(level);
  }, [level]);

  return (
    <section className="pixel-card p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#2a180d] flex items-center gap-2">
            <Trophy className="w-6 h-6 text-[#ea580c]" />
            <span>Leaderboard Global</span>
          </h2>
          <p className="text-xs text-[#7c5840] mt-0.5">
            Peringkat khusus player <strong>JLPT {level}</strong> berdasarkan akumulasi poin battle
            & kuis, rating MMR, akurasi, dan kecepatan respon. (Level kamu: JLPT {userJlptLevel})
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchBoard(level)}
          aria-label="Segarkan leaderboard"
          className="pixel-btn bg-white text-[#3b2314] p-2 self-start cursor-pointer"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => setLevel(lvl)}
            className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
              level === lvl
                ? 'bg-[#ea580c] border-[#3b2314] text-white'
                : 'bg-white border-[#fed7aa] text-[#3b2314]'
            }`}
          >
            JLPT {lvl}
          </button>
        ))}
      </div>

      {error ? (
        <div
          role="alert"
          className="p-4 text-xs font-semibold bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[6px] flex items-center justify-between gap-2"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchBoard(level)}
            className="underline font-bold cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      ) : loading ? (
        <div className="py-10 text-center text-sm text-[#7c5840]">Memuat peringkat global...</div>
      ) : entries.length === 0 ? (
        <div className="pixel-card-soft py-10 px-4 text-center space-y-1">
          <p className="text-sm font-bold text-[#2a180d]">
            Belum ada player yang terdaftar di JLPT {level}.
          </p>
          <p className="text-xs text-[#7c5840]">
            Setiap level JLPT memiliki papan peringkatnya masing-masing sesuai level pilihan player.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-[#3b2314] text-xs font-bold text-[#7c5840]">
                <th className="py-2.5 px-2">#</th>
                <th className="py-2.5 px-2">Pemain</th>
                <th className="py-2.5 px-2">Level JLPT</th>
                <th className="py-2.5 px-2 text-right">Rating</th>
                <th className="py-2.5 px-2 text-right">Akurasi</th>
                <th className="py-2.5 px-2 text-right">Rata-rata Kecepatan Respon</th>
                <th className="py-2.5 px-2 text-right">Streak</th>
                <th className="py-2.5 px-2 text-right">Total Poin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#fed7aa] text-sm">
              {entries.map((row) => {
                const isMe = row.userId === currentUserId;
                return (
                  <tr
                    key={row.userId}
                    className={isMe ? 'bg-[#ffedd5]/75 font-semibold' : 'hover:bg-[#fffaf5]'}
                  >
                    <td className="py-3 px-2 font-mono-tabular font-extrabold text-[#3b2314]">
                      #{row.rank}
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-2.5">
                        <PixelSprite config={row.avatarConfig} size={38} />
                        <div>
                          <div className="font-bold text-[#2a180d]">
                            {row.name} {isMe ? '(Kamu)' : ''}
                          </div>
                          <div className="text-[11px] text-[#7c5840]">
                            {row.avatarConfig.title} · {row.duelsWon}/{row.duelsPlayed} Menang
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono-tabular text-xs font-extrabold text-[#c2410c]">
                      JLPT {row.jlptLevel}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-tabular font-bold text-[#2a180d]">
                      {row.rating}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-tabular text-[#16a34a] font-bold">
                      {row.accuracyPct}%
                    </td>
                    <td className="py-3 px-2 text-right font-mono-tabular text-xs text-[#7c5840]">
                      {formatResponseSeconds(row.avgResponseMs)}
                    </td>
                    <td className="py-3 px-2 text-right font-mono-tabular">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#ea580c]">
                        <Flame className="w-3.5 h-3.5" />
                        {row.streak}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right font-mono-tabular font-extrabold text-[#2a180d]">
                      {row.totalPoints.toLocaleString('id-ID')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
