import { Check, Flame } from 'lucide-react';
import { formatJapaneseDateParts, toDateKey } from '../shared/gameRules.ts';

interface StreakBannerProps {
  streak: number;
  longestStreak: number;
  longestStreakDate?: string | null;
  lastCompletedDate: string | null;
  streakDates: string[];
}

export function StreakBanner({
  streak,
  longestStreak,
  lastCompletedDate,
  streakDates,
}: StreakBannerProps) {
  const today = toDateKey(new Date());
  const completedToday = lastCompletedDate === today;

  // Build 7-day window ending today with Japanese date labels
  const days = Array.from({ length: 7 }, (_, i) => {
    const offset = 6 - i;
    const d = new Date(Date.now() - offset * 86400000);
    const key = toDateKey(d);
    const jpDate = formatJapaneseDateParts(key);
    const isToday = key === today;
    const active = streakDates.includes(key) || (isToday && completedToday);
    return {
      key,
      dateLabel: jpDate ? jpDate.dateLabel : key.slice(5).replace('-', '/'),
      weekdayLabel: jpDate ? jpDate.weekdayLabel : '',
      isToday,
      active,
    };
  });

  return (
    <section
      aria-label="Streak Belajar Harian"
      className="pixel-card p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
    >
      <div className="flex items-center gap-3.5">
        <div
          className={`w-12 h-12 rounded-[6px] border-2 border-[#3b2314] flex items-center justify-center shrink-0 ${
            completedToday ? 'bg-[#ffedd5] text-[#c2410c]' : 'bg-[#fff7ed] text-[#ea580c]'
          }`}
        >
          <Flame className="w-6 h-6" />
        </div>
        <div>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="font-display text-xl font-bold text-[#2a180d] font-mono-tabular">
              {streak} Hari Streak
            </span>
            <span className="text-xs font-medium text-[#7c5840]">
              Rekor terbaik:{' '}
              <strong className="text-[#2a180d] font-mono-tabular">{longestStreak} hari</strong>
            </span>
          </div>
          <p className="text-sm text-[#7c5840] mt-0.5">
            {completedToday
              ? 'Target harian selesai! Streak kamu hari ini sudah aman.'
              : 'Selesaikan 1 battle atau kuis pilihan ganda hari ini untuk menjaga streak.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-7 lg:flex lg:items-center gap-1.5">
        {days.map((day) => (
          <div
            key={day.key}
            className={`flex flex-col items-center justify-center lg:min-w-[66px] py-1.5 px-1.5 rounded-[6px] border-2 ${
              day.active
                ? 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                : day.isToday
                  ? 'bg-[#fff7ed] border-[#f97316] text-[#c2410c]'
                  : 'bg-[#fffaf5] border-[#fed7aa] text-[#9a7b64]'
            }`}
          >
            <span className="font-jp text-[10px] sm:text-[11px] font-bold leading-tight whitespace-nowrap">
              {day.dateLabel}
            </span>
            <span className="font-jp text-[10px] font-semibold leading-tight opacity-85">
              {day.weekdayLabel}
            </span>
            <span className="mt-0.5 flex items-center justify-center h-4">
              {day.active ? (
                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
              ) : (
                <span className="text-xs font-mono-tabular">{day.isToday ? '•' : '-'}</span>
              )}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
