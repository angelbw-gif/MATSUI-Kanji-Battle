import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  HelpCircle,
  PenTool,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  JLPT_LEVELS,
  KANA_LEVELS,
  KANA_SOUND_GROUPS,
  KANA_SOUND_LABELS,
  calculateAccuracyPct,
  calculateQuestionScore,
  clampQuestionCount,
  formatArenaLevelLabel,
  formatResponseSeconds,
  getFuriganaVisibility,
  isKanaLevel,
} from '../shared/gameRules.ts';
import { getKanaSoundGroup } from '../shared/kanaData.ts';
import { findStudyEntryById } from '../shared/kanjiData.ts';
import type {
  ArenaLevel,
  DuelQuestion,
  JlptLevel,
  KanaLevel,
  KanaSoundFilter,
  MatchQuestionLog,
  QuestionFocus,
  UserProfile,
} from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { sfx } from '../utils/sound.ts';
import { KanaStrokeAnimator } from './KanaStrokeAnimator.tsx';

interface QuizModeProps {
  defaultJlptLevel?: JlptLevel;
  presetLevel?: ArenaLevel;
  presetSoundFilter?: KanaSoundFilter;
  presetNonce?: number;
  showFurigana: boolean;
  onToggleFurigana: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onGoToFlashcards: () => void;
  onGoToLearn?: () => void;
}

const KANA_LABELS: Record<KanaLevel, { title: string; sub: string }> = {
  HIRAGANA: { title: 'ひらがな', sub: 'Hiragana' },
  KATAKANA: { title: 'カタカナ', sub: 'Katakana' },
  KANA: { title: 'あ / ア', sub: 'Hiragana & Katakana' },
};

const KANA_SOUND_FILTER_LIST: KanaSoundFilter[] = ['all', ...KANA_SOUND_GROUPS];

export function QuizMode({
  defaultJlptLevel = 'N5',
  presetLevel,
  presetSoundFilter,
  presetNonce,
  showFurigana,
  onToggleFurigana,
  onUserUpdated,
  onGoToFlashcards,
  onGoToLearn,
}: QuizModeProps) {
  const [selectedLevel, setSelectedLevel] = useState<ArenaLevel | 'ALL'>(
    presetLevel ?? defaultJlptLevel
  );
  const [kanaSoundFilter, setKanaSoundFilter] = useState<KanaSoundFilter>(
    presetSoundFilter ?? 'all'
  );
  const [countMode, setCountMode] = useState<'5' | '10' | 'custom'>('5');
  const [customCountInput, setCustomCountInput] = useState('15');
  const [focus, setFocus] = useState<QuestionFocus>('mixed');
  const [reviewIndex, setReviewIndex] = useState(0);
  const [showInlineKakijun, setShowInlineKakijun] = useState(false);

  const [phase, setPhase] = useState<'setup' | 'active' | 'summary'>('setup');

  useEffect(() => {
    if (!presetNonce || !presetLevel) return;
    setSelectedLevel(presetLevel);
    if (presetSoundFilter) setKanaSoundFilter(presetSoundFilter);
    setPhase('setup');
  }, [presetNonce, presetLevel, presetSoundFilter]);
  const [questions, setQuestions] = useState<DuelQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [questionStartMs, setQuestionStartMs] = useState(0);
  const [chosenOption, setChosenOption] = useState<string | null>(null);
  const [logs, setLogs] = useState<MatchQuestionLog[]>([]);
  const [totalScore, setTotalScore] = useState(0);
  const [loading, setLoading] = useState(false);
  const [streakMsg, setStreakMsg] = useState<string | null>(null);
  const [xpEarned, setXpEarned] = useState(0);

  const effectiveQuestionCount =
    countMode === '5' ? 5 : countMode === '10' ? 10 : clampQuestionCount(Number(customCountInput), 15);
  const parsedCustomRaw = Number(customCountInput);
  const customOutOfRange =
    countMode === 'custom' &&
    (customCountInput.trim() === '' ||
      Number.isNaN(parsedCustomRaw) ||
      parsedCustomRaw < 1 ||
      parsedCustomRaw > 25);

  async function startQuiz() {
    if (customOutOfRange) return;
    setLoading(true);
    setStreakMsg(null);
    try {
      const res = await api.generateQuiz({
        level: selectedLevel,
        count: effectiveQuestionCount,
        focus,
        ...(isKanaLevel(selectedLevel) ? { kanaSoundFilter } : {}),
      });
      setQuestions(res.questions);
      setCurrentIdx(0);
      setLogs([]);
      setTotalScore(0);
      setChosenOption(null);
      setShowInlineKakijun(false);
      setReviewIndex(0);
      setQuestionStartMs(Date.now());
      setPhase('active');
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectOption(option: string) {
    if (chosenOption !== null) return;
    const q = questions[currentIdx];
    const elapsedMs = Math.max(150, Date.now() - questionStartMs);
    const isCorrect = option === q.correctAnswer;
    const pts = calculateQuestionScore({ isCorrect, responseTimeMs: elapsedMs });

    if (isCorrect) sfx.playCorrect();
    else sfx.playWrong();

    setChosenOption(option);
    const nextLogs: MatchQuestionLog[] = [
      ...logs,
      {
        kanjiId: q.kanjiId,
        kanji: q.kanji,
        reading: q.reading,
        meaning: q.meaning,
        level: q.level,
        isCorrect,
        responseTimeMs: elapsedMs,
        pointsEarned: pts,
      },
    ];
    setLogs(nextLogs);
    setTotalScore((prev) => prev + pts);
  }

  async function handleNext() {
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((i) => i + 1);
      setChosenOption(null);
      setShowInlineKakijun(false);
      setQuestionStartMs(Date.now());
      return;
    }

    // Submit finished quiz
    setLoading(true);
    try {
      const res = await api.submitQuiz({
        jlptLevel: selectedLevel,
        ...(isKanaLevel(selectedLevel) ? { kanaSoundFilter } : {}),
        logs,
        totalScore,
      });
      onUserUpdated(res.user);
      setXpEarned(res.match.players[0]?.xpEarned ?? 0);
      setStreakMsg(
        res.streakIncremented
          ? `Streak harian bertambah menjadi ${res.user.streak} hari!`
          : `Streak harian tetap terjaga (${res.user.streak} hari).`
      );
      const firstKanaIdx = logs.findIndex((l) => isKanaLevel(l.level));
      setReviewIndex(firstKanaIdx >= 0 ? firstKanaIdx : 0);
      sfx.playVictory();
      setPhase('summary');
    } finally {
      setLoading(false);
    }
  }

  if (phase === 'setup') {
    return (
      <section className="pixel-card p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#2a180d]">
            Kuis Pilihan Ganda Kosakata, Kanji & Kana
          </h2>
          <p className="text-sm text-[#7c5840] mt-1">
            Latih hafalan JLPT atau mulai dari pengenalan huruf dasar 入門 (Hiragana & Katakana)
            lengkap dengan review animasi kakijun (urutan goresan).
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <span className="block text-xs font-bold text-[#3b2314] mb-2">Pilih Level JLPT</span>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {([...JLPT_LEVELS, 'ALL'] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`py-2 px-3 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                    selectedLevel === lvl
                      ? 'bg-[#ea580c] border-[#3b2314] text-white'
                      : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                  }`}
                >
                  {lvl === 'ALL' ? 'Campur' : lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="pixel-card-soft p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#9a3412]">
                入門 · Pengenalan Huruf (Non-JLPT)
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold text-[#7c5840]">
                  208 Kana · Animasi Kakijun
                </span>
                {onGoToLearn && (
                  <button
                    type="button"
                    data-testid="quiz-go-learn-btn"
                    onClick={onGoToLearn}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-[4px] border border-[#3b2314] bg-white text-[#9a3412] hover:bg-[#fff7ed] cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>Belajar dulu</span>
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {KANA_LEVELS.map((lvl) => {
                const label = KANA_LABELS[lvl];
                const active = selectedLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    data-testid={`quiz-level-${lvl.toLowerCase()}`}
                    onClick={() => setSelectedLevel(lvl)}
                    className={`py-2 px-3 rounded-[6px] border-2 text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#c2410c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                    }`}
                  >
                    <div className="font-jp text-sm font-black leading-tight">{label.title}</div>
                    <div className="text-[11px] font-bold leading-tight mt-0.5">{label.sub}</div>
                  </button>
                );
              })}
            </div>

            {isKanaLevel(selectedLevel) && (
              <div className="border-t border-dashed border-[#fed7aa] pt-2.5 space-y-1.5">
                <span className="block text-xs font-bold text-[#3b2314]">
                  Jenis Bunyi Kana
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {KANA_SOUND_FILTER_LIST.map((sf) => {
                    const active = kanaSoundFilter === sf;
                    return (
                      <button
                        key={sf}
                        type="button"
                        data-testid={`quiz-sound-${sf}`}
                        onClick={() => setKanaSoundFilter(sf)}
                        className={`py-1.5 px-2 text-[11px] font-bold rounded-[6px] border-2 cursor-pointer transition-colors ${
                          active
                            ? 'bg-[#ea580c] border-[#3b2314] text-white'
                            : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                        }`}
                      >
                        {KANA_SOUND_LABELS[sf].label}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#7c5840]">
                  {KANA_SOUND_LABELS[kanaSoundFilter].desc}
                  {kanaSoundFilter === 'handakuon' && selectedLevel !== 'KANA'
                    ? ' (tersedia 5 soal unik per skrip)'
                    : ''}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <span className="block text-xs font-bold text-[#3b2314] mb-1.5">
              Jumlah Pertanyaan (5, 10, atau Custom Maks. 25)
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setCountMode('5')}
                className={`py-2 px-3 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                  countMode === '5'
                    ? 'bg-[#ea580c] border-[#3b2314] text-white'
                    : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                }`}
              >
                5 Soal
              </button>
              <button
                type="button"
                onClick={() => setCountMode('10')}
                className={`py-2 px-3 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                  countMode === '10'
                    ? 'bg-[#ea580c] border-[#3b2314] text-white'
                    : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                }`}
              >
                10 Soal
              </button>
              <button
                type="button"
                onClick={() => setCountMode('custom')}
                className={`py-2 px-3 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                  countMode === 'custom'
                    ? 'bg-[#c2410c] border-[#3b2314] text-white'
                    : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                }`}
              >
                Custom (1–25)
              </button>
            </div>

            {countMode === 'custom' && (
              <div className="mt-2.5 flex items-center gap-2">
                <label htmlFor="quiz-custom-count" className="text-xs font-semibold text-[#7c5840]">
                  Isi jumlah soal:
                </label>
                <input
                  id="quiz-custom-count"
                  type="number"
                  min={1}
                  max={25}
                  value={customCountInput}
                  onChange={(e) => setCustomCountInput(e.target.value)}
                  placeholder="1 - 25"
                  className="w-24 px-3 py-1.5 text-sm font-mono-tabular font-bold bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
                />
                <span className="text-[11px] text-[#7c5840]">Maksimal 25 soal</span>
              </div>
            )}
            {customOutOfRange && (
              <p className="text-[11px] font-semibold text-[#dc2626] mt-1">
                Masukkan angka antara 1 sampai 25 soal.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="quiz-focus" className="block text-xs font-bold text-[#3b2314] mb-1">
              Fokus Latihan
            </label>
            <select
              id="quiz-focus"
              value={focus}
              onChange={(e) => setFocus(e.target.value as QuestionFocus)}
              className="w-full px-3 py-2.5 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
            >
              {isKanaLevel(selectedLevel) ? (
                <>
                  <option value="mixed">Campuran (Baca Romaji & Tebak Huruf)</option>
                  <option value="reading">Fokus Cara Baca (Huruf Kana → Romaji)</option>
                  <option value="meaning">Fokus Tebak Huruf (Romaji → Huruf Kana)</option>
                </>
              ) : (
                <>
                  <option value="mixed">Campuran (Baca & Arti)</option>
                  <option value="reading">Fokus Cara Baca (Hiragana)</option>
                  <option value="meaning">Fokus Arti Kosakata</option>
                </>
              )}
            </select>
          </div>

          {!isKanaLevel(selectedLevel) ? (
            <div className="pixel-card-soft p-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-[#2a180d]">Bantuan Furigana</div>
                <p className="text-[11px] text-[#7c5840] mt-0.5">
                  Tampilkan cara baca hiragana di atas kanji pada soal arti kosakata (bisa diubah
                  saat kuis berlangsung).
                </p>
              </div>
              <button
                type="button"
                data-testid="quiz-setup-furigana-toggle"
                aria-pressed={showFurigana}
                onClick={onToggleFurigana}
                className={`px-3 py-2 rounded-[6px] border-2 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  showFurigana
                    ? 'bg-[#ea580c] border-[#3b2314] text-white'
                    : 'bg-white border-[#3b2314] text-[#3b2314] hover:bg-[#ffedd5]'
                }`}
              >
                {showFurigana ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{showFurigana ? 'Furigana Tampil' : 'Furigana Sembunyi'}</span>
              </button>
            </div>
          ) : (
            <div className="pixel-card-soft p-3 text-[11px] text-[#7c5840]">
              Mode <strong>{formatArenaLevelLabel(selectedLevel, kanaSoundFilter)}</strong>{' '}
              menampilkan animasi <strong>Kakijun (書き順)</strong> saat pembahasan &amp; halaman
              review akhir kuis.
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="start-quiz-btn"
          disabled={loading || customOutOfRange}
          onClick={startQuiz}
          className="w-full pixel-btn bg-[#c2410c] text-white font-display font-bold py-3 px-5 text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
          <span>
            {loading ? 'Menyiapkan Soal...' : `Mulai Kuis Kosakata (${effectiveQuestionCount} Soal)`}
          </span>
        </button>
      </section>
    );
  }

  if (phase === 'summary') {
    const correctCount = logs.filter((l) => l.isCorrect).length;
    const accuracy = calculateAccuracyPct(correctCount, logs.length);
    const avgMs =
      logs.length > 0
        ? Math.round(logs.reduce((acc, l) => acc + l.responseTimeMs, 0) / logs.length)
        : 0;
    const safeReviewIdx = logs.length > 0 ? Math.min(reviewIndex, logs.length - 1) : 0;
    const activeReviewLog = logs[safeReviewIdx];
    const activeReviewStudy = activeReviewLog ? findStudyEntryById(activeReviewLog.kanjiId) : undefined;
    const activeIsKana = activeReviewLog ? isKanaLevel(activeReviewLog.level) : false;

    return (
      <section className="pixel-card p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 mx-auto rounded-[6px] border-2 border-[#3b2314] bg-[#ffedd5] text-[#ea580c] flex items-center justify-center">
            <Sparkles className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-extrabold text-[#2a180d]">
            Hasil Kuis ({formatArenaLevelLabel(selectedLevel, kanaSoundFilter)})
          </h2>
          {streakMsg && <p className="text-sm font-semibold text-[#c2410c]">{streakMsg}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <div className="pixel-card-soft p-3">
            <div className="text-xs text-[#7c5840]">Skor Total</div>
            <div className="font-mono-tabular text-xl font-extrabold text-[#2a180d]">
              {totalScore}
            </div>
          </div>
          <div className="pixel-card-soft p-3">
            <div className="text-xs text-[#7c5840]">Akurasi</div>
            <div className="font-mono-tabular text-xl font-extrabold text-[#16a34a]">
              {accuracy}%
            </div>
          </div>
          <div className="pixel-card-soft p-3">
            <div className="text-xs text-[#7c5840]">Rata-rata Kecepatan Respon</div>
            <div className="font-mono-tabular text-xl font-extrabold text-[#ea580c]">
              {formatResponseSeconds(avgMs)}
            </div>
          </div>
        </div>

        <div className="text-center text-xs font-bold text-[#3b2314]">
          Total Skor: +{totalScore} Poin (+{xpEarned} XP) · Semua materi otomatis masuk ke riwayat
          flashcard kamu.
        </div>

        {/* Post-Quiz Review & Animated Kakijun */}
        {logs.length > 0 && (
          <div
            data-testid="quiz-review-section"
            className="border-t-2 border-dashed border-[#fed7aa] pt-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-[#2a180d] flex items-center gap-2">
                <PenTool className="w-4 h-4 text-[#ea580c]" />
                <span>Review Soal & Kakijun ({logs.length} Soal)</span>
              </h3>
              <span className="text-[11px] font-semibold text-[#7c5840]">
                Pilih huruf/kata untuk melihat detail & animasi urutan goresan
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {logs.map((log, idx) => {
                const active = idx === safeReviewIdx;
                return (
                  <button
                    key={`${log.kanjiId}-${idx}`}
                    type="button"
                    data-testid={`quiz-review-item-${idx}`}
                    onClick={() => setReviewIndex(idx)}
                    className={`px-3 py-1.5 rounded-[6px] border-2 font-jp text-sm font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : log.isCorrect
                          ? 'bg-[#dcfce7] border-[#16a34a] text-[#166534]'
                          : 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                    }`}
                  >
                    <span>{log.kanji}</span>
                    <span className="font-mono-tabular text-[11px]">
                      {log.isCorrect ? '✓' : '✕'}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeReviewLog && (
              <div className="space-y-3">
                <div className="bg-[#fffaf5] border-2 border-[#3b2314] rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-jp text-3xl font-black text-[#2a180d]">
                        {activeReviewLog.kanji}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-[4px] bg-[#ffedd5] border border-[#ea580c] text-[#9a3412]">
                        {formatArenaLevelLabel(activeReviewLog.level)}
                      </span>
                      <span
                        className={`text-xs font-bold ${
                          activeReviewLog.isCorrect ? 'text-[#16a34a]' : 'text-[#dc2626]'
                        }`}
                      >
                        {activeReviewLog.isCorrect ? 'Jawaban Benar' : 'Perlu Diulang'}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#c2410c] mt-1">
                      Bacaan: {activeReviewLog.reading}
                      {activeReviewStudy?.romaji && activeReviewStudy.romaji !== activeReviewLog.reading
                        ? ` (${activeReviewStudy.romaji})`
                        : ''}
                    </div>
                    <div className="text-xs text-[#3b2314] mt-0.5">
                      {activeReviewLog.meaning}
                      {activeReviewStudy
                        ? ` · Contoh: ${activeReviewStudy.exampleWord} (${activeReviewStudy.exampleReading}) = ${activeReviewStudy.exampleMeaning}`
                        : ''}
                    </div>
                  </div>
                  <div className="font-mono-tabular text-xs font-bold text-[#7c5840] shrink-0">
                    Respon: {formatResponseSeconds(activeReviewLog.responseTimeMs)}
                  </div>
                </div>

                {activeIsKana && (
                  <KanaStrokeAnimator
                    character={activeReviewLog.kanji}
                    reading={activeReviewStudy?.romaji ?? activeReviewLog.reading}
                    strokes={activeReviewStudy?.strokes}
                    autoPlay
                  />
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onGoToFlashcards}
            className="pixel-btn bg-[#ea580c] text-white font-display font-bold text-sm py-2.5 px-5 cursor-pointer"
          >
            Buka Flashcard Kotoba
          </button>
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="pixel-btn bg-white text-[#3b2314] font-display font-bold text-sm py-2.5 px-5 flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Kuis Lagi</span>
          </button>
        </div>
      </section>
    );
  }

  const q = questions[currentIdx];
  const currentIsKana = isKanaLevel(q.level);
  const promptMain = q.promptDisplay ?? q.kanji;
  const furiganaState = getFuriganaVisibility({
    showFurigana,
    promptType: q.promptType,
    isRevealed: chosenOption !== null,
    isKana: currentIsKana,
  });

  return (
    <section className="pixel-card p-6 sm:p-8 max-w-2xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#7c5840]">
        <span className="font-mono-tabular">
          Pertanyaan {currentIdx + 1} / {questions.length}
        </span>
        <span>{formatArenaLevelLabel(q.level)}</span>
        {!currentIsKana && (
          <button
            type="button"
            data-testid="quiz-furigana-toggle"
            aria-pressed={showFurigana}
            onClick={onToggleFurigana}
            className={`px-2.5 py-1 rounded-[6px] border-2 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
              showFurigana
                ? 'bg-[#ea580c] border-[#3b2314] text-white'
                : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
            }`}
          >
            {showFurigana ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{showFurigana ? 'Sembunyikan Furigana' : 'Tampilkan Furigana'}</span>
          </button>
        )}
        <span className="font-mono-tabular text-[#2a180d]">Skor: {totalScore}</span>
      </div>

      <div className="text-center py-2">
        <p className="text-xs font-bold text-[#ea580c] uppercase">{q.promptText}</p>
        <div
          data-testid="quiz-kanji-prompt"
          className="font-jp text-6xl font-black text-[#2a180d] my-3 leading-tight"
        >
          {furiganaState.showPromptFurigana ? (
            <ruby data-testid="quiz-kanji-furigana">
              {promptMain}
              <rp>(</rp>
              <rt className="text-sm sm:text-base font-bold text-[#ea580c] tracking-normal pb-1">
                {q.reading}
              </rt>
              <rp>)</rp>
            </ruby>
          ) : furiganaState.maskedForReadingQuestion ? (
            <ruby>
              {promptMain}
              <rp>(</rp>
              <rt className="text-xs font-mono-tabular font-bold text-[#9a3412] tracking-normal pb-1">
                ???
              </rt>
              <rp>)</rp>
            </ruby>
          ) : (
            promptMain
          )}
        </div>
        {furiganaState.maskedForReadingQuestion && (
          <p className="text-[11px] font-semibold text-[#9a3412] mb-1">
            Furigana disembunyikan otomatis saat soal Tebak Cara Baca.
          </p>
        )}
        {!currentIsKana || chosenOption !== null ? (
          <p className="text-xs text-[#7c5840]">
            Contoh kata:{' '}
            <span className="font-jp font-bold text-[#3b2314]">
              {furiganaState.showExampleFurigana ? (
                <ruby data-testid="quiz-example-furigana">
                  {q.exampleWord}
                  <rp>(</rp>
                  <rt className="text-[10px] font-bold text-[#c2410c] tracking-normal">
                    {q.exampleReading}
                  </rt>
                  <rp>)</rp>
                </ruby>
              ) : (
                q.exampleWord
              )}
            </span>
          </p>
        ) : (
          <p className="text-xs text-[#7c5840]">
            Huruf {q.level === 'HIRAGANA' ? 'Hiragana' : 'Katakana'}{' '}
            {(() => {
              const sg = getKanaSoundGroup(q.kanjiId);
              return sg ? KANA_SOUND_LABELS[sg].short : '';
            })()}{' '}
            (入門)
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {q.options.map((opt) => {
          const isSelected = chosenOption === opt;
          const isCorrectOption = opt === q.correctAnswer;

          let style = 'bg-white text-[#2a180d] hover:bg-[#fff7ed]';
          if (chosenOption !== null) {
            if (isCorrectOption) style = 'bg-[#dcfce7] border-[#16a34a] text-[#166534]';
            else if (isSelected) style = 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]';
          }

          return (
            <button
              key={opt}
              type="button"
              disabled={chosenOption !== null}
              onClick={() => handleSelectOption(opt)}
              className={`pixel-btn p-4 text-left font-bold text-sm flex items-center justify-between gap-2 cursor-pointer ${style}`}
            >
              <span className="font-jp">{opt}</span>
              {chosenOption !== null && isCorrectOption && (
                <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0" />
              )}
              {chosenOption !== null && isSelected && !isCorrectOption && (
                <XCircle className="w-4 h-4 text-[#dc2626] shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {chosenOption !== null && (
        <div className="space-y-3">
          <div className="pixel-card-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-[#2a180d]">
              <div className="font-bold">
                {q.kanji} · {q.reading}
                {q.romaji !== q.reading ? ` (${q.romaji})` : ''}
              </div>
              <div className="text-xs text-[#7c5840] mt-0.5">
                {q.meaning} · Contoh: {q.exampleWord} ({q.exampleReading}) = {q.exampleMeaning}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {currentIsKana && (
                <button
                  type="button"
                  onClick={() => setShowInlineKakijun((v) => !v)}
                  className="pixel-btn bg-white text-[#9a3412] text-xs font-bold py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                >
                  <PenTool className="w-3.5 h-3.5" />
                  <span>{showInlineKakijun ? 'Tutup Kakijun' : 'Lihat Kakijun'}</span>
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={handleNext}
                className="pixel-btn bg-[#c2410c] text-white font-display font-bold text-xs py-2.5 px-4 flex items-center gap-1.5 cursor-pointer"
              >
                <span>{currentIdx + 1 < questions.length ? 'Soal Berikutnya' : 'Lihat Hasil'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {currentIsKana && showInlineKakijun && (
            <KanaStrokeAnimator character={q.kanji} reading={q.romaji} autoPlay compact />
          )}
        </div>
      )}
    </section>
  );
}
