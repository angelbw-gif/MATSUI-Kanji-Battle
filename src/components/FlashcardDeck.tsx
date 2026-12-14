import { useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Grid,
  PenTool,
  RotateCw,
} from 'lucide-react';
import {
  JLPT_LEVELS,
  KANA_SOUND_GROUPS,
  KANA_SOUND_LABELS,
  formatArenaLevelLabel,
  isKanaLevel,
} from '../shared/gameRules.ts';
import { KANA_DATA, getKanaSoundGroup } from '../shared/kanaData.ts';
import type {
  KanaScript,
  KanaSoundFilter,
  KanaSoundGroup,
  KotobaStat,
  StudyEntryLevel,
} from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { sfx } from '../utils/sound.ts';
import { KanaStrokeAnimator } from './KanaStrokeAnimator.tsx';

interface FlashcardDeckProps {
  kotoba: KotobaStat[];
  onKotobaUpdated: (updated: KotobaStat) => void;
  readOnly?: boolean;
  ownerLabel?: string;
}

const FILTER_OPTIONS: Array<{ id: StudyEntryLevel | 'ALL'; label: string }> = [
  { id: 'ALL', label: 'Semua Level' },
  ...JLPT_LEVELS.map((lvl) => ({ id: lvl, label: lvl })),
  { id: 'HIRAGANA', label: '入門 Hiragana' },
  { id: 'KATAKANA', label: '入門 Katakana' },
];

const CHART_SOUND_TABS: Array<{ id: KanaSoundGroup; label: string }> = [
  { id: 'seion', label: 'Seion (46)' },
  { id: 'dakuon', label: 'Dakuon (20)' },
  { id: 'handakuon', label: 'Handakuon (5)' },
  { id: 'youon', label: 'Yōon (33)' },
];

const HISTORY_SOUND_FILTERS: KanaSoundFilter[] = ['all', ...KANA_SOUND_GROUPS];

export function FlashcardDeck({
  kotoba,
  onKotobaUpdated,
  readOnly = false,
  ownerLabel,
}: FlashcardDeckProps) {
  const [deckMode, setDeckMode] = useState<'history' | 'kana_chart'>('history');
  const chartDetailRef = useRef<HTMLElement | null>(null);
  const [levelFilter, setLevelFilter] = useState<StudyEntryLevel | 'ALL'>('ALL');
  const [historySoundFilter, setHistorySoundFilter] = useState<KanaSoundFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'review' | 'mastered'>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [chartScript, setChartScript] = useState<KanaScript>('HIRAGANA');
  const [chartSoundGroup, setChartSoundGroup] = useState<KanaSoundGroup>('seion');
  const chartEntries = KANA_DATA.filter(
    (item) => item.level === chartScript && item.soundGroup === chartSoundGroup
  );
  const [selectedChartId, setSelectedChartId] = useState<string>(KANA_DATA[0]?.id ?? 'hira-a');
  const activeChartEntry =
    chartEntries.find((item) => item.id === selectedChartId) ?? chartEntries[0];

  const filtered = kotoba.filter((k) => {
    if (levelFilter !== 'ALL' && k.level !== levelFilter) return false;
    if (isKanaLevel(levelFilter) && historySoundFilter !== 'all') {
      const sg = k.soundGroup ?? getKanaSoundGroup(k.kanjiId);
      if (sg !== historySoundFilter) return false;
    }
    if (statusFilter === 'review' && k.mastered) return false;
    if (statusFilter === 'mastered' && !k.mastered) return false;
    return true;
  });

  const safeIdx = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;
  const currentCard = filtered[safeIdx];

  function handleFlip() {
    sfx.playFlip();
    setFlipped((f) => !f);
  }

  function handleStep(dir: -1 | 1) {
    if (filtered.length === 0) return;
    setFlipped(false);
    setActiveIndex((safeIdx + dir + filtered.length) % filtered.length);
  }

  async function toggleMastered(card: KotobaStat) {
    if (readOnly) return;
    const res = await api.setKotobaMastered(card.kanjiId, !card.mastered);
    onKotobaUpdated(res.kotoba);
  }

  return (
    <div className="space-y-6">
      <section className="pixel-card p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#2a180d]">
              Riwayat Kotoba & Flashcard {ownerLabel ? `— ${ownerLabel}` : ''}
            </h2>
            <p className="text-xs text-[#7c5840] mt-0.5">
              Kosakata & huruf Kana yang pernah muncul di battle & kuis otomatis dikumpulkan untuk
              review dan latihan kakijun.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="font-mono-tabular text-xs font-bold text-[#3b2314]">
              Total: {kotoba.length} Materi · Hafal: {kotoba.filter((k) => k.mastered).length}
            </div>
          </div>
        </div>

        {/* Mode Switcher: History Flashcard vs Tabel & Kakijun 入門 */}
        {!readOnly && (
          <div className="flex flex-wrap gap-2 border-t-2 border-dashed border-[#fed7aa] pt-3">
            <button
              type="button"
              data-testid="flashcard-mode-history"
              onClick={() => setDeckMode('history')}
              className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 flex items-center gap-1.5 cursor-pointer ${
                deckMode === 'history'
                  ? 'bg-[#ea580c] border-[#3b2314] text-white'
                  : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Flashcard Riwayat ({kotoba.length})</span>
            </button>
            <button
              type="button"
              data-testid="flashcard-mode-kana-chart"
              onClick={() => setDeckMode('kana_chart')}
              className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 flex items-center gap-1.5 cursor-pointer ${
                deckMode === 'kana_chart'
                  ? 'bg-[#c2410c] border-[#3b2314] text-white'
                  : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Tabel &amp; Kakijun 入門 (208 Kana)</span>
            </button>
          </div>
        )}

        {/* Filters for History mode */}
        {deckMode === 'history' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {FILTER_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setLevelFilter(opt.id);
                      if (!isKanaLevel(opt.id)) setHistorySoundFilter('all');
                      setActiveIndex(0);
                      setFlipped(false);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                      levelFilter === opt.id
                        ? isKanaLevel(opt.id)
                          ? 'bg-[#c2410c] border-[#3b2314] text-white'
                          : 'bg-[#ea580c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'review', label: 'Perlu Diulang' },
                    { id: 'mastered', label: 'Sudah Hafal' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st.id);
                      setActiveIndex(0);
                      setFlipped(false);
                    }}
                    className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                      statusFilter === st.id
                        ? 'bg-[#c2410c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {isKanaLevel(levelFilter) && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-bold text-[#7c5840] mr-1">Bunyi Kana:</span>
                {HISTORY_SOUND_FILTERS.map((sf) => (
                  <button
                    key={sf}
                    type="button"
                    onClick={() => {
                      setHistorySoundFilter(sf);
                      setActiveIndex(0);
                      setFlipped(false);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-bold rounded-[6px] border-2 cursor-pointer ${
                      historySoundFilter === sf
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {KANA_SOUND_LABELS[sf].label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {deckMode === 'kana_chart' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-6 pixel-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-extrabold text-[#2a180d] flex items-center gap-2">
                <Grid className="w-4 h-4 text-[#ea580c]" />
                <span>Daftar Huruf 入門</span>
              </h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  data-testid="kana-chart-hiragana"
                  onClick={() => {
                    setChartScript('HIRAGANA');
                    const first = KANA_DATA.find(
                      (k) => k.level === 'HIRAGANA' && k.soundGroup === chartSoundGroup
                    );
                    if (first) setSelectedChartId(first.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                    chartScript === 'HIRAGANA'
                      ? 'bg-[#ea580c] border-[#3b2314] text-white'
                      : 'bg-white border-[#fed7aa] text-[#3b2314]'
                  }`}
                >
                  ひらがな Hiragana (104)
                </button>
                <button
                  type="button"
                  data-testid="kana-chart-katakana"
                  onClick={() => {
                    setChartScript('KATAKANA');
                    const first = KANA_DATA.find(
                      (k) => k.level === 'KATAKANA' && k.soundGroup === chartSoundGroup
                    );
                    if (first) setSelectedChartId(first.id);
                  }}
                  className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                    chartScript === 'KATAKANA'
                      ? 'bg-[#c2410c] border-[#3b2314] text-white'
                      : 'bg-white border-[#fed7aa] text-[#3b2314]'
                  }`}
                >
                  カタカナ Katakana (104)
                </button>
              </div>
            </div>

            {/* Sound Group Tabs: Seion, Dakuon, Handakuon, Youon */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {CHART_SOUND_TABS.map((tab) => {
                const active = chartSoundGroup === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-testid={`kana-chart-group-${tab.id}`}
                    onClick={() => {
                      setChartSoundGroup(tab.id);
                      const first = KANA_DATA.find(
                        (k) => k.level === chartScript && k.soundGroup === tab.id
                      );
                      if (first) setSelectedChartId(first.id);
                    }}
                    className={`px-2 py-1.5 text-[11px] font-bold rounded-[6px] border-2 cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#c2410c] border-[#3b2314] text-white'
                        : 'bg-[#fff7ed] border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div
              className={`grid ${
                chartSoundGroup === 'youon' ? 'grid-cols-3' : 'grid-cols-5'
              } gap-2 max-h-[420px] overflow-y-auto pr-1`}
            >
              {chartEntries.map((item) => {
                const selected = item.id === activeChartEntry?.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`kana-chart-cell-${item.id}`}
                    onClick={() => {
                      setSelectedChartId(item.id);
                      requestAnimationFrame(() => {
                        chartDetailRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      });
                    }}
                    className={`p-2 rounded-[6px] border-2 text-center cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : 'bg-[#fffaf5] border-[#fed7aa] text-[#2a180d] hover:border-[#3b2314]'
                    }`}
                  >
                    <div
                      className={`font-jp font-black leading-none ${
                        item.kanji.length > 1 ? 'text-xl sm:text-2xl' : 'text-2xl'
                      }`}
                    >
                      {item.kanji}
                    </div>
                    <div
                      className={`font-mono-tabular text-[11px] font-bold mt-1 ${
                        selected ? 'text-[#fff7ed]' : 'text-[#7c5840]'
                      }`}
                    >
                      {item.romaji}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section
            ref={chartDetailRef}
            data-testid="kana-chart-detail"
            className="lg:col-span-6 pixel-card p-5 space-y-4 scroll-mt-28"
          >
            {activeChartEntry && (
              <>
                <div className="flex items-center justify-between gap-3 border-b-2 border-dashed border-[#fed7aa] pb-3">
                  <div>
                    <div className="text-xs font-bold text-[#9a3412]">
                      {formatArenaLevelLabel(activeChartEntry.level, activeChartEntry.soundGroup)}
                    </div>
                    <div className="flex items-baseline gap-2.5 mt-1">
                      <span className="font-jp text-4xl font-black text-[#2a180d]">
                        {activeChartEntry.kanji}
                      </span>
                      <span className="font-mono-tabular text-lg font-extrabold text-[#ea580c]">
                        {activeChartEntry.romaji}
                      </span>
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#3b2314]">
                    <div className="font-bold">{activeChartEntry.meaning}</div>
                    <div className="text-[#7c5840] mt-0.5">
                      Contoh: <strong className="font-jp">{activeChartEntry.exampleWord}</strong> (
                      {activeChartEntry.exampleReading}) = {activeChartEntry.exampleMeaning}
                    </div>
                  </div>
                </div>

                <KanaStrokeAnimator
                  character={activeChartEntry.kanji}
                  reading={activeChartEntry.romaji}
                  strokes={activeChartEntry.strokes}
                  size={196}
                  autoPlay
                />
              </>
            )}
          </section>
        </div>
      ) : filtered.length === 0 ? (
        <div className="pixel-card p-8 text-center">
          <BookOpen className="w-8 h-8 mx-auto text-[#ea580c] mb-2" />
          <p className="text-sm font-bold text-[#2a180d]">
            Belum ada materi pada filter ini.
          </p>
          <p className="text-xs text-[#7c5840] mt-1">
            Mainkan mode Battle atau Kuis (JLPT atau 入門 Hiragana/Katakana) agar otomatis
            terekam sebagai flashcard.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive Flashcard + Kakijun for Kana */}
          <section className="lg:col-span-5 pixel-card p-6 space-y-4">
            <div className="flex items-center justify-between text-xs font-mono-tabular font-bold text-[#7c5840]">
              <span>
                Kartu {safeIdx + 1} / {filtered.length}
              </span>
              <span>{formatArenaLevelLabel(currentCard.level)}</span>
            </div>

            <button
              type="button"
              data-testid="flashcard-flip-btn"
              onClick={handleFlip}
              className={`w-full min-h-[220px] rounded-[6px] border-2 border-[#3b2314] p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors ${
                flipped ? 'bg-[#ffedd5]' : 'bg-[#fff7ed]'
              }`}
            >
              {!flipped ? (
                <>
                  <span className="text-xs font-bold text-[#ea580c] uppercase mb-2">
                    Klik kartu untuk membalik
                  </span>
                  <div className="font-jp text-6xl font-black text-[#2a180d]">
                    {currentCard.kanji}
                  </div>
                  <div className="text-xs text-[#7c5840] mt-4 font-mono-tabular">
                    Muncul {currentCard.seenCount}x · Benar {currentCard.correctCount}x
                  </div>
                </>
              ) : (
                <>
                  <div className="font-jp text-3xl font-black text-[#c2410c]">
                    {currentCard.reading}
                  </div>
                  {currentCard.romaji !== currentCard.reading && (
                    <div className="text-xs font-mono-tabular text-[#7c5840] mt-0.5">
                      ({currentCard.romaji})
                    </div>
                  )}
                  <div className="font-display text-lg font-extrabold text-[#2a180d] mt-3">
                    {currentCard.meaning}
                  </div>
                  <div className="mt-4 pt-3 border-t border-[#fed7aa] text-xs text-[#3b2314]">
                    Contoh: <strong className="font-jp">{currentCard.exampleWord}</strong> (
                    {currentCard.exampleReading}) = {currentCard.exampleMeaning}
                  </div>
                </>
              )}
            </button>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => handleStep(-1)}
                aria-label="Kartu sebelumnya"
                className="pixel-btn bg-white text-[#3b2314] p-2.5 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={handleFlip}
                className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-2.5 px-4 flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Balik Kartu</span>
              </button>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => toggleMastered(currentCard)}
                  className={`pixel-btn text-xs font-bold py-2.5 px-4 flex items-center gap-1.5 cursor-pointer ${
                    currentCard.mastered
                      ? 'bg-[#dcfce7] text-[#166534]'
                      : 'bg-[#c2410c] text-white'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{currentCard.mastered ? 'Sudah Hafal' : 'Tandai Hafal'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleStep(1)}
                aria-label="Kartu berikutnya"
                className="pixel-btn bg-white text-[#3b2314] p-2.5 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {isKanaLevel(currentCard.level) && (
              <KanaStrokeAnimator
                character={currentCard.kanji}
                reading={currentCard.romaji}
                size={148}
                autoPlay
                compact
              />
            )}
          </section>

          {/* Kotoba List */}
          <section className="lg:col-span-7 pixel-card p-5">
            <h3 className="font-display text-base font-extrabold text-[#2a180d] mb-3">
              Daftar Kotoba & Kana Pernah Muncul ({filtered.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[420px] overflow-y-auto pr-1">
              {filtered.map((item, idx) => (
                <button
                  key={item.kanjiId}
                  type="button"
                  onClick={() => {
                    setActiveIndex(idx);
                    setFlipped(false);
                  }}
                  className={`p-3 rounded-[6px] border-2 text-left flex items-center justify-between gap-2 cursor-pointer ${
                    idx === safeIdx
                      ? 'bg-[#ffedd5] border-[#ea580c]'
                      : 'bg-[#fffaf5] border-[#fed7aa] hover:border-[#3b2314]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-jp text-xl font-black text-[#2a180d]">
                        {item.kanji}
                      </span>
                      <span className="font-jp text-xs font-semibold text-[#7c5840] truncate">
                        {item.reading}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#3b2314] truncate">
                      {item.meaning}
                    </div>
                  </div>
                  <div className="text-right font-mono-tabular text-[11px] shrink-0">
                    <div className="font-bold text-[#ea580c]">
                      {item.level === 'HIRAGANA'
                        ? '入門 ひ'
                        : item.level === 'KATAKANA'
                          ? '入門 カ'
                          : item.level}
                    </div>
                    <div className={item.mastered ? 'text-[#16a34a] font-bold' : 'text-[#7c5840]'}>
                      {item.mastered ? 'Hafal' : `${item.correctCount}/${item.seenCount}`}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
