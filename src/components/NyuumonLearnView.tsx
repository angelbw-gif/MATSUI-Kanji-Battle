import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  PenTool,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  KANA_SOUND_GROUPS,
  KANA_SOUND_LABELS,
  formatArenaLevelLabel,
  generateQuestions,
} from '../shared/gameRules.ts';
import { KANA_DATA, type KanaEntry } from '../shared/kanaData.ts';
import type {
  DuelQuestion,
  KanaScript,
  KanaSoundFilter,
  KanaSoundGroup,
  QuestionFocus,
} from '../shared/types.ts';
import {
  getPreparedKanaIds,
  togglePreparedKanaId,
} from '../utils/nyuumonPrepStore.ts';
import { sfx } from '../utils/sound.ts';
import { KanaStrokeAnimator } from './KanaStrokeAnimator.tsx';

interface NyuumonLearnViewProps {
  userEmail: string;
  onGoToQuiz: (level: KanaScript, soundFilter: KanaSoundFilter) => void;
  onGoToLobby: (level: KanaScript, soundFilter: KanaSoundFilter) => void;
}

type LearnSubMode = 'guide' | 'practice';

interface KanaRowGroup {
  label: string;
  entries: KanaEntry[];
}

const SOUND_TABS: Array<{ id: KanaSoundGroup; title: string; count: number }> = [
  { id: 'seion', title: 'Seion (Dasar)', count: 46 },
  { id: 'dakuon', title: 'Dakuon (゛)', count: 20 },
  { id: 'handakuon', title: 'Handakuon (゜)', count: 5 },
  { id: 'youon', title: 'Yōon (ゃゅょ)', count: 33 },
];

const SOUND_RULE_TIPS: Record<KanaSoundGroup, string> = {
  seion:
    'Huruf dasar murni Jepang (46 huruf): 5 vokal (a-i-u-e-o), konsonan dasar, dan bunyi penutup "n".',
  dakuon:
    'Tambahkan tanda tenten (゛) di kanan atas untuk mengubah bunyi k→g, s→z/j, t→d, dan h→b.',
  handakuon:
    'Tambahkan lingkaran kecil maru (゜) di baris "h" (は–ほ) untuk menghasilkan bunyi "p" (pa–po).',
  youon:
    'Gabungkan huruf berakhiran vokal "i" dengan や/ゆ/よ kecil (ゃ/ゅ/ょ) dalam 1 ketukan bunyi gabungan.',
};

const SEION_ROW_DEFS: Array<[string, number, number]> = [
  ['Baris Vokal (A)', 0, 5],
  ['Baris K (Ka–Ko)', 5, 10],
  ['Baris S (Sa–So)', 10, 15],
  ['Baris T (Ta–To)', 15, 20],
  ['Baris N (Na–No)', 20, 25],
  ['Baris H (Ha–Ho)', 25, 30],
  ['Baris M (Ma–Mo)', 30, 35],
  ['Baris Y (Ya–Yo)', 35, 38],
  ['Baris R (Ra–Ro)', 38, 43],
  ['Baris W & N', 43, 46],
];

const DAKUON_ROW_DEFS: Array<[string, number, number]> = [
  ['Baris G (か + ゛)', 0, 5],
  ['Baris Z (さ + ゛)', 5, 10],
  ['Baris D (た + ゛)', 10, 15],
  ['Baris B (は + ゛)', 15, 20],
];

const YOUON_ROW_LABELS = [
  'Kya · Kyu · Kyo',
  'Gya · Gyu · Gyo',
  'Sha · Shu · Sho',
  'Ja · Ju · Jo',
  'Cha · Chu · Cho',
  'Nya · Nyu · Nyo',
  'Hya · Hyu · Hyo',
  'Bya · Byu · Byo',
  'Pya · Pyu · Pyo',
  'Mya · Myu · Myo',
  'Rya · Ryu · Ryo',
];

function groupKanaRows(entries: KanaEntry[], soundGroup: KanaSoundGroup): KanaRowGroup[] {
  if (soundGroup === 'seion') {
    return SEION_ROW_DEFS.map(([label, start, end]) => ({
      label,
      entries: entries.slice(start, end),
    })).filter((g) => g.entries.length > 0);
  }
  if (soundGroup === 'dakuon') {
    return DAKUON_ROW_DEFS.map(([label, start, end]) => ({
      label,
      entries: entries.slice(start, end),
    })).filter((g) => g.entries.length > 0);
  }
  if (soundGroup === 'handakuon') {
    return [{ label: 'Baris P (は + ゜)', entries }];
  }
  const rows: KanaRowGroup[] = [];
  for (let i = 0; i < entries.length; i += 3) {
    rows.push({
      label: YOUON_ROW_LABELS[Math.floor(i / 3)] ?? `Baris ${Math.floor(i / 3) + 1}`,
      entries: entries.slice(i, i + 3),
    });
  }
  return rows;
}

export function NyuumonLearnView({
  userEmail,
  onGoToQuiz,
  onGoToLobby,
}: NyuumonLearnViewProps) {
  const [subMode, setSubMode] = useState<LearnSubMode>('guide');
  const [script, setScript] = useState<KanaScript>('HIRAGANA');
  const [soundGroup, setSoundGroup] = useState<KanaSoundGroup>('seion');
  const [selectedId, setSelectedId] = useState<string>('hira-a');
  const detailStageRef = useRef<HTMLElement | null>(null);
  const [preparedIds, setPreparedIds] = useState<string[]>(() =>
    getPreparedKanaIds(userEmail)
  );

  // Practice (Latihan Santai Tanpa Skor) state
  const [practiceScript, setPracticeScript] = useState<KanaScript | 'KANA'>('HIRAGANA');
  const [practiceSound, setPracticeSound] = useState<KanaSoundFilter>('all');
  const [practiceFocus, setPracticeFocus] = useState<QuestionFocus>('mixed');
  const [practiceOnlyUnprepared, setPracticeOnlyUnprepared] = useState(false);
  const [practiceNonce, setPracticeNonce] = useState(1);
  const [practiceIdx, setPracticeIdx] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);
  const [showPracticeKakijun, setShowPracticeKakijun] = useState(false);
  const [practiceAttempted, setPracticeAttempted] = useState(0);
  const [practiceCorrect, setPracticeCorrect] = useState(0);

  const preparedSet = useMemo(() => new Set(preparedIds), [preparedIds]);

  const scriptEntries = useMemo(
    () => KANA_DATA.filter((k) => k.level === script),
    [script]
  );

  const activeGroupEntries = useMemo(
    () => scriptEntries.filter((k) => k.soundGroup === soundGroup),
    [scriptEntries, soundGroup]
  );

  const activeRows = useMemo(
    () => groupKanaRows(activeGroupEntries, soundGroup),
    [activeGroupEntries, soundGroup]
  );

  const activeEntry =
    activeGroupEntries.find((k) => k.id === selectedId) ?? activeGroupEntries[0];

  const activeEntryIndex = activeEntry
    ? activeGroupEntries.findIndex((k) => k.id === activeEntry.id)
    : 0;

  const scriptReadyCount = useMemo(
    () => scriptEntries.filter((k) => preparedSet.has(k.id)).length,
    [scriptEntries, preparedSet]
  );

  const groupReadyCount = useMemo(
    () => activeGroupEntries.filter((k) => preparedSet.has(k.id)).length,
    [activeGroupEntries, preparedSet]
  );

  // Practice question generation (latihan mandiri tanpa skor)
  const practiceQuestions: DuelQuestion[] = useMemo(() => {
    const rawPool = KANA_DATA.filter((k) => {
      if (practiceScript !== 'KANA' && k.level !== practiceScript) return false;
      if (practiceSound !== 'all' && k.soundGroup !== practiceSound) return false;
      if (practiceOnlyUnprepared && preparedSet.has(k.id)) return false;
      return true;
    });

    const effectiveSound: KanaSoundFilter =
      rawPool.length > 0 ? practiceSound : practiceSound;
    const baseQs = generateQuestions({
      level: practiceScript,
      kanaSoundFilter: effectiveSound,
      count: practiceSound === 'handakuon' && practiceScript !== 'KANA' ? 5 : 15,
      focus: practiceFocus,
      seed: practiceNonce * 7919 + practiceScript.length * 97,
    });

    if (!practiceOnlyUnprepared || rawPool.length === 0) {
      return baseQs;
    }
    const filteredIds = new Set(rawPool.map((r) => r.id));
    const filteredQs = baseQs.filter((q) => filteredIds.has(q.kanjiId));
    return filteredQs.length > 0 ? filteredQs : baseQs;
  }, [
    practiceScript,
    practiceSound,
    practiceFocus,
    practiceOnlyUnprepared,
    practiceNonce,
    preparedSet,
  ]);

  const safePracticeIdx =
    practiceQuestions.length > 0 ? practiceIdx % practiceQuestions.length : 0;
  const activePracticeQ = practiceQuestions[safePracticeIdx];
  const activePracticeEntry = activePracticeQ
    ? KANA_DATA.find((k) => k.id === activePracticeQ.kanjiId) ?? null
    : null;

  function handleSelectScript(nextScript: KanaScript) {
    setScript(nextScript);
    const first = KANA_DATA.find(
      (k) => k.level === nextScript && k.soundGroup === soundGroup
    );
    if (first) setSelectedId(first.id);
    setPracticeScript(nextScript);
    setPracticeIdx(0);
    setChosenOpt(null);
    setShowPracticeKakijun(false);
  }

  function handleSelectSoundGroup(nextGroup: KanaSoundGroup) {
    setSoundGroup(nextGroup);
    const first = KANA_DATA.find(
      (k) => k.level === script && k.soundGroup === nextGroup
    );
    if (first) setSelectedId(first.id);
    setPracticeSound(nextGroup);
    setPracticeIdx(0);
    setChosenOpt(null);
    setShowPracticeKakijun(false);
  }

  function handleToggleReady(kanaId: string, forceValue?: boolean) {
    const updated = togglePreparedKanaId(userEmail, kanaId, forceValue);
    setPreparedIds(updated);
    sfx.playFlip();
  }

  function handleStepEntry(dir: -1 | 1) {
    if (activeGroupEntries.length === 0) return;
    const nextIdx =
      (activeEntryIndex + dir + activeGroupEntries.length) % activeGroupEntries.length;
    setSelectedId(activeGroupEntries[nextIdx].id);
    sfx.playFlip();
  }

  function handleAnswerPractice(option: string) {
    if (!activePracticeQ || chosenOpt !== null) return;
    setChosenOpt(option);
    setPracticeAttempted((c) => c + 1);
    if (option === activePracticeQ.correctAnswer) {
      setPracticeCorrect((c) => c + 1);
      sfx.playCorrect();
    } else {
      sfx.playWrong();
    }
  }

  function handleNextPractice() {
    setChosenOpt(null);
    setShowPracticeKakijun(false);
    if (safePracticeIdx + 1 >= practiceQuestions.length) {
      setPracticeNonce((n) => n + 1);
      setPracticeIdx(0);
    } else {
      setPracticeIdx((idx) => idx + 1);
    }
  }

  function handleResetPractice(nextScript = practiceScript, nextSound = practiceSound, nextFocus = practiceFocus) {
    setPracticeScript(nextScript);
    setPracticeSound(nextSound);
    setPracticeFocus(nextFocus);
    setPracticeIdx(0);
    setChosenOpt(null);
    setShowPracticeKakijun(false);
    setPracticeNonce((n) => n + 1);
  }

  const readyPct =
    scriptEntries.length > 0
      ? Math.round((scriptReadyCount / scriptEntries.length) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header & Mode Switcher */}
      <section className="pixel-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-[#9a3412]">
              入門 · Persiapan Dasar (Non-JLPT)
            </div>
            <h1 className="font-display text-2xl font-extrabold text-[#2a180d]">
              Belajar &amp; Persiapan Nyuumon (Hiragana &amp; Katakana)
            </h1>
            <p className="text-xs text-[#7c5840] max-w-2xl">
              Kenali bentuk huruf, cara baca, aturan bunyi (Seion, Dakuon, Handakuon, Yōon), dan
              urutan goresan kakijun tanpa tekanan waktu atau penalti skor.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="learn-go-quiz-btn"
              onClick={() => onGoToQuiz(script, subMode === 'guide' ? soundGroup : practiceSound)}
              className="pixel-btn bg-white text-[#9a3412] text-xs font-bold py-2 px-3.5 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Target className="w-3.5 h-3.5" />
              <span>Uji di Kuis 入門</span>
            </button>
            <button
              type="button"
              data-testid="learn-go-lobby-btn"
              onClick={() => onGoToLobby(script, subMode === 'guide' ? soundGroup : practiceSound)}
              className="pixel-btn bg-[#ea580c] text-white text-xs font-bold py-2 px-3.5 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Swords className="w-3.5 h-3.5" />
              <span>Siap Battle 入門</span>
            </button>
          </div>
        </div>

        {/* Readiness Progress Strip + Sub-mode Switcher */}
        <div className="border-t-2 border-dashed border-[#fed7aa] pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="learn-mode-guide"
              onClick={() => setSubMode('guide')}
              className={`px-3.5 py-2 text-xs font-bold rounded-[6px] border-2 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subMode === 'guide'
                  ? 'bg-[#ea580c] border-[#3b2314] text-white'
                  : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Peta Huruf &amp; Kakijun</span>
            </button>
            <button
              type="button"
              data-testid="learn-mode-practice"
              onClick={() => setSubMode('practice')}
              className={`px-3.5 py-2 text-xs font-bold rounded-[6px] border-2 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                subMode === 'practice'
                  ? 'bg-[#c2410c] border-[#3b2314] text-white'
                  : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Latihan Santai (Tanpa Skor)</span>
            </button>
          </div>

          <div className="flex items-center gap-3 min-w-[230px]">
            <div className="flex-1">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#3b2314] font-mono-tabular mb-1">
                <span>
                  Kesiapan {script === 'HIRAGANA' ? 'Hiragana' : 'Katakana'}
                </span>
                <span>
                  {scriptReadyCount}/{scriptEntries.length} ({readyPct}%)
                </span>
              </div>
              <div className="w-full h-2.5 bg-[#fff7ed] border border-[#3b2314] rounded-[4px] overflow-hidden">
                <div
                  className="h-full bg-[#16a34a] transition-all duration-200"
                  style={{ width: `${readyPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {subMode === 'guide' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Zone: Script, Sound Group Tabs & Grouped Character Map */}
          <section className="lg:col-span-7 pixel-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  data-testid="learn-script-hiragana"
                  onClick={() => handleSelectScript('HIRAGANA')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer whitespace-nowrap ${
                    script === 'HIRAGANA'
                      ? 'bg-[#ea580c] border-[#3b2314] text-white'
                      : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                  }`}
                >
                  ひらがな Hiragana (104)
                </button>
                <button
                  type="button"
                  data-testid="learn-script-katakana"
                  onClick={() => handleSelectScript('KATAKANA')}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer whitespace-nowrap ${
                    script === 'KATAKANA'
                      ? 'bg-[#c2410c] border-[#3b2314] text-white'
                      : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                  }`}
                >
                  カタカナ Katakana (104)
                </button>
              </div>
              <span className="font-mono-tabular text-xs font-bold text-[#7c5840]">
                Grup ini: {groupReadyCount}/{activeGroupEntries.length} siap
              </span>
            </div>

            {/* Sound Group Segmented Tabs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {SOUND_TABS.map((tab) => {
                const active = soundGroup === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`learn-group-${tab.id}`}
                    onClick={() => handleSelectSoundGroup(tab.id)}
                    className={`px-2 py-2 text-[11px] font-bold rounded-[6px] border-2 cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#c2410c] border-[#3b2314] text-white'
                        : 'bg-[#fff7ed] border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                    }`}
                  >
                    {tab.title} · {tab.count}
                  </button>
                );
              })}
            </div>

            {/* Pedagogical Rule Summary */}
            <div className="pixel-card-soft px-3.5 py-2.5 text-xs text-[#3b2314]">
              <span className="font-bold text-[#9a3412]">
                {KANA_SOUND_LABELS[soundGroup].label}:
              </span>{' '}
              {SOUND_RULE_TIPS[soundGroup]}
            </div>

            {/* Structured Gojūon / Sound Rows */}
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {activeRows.map((row) => (
                <div key={row.label} className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#7c5840] border-b border-dashed border-[#fed7aa] pb-0.5">
                    {row.label}
                  </div>
                  <div
                    className={`grid ${
                      soundGroup === 'youon' ? 'grid-cols-3' : 'grid-cols-5'
                    } gap-2`}
                  >
                    {row.entries.map((item) => {
                      const isSelected = activeEntry?.id === item.id;
                      const isReady = preparedSet.has(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`learn-cell-${item.id}`}
                          onClick={() => {
                            setSelectedId(item.id);
                            sfx.playFlip();
                            requestAnimationFrame(() => {
                              detailStageRef.current?.scrollIntoView({
                                behavior: 'smooth',
                                block: 'start',
                              });
                            });
                          }}
                          className={`relative p-2 rounded-[6px] border-2 text-center cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-[#ea580c] border-[#3b2314] text-white'
                              : isReady
                                ? 'bg-[#f0fdf4] border-[#16a34a] text-[#14532d] hover:border-[#3b2314]'
                                : 'bg-[#fffaf5] border-[#fed7aa] text-[#2a180d] hover:border-[#3b2314]'
                          }`}
                        >
                          {isReady && (
                            <span
                              className={`absolute top-1 right-1 inline-flex items-center justify-center w-3.5 h-3.5 rounded-[3px] ${
                                isSelected ? 'bg-white text-[#16a34a]' : 'bg-[#16a34a] text-white'
                              }`}
                              title="Sudah Siap"
                            >
                              <Check className="w-2.5 h-2.5" />
                            </span>
                          )}
                          <div
                            className={`font-jp font-black leading-none ${
                              item.kanji.length > 1 ? 'text-xl sm:text-2xl' : 'text-2xl'
                            }`}
                          >
                            {item.kanji}
                          </div>
                          <div
                            className={`font-mono-tabular text-[11px] font-bold mt-1 ${
                              isSelected ? 'text-[#fff7ed]' : 'text-[#7c5840]'
                            }`}
                          >
                            {item.romaji}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Right Zone: Interactive Detail Stage + Audio + Kakijun + Ready Toggle */}
          <section
            ref={detailStageRef}
            data-testid="learn-detail-stage"
            className="lg:col-span-5 pixel-card p-5 space-y-4 scroll-mt-28"
          >
            {activeEntry && (
              <>
                <div className="flex items-start justify-between gap-3 border-b-2 border-dashed border-[#fed7aa] pb-3">
                  <div>
                    <div className="text-xs font-bold text-[#9a3412]">
                      {formatArenaLevelLabel(activeEntry.level, activeEntry.soundGroup)}
                    </div>
                    <div className="flex items-baseline gap-3 mt-1">
                      <span
                        data-testid="learn-active-char"
                        className="font-jp text-5xl font-black text-[#2a180d]"
                      >
                        {activeEntry.kanji}
                      </span>
                      <span className="font-mono-tabular text-2xl font-extrabold text-[#ea580c]">
                        {activeEntry.romaji}
                      </span>
                    </div>
                    {activeEntry.composition && (
                      <div
                        data-testid="learn-composition-hint"
                        className="mt-1.5 inline-block text-xs font-bold font-jp bg-[#fff7ed] border border-[#fed7aa] px-2 py-0.5 rounded-[4px] text-[#9a3412]"
                      >
                        Pola: {activeEntry.composition}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="learn-speak-btn"
                      onClick={() => sfx.speakJapanese(activeEntry.kanji)}
                      className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-1.5 px-3 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#ea580c]" />
                      <span>Dengarkan</span>
                    </button>
                    <button
                      type="button"
                      data-testid="learn-toggle-ready-btn"
                      onClick={() => handleToggleReady(activeEntry.id)}
                      className={`pixel-btn text-xs font-bold py-1.5 px-3 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        preparedSet.has(activeEntry.id)
                          ? 'bg-[#dcfce7] text-[#166534]'
                          : 'bg-[#c2410c] text-white'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {preparedSet.has(activeEntry.id) ? 'Sudah Siap' : 'Tandai Siap'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Kakijun Stroke Animator */}
                <KanaStrokeAnimator
                  character={activeEntry.kanji}
                  reading={activeEntry.romaji}
                  strokes={activeEntry.strokes}
                  size={196}
                  autoPlay
                />

                {/* Example Vocabulary Card */}
                <div className="pixel-card-soft p-3.5 flex items-center justify-between gap-3">
                  <div className="text-xs text-[#3b2314]">
                    <div className="font-bold text-[#9a3412]">Contoh Kosakata</div>
                    <div className="mt-1">
                      <strong className="font-jp text-base text-[#2a180d]">
                        {activeEntry.exampleWord}
                      </strong>{' '}
                      <span className="font-mono-tabular text-[#7c5840]">
                        ({activeEntry.exampleReading})
                      </span>{' '}
                      = <span className="font-semibold">{activeEntry.exampleMeaning}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => sfx.speakJapanese(activeEntry.exampleWord)}
                    aria-label={`Dengarkan kata ${activeEntry.exampleWord}`}
                    className="pixel-btn bg-white text-[#3b2314] p-2 cursor-pointer shrink-0"
                    title="Dengarkan contoh kata"
                  >
                    <Volume2 className="w-4 h-4 text-[#ea580c]" />
                  </button>
                </div>

                {/* Prev / Next Navigation */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="learn-prev-btn"
                    onClick={() => handleStepEntry(-1)}
                    className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-2 px-3 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Sebelumnya</span>
                  </button>
                  <span className="font-mono-tabular text-xs font-bold text-[#7c5840]">
                    {activeEntryIndex + 1} / {activeGroupEntries.length}
                  </span>
                  <button
                    type="button"
                    data-testid="learn-next-btn"
                    onClick={() => handleStepEntry(1)}
                    className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-2 px-3 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        /* Latihan Santai (No Timer, No Score Penalty, Preparation Practice) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Practice Filter Controls */}
          <section className="lg:col-span-4 pixel-card p-5 space-y-4">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#2a180d]">
                Pengaturan Latihan Santai
              </h2>
              <p className="text-xs text-[#7c5840] mt-0.5">
                Bebas waktu dan tidak memengaruhi ranking atau skor JLPT.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#3b2314]">Skrip Huruf</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'HIRAGANA', label: 'Hiragana' },
                    { id: 'KATAKANA', label: 'Katakana' },
                    { id: 'KANA', label: 'Campur' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`practice-script-${item.id.toLowerCase()}`}
                    onClick={() => handleResetPractice(item.id, practiceSound, practiceFocus)}
                    className={`py-2 px-2 text-xs font-bold rounded-[6px] border-2 cursor-pointer whitespace-nowrap ${
                      practiceScript === item.id
                        ? 'bg-[#c2410c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#3b2314]">Jenis Bunyi</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(['all', ...KANA_SOUND_GROUPS] as KanaSoundFilter[]).map((sf) => (
                  <button
                    key={sf}
                    type="button"
                    data-testid={`practice-sound-${sf}`}
                    onClick={() => handleResetPractice(practiceScript, sf, practiceFocus)}
                    className={`py-1.5 px-2 text-[11px] font-bold rounded-[6px] border-2 cursor-pointer whitespace-nowrap ${
                      practiceSound === sf
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {KANA_SOUND_LABELS[sf].label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-[#3b2314]">Fokus Tebakan</span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'mixed', label: 'Campuran' },
                    { id: 'reading', label: 'Baca Romaji' },
                    { id: 'meaning', label: 'Tebak Huruf' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleResetPractice(practiceScript, practiceSound, f.id)}
                    className={`py-1.5 px-2 text-[11px] font-bold rounded-[6px] border-2 cursor-pointer whitespace-nowrap ${
                      practiceFocus === f.id
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setPracticeOnlyUnprepared((v) => !v);
                setPracticeIdx(0);
                setChosenOpt(null);
                setShowPracticeKakijun(false);
              }}
              className={`w-full py-2 px-3 text-xs font-bold rounded-[6px] border-2 text-left flex items-center justify-between cursor-pointer ${
                practiceOnlyUnprepared
                  ? 'bg-[#dcfce7] border-[#16a34a] text-[#166534]'
                  : 'bg-[#fff7ed] border-[#fed7aa] text-[#3b2314]'
              }`}
            >
              <span>Prioritaskan yang Belum Siap</span>
              <span className="font-mono-tabular">
                {practiceOnlyUnprepared ? 'Aktif' : 'Semua'}
              </span>
            </button>

            <div className="pixel-card-soft p-3 flex items-center justify-between text-xs font-mono-tabular">
              <div>
                <div className="text-[#7c5840]">Sesi Latihan Ini</div>
                <div className="font-extrabold text-[#2a180d]">
                  Benar {practiceCorrect} / {practiceAttempted}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleResetPractice()}
                className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-1.5 px-2.5 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Acak Soal</span>
              </button>
            </div>
          </section>

          {/* Active Self-Check Card */}
          <section className="lg:col-span-8 pixel-card p-6 space-y-5">
            {activePracticeQ && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#7c5840]">
                  <span>
                    {formatArenaLevelLabel(
                      activePracticeQ.level,
                      activePracticeEntry?.soundGroup
                    )}
                  </span>
                  <span className="font-mono-tabular">
                    Latihan Tanpa Batas Waktu · Kartu {safePracticeIdx + 1}/
                    {practiceQuestions.length}
                  </span>
                </div>

                <div className="pixel-card-soft p-6 text-center space-y-2">
                  <div className="text-xs font-bold text-[#ea580c] uppercase">
                    {activePracticeQ.promptType === 'reading'
                      ? `Pilih cara baca (romaji) ${
                          activePracticeQ.level === 'HIRAGANA' ? 'Hiragana' : 'Katakana'
                        } ini:`
                      : `Pilih huruf ${
                          activePracticeQ.level === 'HIRAGANA' ? 'Hiragana' : 'Katakana'
                        } untuk bunyi:`}
                  </div>
                  <div
                    data-testid="practice-prompt"
                    className="font-jp text-6xl font-black text-[#2a180d]"
                  >
                    {activePracticeQ.promptDisplay}
                  </div>
                  {activePracticeQ.promptType === 'reading' && (
                    <button
                      type="button"
                      onClick={() => sfx.speakJapanese(activePracticeQ.kanji)}
                      className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-1 px-2.5 inline-flex items-center gap-1 cursor-pointer mt-2"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#ea580c]" />
                      <span>Dengarkan Bunyi</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activePracticeQ.options.map((opt) => {
                    const isSelected = chosenOpt === opt;
                    const isCorrectOpt = opt === activePracticeQ.correctAnswer;

                    let style = 'bg-white text-[#2a180d] hover:bg-[#fff7ed]';
                    if (chosenOpt !== null) {
                      if (isCorrectOpt) style = 'bg-[#dcfce7] border-[#16a34a] text-[#166534]';
                      else if (isSelected) style = 'bg-[#fee2e2] border-[#dc2626] text-[#991b1b]';
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        data-testid={`practice-opt-${opt}`}
                        disabled={chosenOpt !== null}
                        onClick={() => handleAnswerPractice(opt)}
                        className={`pixel-btn p-4 text-left font-bold text-base flex items-center justify-between gap-2 cursor-pointer ${style}`}
                      >
                        <span className="font-jp">{opt}</span>
                        {chosenOpt !== null && isCorrectOpt && (
                          <CheckCircle2 className="w-4 h-4 text-[#16a34a] shrink-0" />
                        )}
                        {chosenOpt !== null && isSelected && !isCorrectOpt && (
                          <XCircle className="w-4 h-4 text-[#dc2626] shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {chosenOpt !== null && (
                  <div className="space-y-3">
                    <div className="pixel-card-soft p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-sm text-[#2a180d]">
                        <div className="font-bold flex flex-wrap items-center gap-2">
                          <span className="font-jp text-lg">{activePracticeQ.kanji}</span>
                          <span>· {activePracticeQ.romaji}</span>
                          {activePracticeEntry?.composition && (
                            <span className="text-xs font-jp bg-white border border-[#fed7aa] px-2 py-0.5 rounded-[4px] text-[#9a3412]">
                              {activePracticeEntry.composition}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#7c5840] mt-0.5">
                          Contoh: <strong className="font-jp">{activePracticeQ.exampleWord}</strong> (
                          {activePracticeQ.exampleReading}) = {activePracticeQ.exampleMeaning}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => sfx.speakJapanese(activePracticeQ.kanji)}
                          className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-2 px-3 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#ea580c]" />
                          <span>Bunyi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowPracticeKakijun((v) => !v)}
                          className="pixel-btn bg-white text-[#9a3412] text-xs font-bold py-2 px-3 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          <span>{showPracticeKakijun ? 'Tutup Kakijun' : 'Lihat Kakijun'}</span>
                        </button>
                        <button
                          type="button"
                          data-testid="practice-mark-ready-btn"
                          onClick={() => handleToggleReady(activePracticeQ.kanjiId)}
                          className={`pixel-btn text-xs font-bold py-2 px-3 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                            preparedSet.has(activePracticeQ.kanjiId)
                              ? 'bg-[#dcfce7] text-[#166534]'
                              : 'bg-white text-[#3b2314]'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {preparedSet.has(activePracticeQ.kanjiId)
                              ? 'Sudah Siap'
                              : 'Tandai Siap'}
                          </span>
                        </button>
                        <button
                          type="button"
                          data-testid="practice-next-btn"
                          onClick={handleNextPractice}
                          className="pixel-btn bg-[#c2410c] text-white text-xs font-bold py-2 px-4 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <span>Soal Berikutnya</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {showPracticeKakijun && (
                      <KanaStrokeAnimator
                        character={activePracticeQ.kanji}
                        reading={activePracticeQ.romaji}
                        strokes={activePracticeEntry?.strokes}
                        autoPlay
                        compact
                      />
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
