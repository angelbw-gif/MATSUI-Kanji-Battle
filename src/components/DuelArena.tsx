import { useEffect, useState } from 'react';
import {
  BookOpen,
  Clock,
  CheckCircle2,
  Eye,
  EyeOff,
  PenTool,
  RotateCcw,
  Trophy,
  XCircle,
} from 'lucide-react';
import {
  KANA_SOUND_LABELS,
  calculateAccuracyPct,
  formatArenaLevelLabel,
  formatResponseSeconds,
  getFuriganaVisibility,
  isKanaLevel,
} from '../shared/gameRules.ts';
import { getKanaSoundGroup } from '../shared/kanaData.ts';
import { findStudyEntryById } from '../shared/kanjiData.ts';
import type { DuelRoomState, MatchQuestionLog, UserProfile } from '../shared/types.ts';
import { sfx } from '../utils/sound.ts';
import { KanaStrokeAnimator } from './KanaStrokeAnimator.tsx';
import { PixelSprite } from './PixelSprite.tsx';

interface DuelArenaProps {
  user: UserProfile;
  room: DuelRoomState;
  showFurigana: boolean;
  onToggleFurigana: () => void;
  onSubmitAnswer: (questionIndex: number, answer: string) => void;
  onLeaveRoom: () => void;
  onOpenFlashcards: () => void;
}

export function DuelArena({
  user,
  room,
  showFurigana,
  onToggleFurigana,
  onSubmitAnswer,
  onLeaveRoom,
  onOpenFlashcards,
}: DuelArenaProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [remainingMs, setRemainingMs] = useState(room.timeLimitMs);
  const [capturedLogs, setCapturedLogs] = useState<MatchQuestionLog[]>([]);
  const [reviewIdx, setReviewIdx] = useState(0);

  const q = room.currentQuestion;
  const me = room.players.find((p) => p.userId === user.id);
  const myAnsweredThisRound = me ? me.answeredCount > room.currentQuestionIndex : false;

  // Reset selected option on new question
  useEffect(() => {
    setSelectedOption(null);
  }, [room.currentQuestionIndex]);

  // Capture each question seen during battle as client-side fallback for review
  useEffect(() => {
    if (room.status !== 'playing' || !q) return;
    setCapturedLogs((prev) => {
      if (prev[q.index]?.kanjiId === q.kanjiId) return prev;
      const next = [...prev];
      next[q.index] = {
        kanjiId: q.kanjiId,
        kanji: q.kanji,
        reading: q.reading,
        meaning: q.meaning,
        level: q.level,
        isCorrect: false,
        responseTimeMs: 0,
        pointsEarned: 0,
      };
      return next;
    });
  }, [room.status, q]);

  useEffect(() => {
    if (room.status === 'finished') {
      const serverLogs = room.finalResult?.questionLogsByUser?.[user.id];
      const source = serverLogs && serverLogs.length > 0 ? serverLogs : capturedLogs;
      const firstKana = source.findIndex((l) => isKanaLevel(l.level));
      setReviewIdx(firstKana >= 0 ? firstKana : 0);
    } else if (room.status === 'waiting') {
      setCapturedLogs([]);
      setReviewIdx(0);
    }
  }, [room.status, room.finalResult?.matchId, user.id]);

  // Live countdown timer
  useEffect(() => {
    if (room.status !== 'playing' || !room.questionStartedAt) return;
    const tick = () => {
      const elapsed = Date.now() - (room.questionStartedAt ?? Date.now());
      setRemainingMs(Math.max(0, room.timeLimitMs - elapsed));
    };
    tick();
    const id = setInterval(tick, 80);
    return () => clearInterval(id);
  }, [room.status, room.questionStartedAt, room.timeLimitMs, room.currentQuestionIndex]);

  // Play sound on reveal or victory
  useEffect(() => {
    if (room.status === 'finished') {
      sfx.playVictory();
    }
  }, [room.status]);

  // Keyboard shortcuts 1-4
  useEffect(() => {
    if (room.status !== 'playing' || !q || myAnsweredThisRound) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1 && q.options[idx]) {
        handleChoose(q.options[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  function handleChoose(option: string) {
    if (!q || myAnsweredThisRound || room.status !== 'playing') return;
    setSelectedOption(option);
    onSubmitAnswer(q.index, option);
  }

  // ==================== FINISHED PODIUM ====================
  if (room.status === 'finished' && room.finalResult) {
    const winner = room.finalResult.players[0];
    const myLogs = room.finalResult.questionLogsByUser?.[user.id] ?? capturedLogs;
    const safeReviewIdx = myLogs.length > 0 ? Math.min(reviewIdx, myLogs.length - 1) : 0;
    const activeReview = myLogs[safeReviewIdx];
    const activeStudy = activeReview ? findStudyEntryById(activeReview.kanjiId) : undefined;
    const activeIsKana = activeReview ? isKanaLevel(activeReview.level) : false;

    return (
      <section className="pixel-card p-6 sm:p-8 max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 mx-auto rounded-[6px] border-2 border-[#3b2314] bg-[#ffedd5] text-[#ea580c] flex items-center justify-center">
            <Trophy className="w-7 h-7" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#2a180d]">
            Battle Selesai!
          </h2>
          <p className="text-sm text-[#7c5840]">
            Pemenang: <strong className="text-[#c2410c]">{winner?.name}</strong> · Skor murni
            kecepatan & akurasi ({formatArenaLevelLabel(room.jlptLevel, room.kanaSoundFilter)})
          </p>
        </div>

        <div className="space-y-3">
          {room.finalResult.players.map((p, idx) => (
            <div
              key={p.userId}
              className={`border-2 rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                p.isWinner
                  ? 'bg-[#ffedd5] border-[#ea580c]'
                  : 'bg-[#fffaf5] border-[#3b2314]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="font-mono-tabular font-extrabold text-lg w-7 text-[#3b2314]">
                  #{idx + 1}
                </span>
                <PixelSprite config={p.avatarConfig} size={50} />
                <div>
                  <div className="font-bold text-sm text-[#2a180d]">
                    {p.name} {p.userId === user.id ? '(Kamu)' : ''}
                  </div>
                  <div className="text-xs text-[#7c5840] font-mono-tabular">
                    Benar {p.correctCount}/{p.totalQuestions} ({p.accuracyPct}%) · Rata-rata
                    kecepatan respon {formatResponseSeconds(p.avgResponseMs)}
                  </div>
                </div>
              </div>

              <div className="text-right font-mono-tabular">
                <div className="text-xl font-extrabold text-[#2a180d]">{p.score} pts</div>
                {p.userId === user.id && (
                  <div className="text-xs font-bold text-[#c2410c]">
                    Rating {p.ratingDelta >= 0 ? `+${p.ratingDelta}` : p.ratingDelta}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Post-Battle Review & Animated Kakijun */}
        {myLogs.length > 0 && (
          <div
            data-testid="duel-review-section"
            className="border-t-2 border-dashed border-[#fed7aa] pt-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-[#2a180d] flex items-center gap-2">
                <PenTool className="w-4 h-4 text-[#ea580c]" />
                <span>Review Soal Battle & Kakijun ({myLogs.length} Soal)</span>
              </h3>
              <span className="text-[11px] font-semibold text-[#7c5840]">
                Pilih huruf/kata untuk review pembahasan & gerakan kakijun
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {myLogs.map((log, idx) => {
                const active = idx === safeReviewIdx;
                return (
                  <button
                    key={`${log.kanjiId}-${idx}`}
                    type="button"
                    data-testid={`duel-review-item-${idx}`}
                    onClick={() => setReviewIdx(idx)}
                    className={`px-3 py-1.5 rounded-[6px] border-2 font-jp text-sm font-black flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : log.isCorrect
                          ? 'bg-[#dcfce7] border-[#16a34a] text-[#166534]'
                          : 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]'
                    }`}
                  >
                    <span>{log.kanji}</span>
                    {log.responseTimeMs > 0 && (
                      <span className="font-mono-tabular text-[11px]">
                        {log.isCorrect ? '✓' : '✕'}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activeReview && (
              <div className="space-y-3">
                <div className="bg-[#fffaf5] border-2 border-[#3b2314] rounded-[6px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-jp text-3xl font-black text-[#2a180d]">
                        {activeReview.kanji}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-[4px] bg-[#ffedd5] border border-[#ea580c] text-[#9a3412]">
                        {formatArenaLevelLabel(activeReview.level)}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#c2410c] mt-1">
                      Bacaan: {activeReview.reading}
                      {activeStudy?.romaji && activeStudy.romaji !== activeReview.reading
                        ? ` (${activeStudy.romaji})`
                        : ''}
                    </div>
                    <div className="text-xs text-[#3b2314] mt-0.5">
                      {activeReview.meaning}
                      {activeStudy
                        ? ` · Contoh: ${activeStudy.exampleWord} (${activeStudy.exampleReading}) = ${activeStudy.exampleMeaning}`
                        : ''}
                    </div>
                  </div>
                  {activeReview.responseTimeMs > 0 && (
                    <div className="font-mono-tabular text-xs font-bold text-[#7c5840] shrink-0">
                      {activeReview.isCorrect ? 'Benar' : 'Salah'} ·{' '}
                      {formatResponseSeconds(activeReview.responseTimeMs)}
                    </div>
                  )}
                </div>

                {activeIsKana && (
                  <KanaStrokeAnimator
                    character={activeReview.kanji}
                    reading={activeStudy?.romaji ?? activeReview.reading}
                    strokes={activeStudy?.strokes}
                    autoPlay
                  />
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onOpenFlashcards}
            className="pixel-btn bg-[#ea580c] text-white font-display font-bold text-sm py-2.5 px-5 flex items-center gap-2 cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
            <span>Latih Kotoba via Flashcard</span>
          </button>
          <button
            type="button"
            onClick={onLeaveRoom}
            className="pixel-btn bg-white text-[#3b2314] font-display font-bold text-sm py-2.5 px-5 flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Kembali ke Lobby</span>
          </button>
        </div>
      </section>
    );
  }

  // ==================== ACTIVE DUEL HUD ====================
  const timerPct = Math.max(0, Math.min(100, (remainingMs / room.timeLimitMs) * 100));
  const myAccuracy = me ? calculateAccuracyPct(me.correctCount, me.answeredCount) : 0;
  const myAvgMs =
    me && me.answeredCount > 0 ? Math.round(me.totalResponseMs / me.answeredCount) : 0;

  const currentIsKana = q ? isKanaLevel(q.level) : isKanaLevel(room.jlptLevel);
  const promptMain = q ? (q.promptDisplay ?? q.kanji) : '';

  const furiganaState = q
    ? getFuriganaVisibility({
        showFurigana,
        promptType: q.promptType,
        isRevealed: myAnsweredThisRound || Boolean(room.lastReveal),
        isKana: currentIsKana,
      })
    : { showPromptFurigana: false, showExampleFurigana: false, maskedForReadingQuestion: false };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Top Duel Status Strip */}
      <div className="pixel-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm font-bold text-[#2a180d]">
          <span className="font-mono-tabular">
            Soal {room.currentQuestionIndex + 1}/{room.questionCount}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatArenaLevelLabel(room.jlptLevel, room.kanaSoundFilter)}</span>
          <span aria-hidden="true">·</span>
          <span className="text-xs font-normal text-[#7c5840]">Skor murni kecepatan & akurasi</span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-mono-tabular font-bold text-[#3b2314]">
          {!currentIsKana && (
            <button
              type="button"
              data-testid="duel-furigana-toggle"
              aria-pressed={showFurigana}
              onClick={onToggleFurigana}
              className={`px-2.5 py-1 rounded-[6px] border-2 font-sans text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                showFurigana
                  ? 'bg-[#ea580c] border-[#3b2314] text-white'
                  : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
              }`}
            >
              {showFurigana ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{showFurigana ? 'Sembunyikan Furigana' : 'Tampilkan Furigana'}</span>
            </button>
          )}
          <span>Akurasi: {myAccuracy}%</span>
          <span>Rata-rata kecepatan respon: {formatResponseSeconds(myAvgMs)}</span>
          <span className="flex items-center gap-1 text-[#c2410c]">
            <Clock className="w-3.5 h-3.5" />
            {(remainingMs / 1000).toFixed(1)} detik
          </span>
        </div>
      </div>

      {/* Countdown Progress Bar */}
      <div className="h-3 bg-white border-2 border-[#3b2314] rounded-[4px] overflow-hidden">
        <div
          className={`h-full transition-all duration-75 ${
            timerPct > 40 ? 'bg-[#f97316]' : timerPct > 20 ? 'bg-[#f59e0b]' : 'bg-[#dc2626]'
          }`}
          style={{ width: `${timerPct}%` }}
        />
      </div>

      {/* JRPG Pixel Battle Stage */}
      <div className="pixel-card p-4 sm:p-5 bg-gradient-to-b from-[#fff7ed] to-[#ffedd5]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {room.players.map((p, idx) => {
            const pose =
              p.lastAnswerCorrect === true
                ? 'attack'
                : p.lastAnswerCorrect === false
                  ? 'hit'
                  : 'idle';
            return (
              <div
                key={p.userId}
                className="bg-white/95 border-2 border-[#3b2314] rounded-[6px] p-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PixelSprite config={p.avatarConfig} size={58} pose={pose} flipX={idx % 2 === 1} />
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-sm text-[#2a180d] truncate">
                      {p.name} {p.userId === user.id ? '(Kamu)' : ''}
                    </div>
                    {/* HP Bar */}
                    <div className="mt-1.5 w-full max-w-[160px] h-2.5 bg-[#ffedd5] border border-[#3b2314] rounded-[2px] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${
                          p.hp > 50 ? 'bg-[#ea580c]' : p.hp > 25 ? 'bg-[#f59e0b]' : 'bg-[#dc2626]'
                        }`}
                        style={{ width: `${p.hp}%` }}
                      />
                    </div>
                    <div className="text-[11px] font-mono-tabular text-[#7c5840] mt-1">
                      HP {p.hp}/100 · Benar {p.correctCount}
                    </div>
                  </div>
                </div>

                <div className="text-right font-mono-tabular shrink-0">
                  <div className="text-lg font-extrabold text-[#2a180d]">{p.score}</div>
                  {p.lastAnswerCorrect !== null && (
                    <div
                      className={`text-[11px] font-bold ${
                        p.lastAnswerCorrect ? 'text-[#16a34a]' : 'text-[#dc2626]'
                      }`}
                    >
                      {p.lastAnswerCorrect
                        ? `+${p.lastPointsEarned} (${formatResponseSeconds(p.lastResponseMs ?? 0)})`
                        : 'Meleset'}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Question Card */}
      {q && (
        <div className="pixel-card p-6 sm:p-8 text-center space-y-6">
          <div>
            <span className="text-xs font-bold text-[#ea580c] tracking-wide uppercase">
              {q.promptText}
            </span>
            <div
              data-testid="duel-kanji-prompt"
              className="font-jp text-6xl sm:text-7xl font-black text-[#2a180d] my-3 select-none leading-tight"
            >
              {furiganaState.showPromptFurigana ? (
                <ruby data-testid="duel-kanji-furigana">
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
            {!currentIsKana || Boolean(room.lastReveal) ? (
              <p className="text-xs text-[#7c5840]">
                Contoh kata:{' '}
                <span className="font-jp font-bold text-[#3b2314]">
                  {furiganaState.showExampleFurigana ? (
                    <ruby data-testid="duel-example-furigana">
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
            {q.options.map((opt, idx) => {
              const isSelected = selectedOption === opt;
              const revealedCorrect = room.lastReveal?.correctAnswer === opt;
              const revealedWrong =
                room.lastReveal && isSelected && room.lastReveal.correctAnswer !== opt;

              let btnStyle = 'bg-white text-[#2a180d] hover:bg-[#fff7ed]';
              if (revealedCorrect) {
                btnStyle = 'bg-[#dcfce7] border-[#16a34a] text-[#166534]';
              } else if (revealedWrong) {
                btnStyle = 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]';
              } else if (isSelected) {
                btnStyle = 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]';
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={myAnsweredThisRound || Boolean(room.lastReveal)}
                  onClick={() => handleChoose(opt)}
                  className={`pixel-btn p-4 text-left font-bold text-base flex items-center justify-between gap-3 cursor-pointer ${btnStyle}`}
                >
                  <span className="flex items-center gap-3">
                    <span className="font-mono-tabular text-xs w-6 h-6 rounded-[4px] border border-[#3b2314] bg-[#fffaf5] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-jp">{opt}</span>
                  </span>
                  {revealedCorrect && <CheckCircle2 className="w-5 h-5 text-[#16a34a] shrink-0" />}
                  {revealedWrong && <XCircle className="w-5 h-5 text-[#dc2626] shrink-0" />}
                </button>
              );
            })}
          </div>

          {room.lastReveal && (
            <div className="pixel-card-soft p-3 text-sm text-[#2a180d]">
              <strong>{room.lastReveal.kanji}</strong> ({room.lastReveal.reading}) ={' '}
              <strong>{room.lastReveal.meaning}</strong>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
