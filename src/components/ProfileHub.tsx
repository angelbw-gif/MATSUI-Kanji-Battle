import { BookOpen, History, Sparkles, User } from 'lucide-react';
import { calculateAccuracyPct, formatResponseSeconds } from '../shared/gameRules.ts';
import type { KotobaStat, MatchRecord, UserProfile } from '../shared/types.ts';
import { CharacterStudio } from './CharacterStudio.tsx';
import { FlashcardDeck } from './FlashcardDeck.tsx';
import { HistoryAndTeacherView } from './HistoryAndTeacherView.tsx';
import { PixelSprite } from './PixelSprite.tsx';

export type ProfileSubTab = 'character' | 'history' | 'flashcards';

interface ProfileHubProps {
  user: UserProfile;
  myMatches: MatchRecord[];
  myKotoba: KotobaStat[];
  subTab: ProfileSubTab;
  onSubTabChange: (tab: ProfileSubTab) => void;
  onUserUpdated: (user: UserProfile) => void;
  onKotobaUpdated: (kotoba: KotobaStat) => void;
}

export function ProfileHub({
  user,
  myMatches,
  myKotoba,
  subTab,
  onSubTabChange,
  onUserUpdated,
  onKotobaUpdated,
}: ProfileHubProps) {
  const accuracyPct = calculateAccuracyPct(user.totalCorrect, user.totalAnswered);
  const roleLabel = user.isGrandMaster
    ? 'Grand Game Master'
    : user.role === 'teacher'
      ? 'Game Master'
      : 'Player';

  const subTabs: Array<{ id: ProfileSubTab; label: string; icon: typeof Sparkles }> = [
    { id: 'character', label: 'Karakter & JLPT', icon: Sparkles },
    { id: 'history', label: `Riwayat (${myMatches.length})`, icon: History },
    { id: 'flashcards', label: `Flashcard (${myKotoba.length})`, icon: BookOpen },
  ];

  return (
    <div className="space-y-6">
      {/* Unified Profile Summary Header */}
      <section className="pixel-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-1.5 rounded-[8px] border-2 border-[#3b2314] bg-[#fff7ed] shrink-0">
              <PixelSprite config={user.avatarConfig} size={56} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#2a180d] truncate flex items-center gap-1.5">
                  <User className="w-5 h-5 text-[#ea580c] shrink-0" />
                  <span>{user.name}</span>
                </h2>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-[4px] border border-[#ea580c] bg-[#ffedd5] text-[#9a3412]">
                  {roleLabel}
                </span>
                <span className="font-mono-tabular text-[11px] font-extrabold px-2 py-0.5 rounded-[4px] border border-[#3b2314] bg-[#fff7ed] text-[#3b2314]">
                  JLPT {user.jlptLevel}
                </span>
              </div>
              <p className="text-xs font-mono-tabular text-[#7c5840] truncate mt-0.5">
                {user.email} · {user.avatarConfig.title}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="pixel-card-soft px-3 py-2 text-center">
              <div className="text-[10px] font-bold text-[#7c5840] uppercase">Poin</div>
              <div className="font-mono-tabular text-sm font-extrabold text-[#2a180d]">
                {user.totalPoints.toLocaleString('id-ID')}
              </div>
            </div>
            <div className="pixel-card-soft px-3 py-2 text-center">
              <div className="text-[10px] font-bold text-[#7c5840] uppercase">Akurasi</div>
              <div className="font-mono-tabular text-sm font-extrabold text-[#16a34a]">
                {accuracyPct}%
              </div>
            </div>
            <div className="pixel-card-soft px-3 py-2 text-center">
              <div className="text-[10px] font-bold text-[#7c5840] uppercase">Respon</div>
              <div className="font-mono-tabular text-sm font-extrabold text-[#ea580c]">
                {formatResponseSeconds(user.avgResponseMs)}
              </div>
            </div>
          </div>
        </div>

        {/* Sub-tabs inside Profile */}
        <div
          role="tablist"
          aria-label="Menu Profil"
          className="flex flex-wrap items-center gap-2 border-t-2 border-dashed border-[#fed7aa] pt-3"
        >
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSubTabChange(tab.id)}
                className={`px-3.5 py-2 text-xs font-bold rounded-[6px] border-2 flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[#ea580c] border-[#3b2314] text-white'
                    : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {subTab === 'character' ? (
        <CharacterStudio user={user} onUserUpdated={onUserUpdated} />
      ) : subTab === 'history' ? (
        <HistoryAndTeacherView
          user={user}
          myMatches={myMatches}
          myKotobaCount={myKotoba.length}
          mode="student_history"
        />
      ) : (
        <FlashcardDeck kotoba={myKotoba} onKotobaUpdated={onKotobaUpdated} />
      )}
    </div>
  );
}
