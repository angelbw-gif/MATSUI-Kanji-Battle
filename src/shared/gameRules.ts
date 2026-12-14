import { KANA_DATA } from './kanaData.ts';
import { getKanjiByLevel } from './kanjiData.ts';
import type {
  ArenaLevel,
  CharacterArchetypeId,
  CharacterAttributes,
  DuelQuestion,
  JlptLevel,
  KanaLevel,
  KanaSoundFilter,
  KanaSoundGroup,
  KanjiEntry,
  PixelAvatarConfig,
  QuestionFocus,
  SkillUpgrades,
} from './types.ts';

export const JLPT_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];
export const KANA_LEVELS: KanaLevel[] = ['HIRAGANA', 'KATAKANA', 'KANA'];
export const KANA_SOUND_GROUPS: KanaSoundGroup[] = ['seion', 'dakuon', 'handakuon', 'youon'];

export const KANA_SOUND_LABELS: Record<
  KanaSoundFilter,
  { short: string; label: string; desc: string }
> = {
  all: { short: 'Semua', label: 'Semua Bunyi', desc: 'Campur 104 bunyi (Seion, Dakuon, Handakuon, Yōon)' },
  seion: { short: 'Seion', label: 'Seion (Dasar)', desc: '46 huruf dasar polos (清音)' },
  dakuon: { short: 'Dakuon', label: 'Dakuon (゛)', desc: '20 bunyi tenten: が–ぼ / ガ–ボ (濁音)' },
  handakuon: { short: 'Handakuon', label: 'Handakuon (゜)', desc: '5 bunyi maru: ぱ–ぽ / パ–ポ (半濁音)' },
  youon: { short: 'Yōon', label: 'Yōon (ゃゅょ)', desc: '33 bunyi gabungan: きゃ–りょ (拗音)' },
};

export function isJlptLevel(level: string | null | undefined): level is JlptLevel {
  return level === 'N5' || level === 'N4' || level === 'N3' || level === 'N2' || level === 'N1';
}

export function isKanaLevel(level: string | null | undefined): level is KanaLevel {
  return level === 'HIRAGANA' || level === 'KATAKANA' || level === 'KANA';
}

export function isValidArenaLevel(level: string | null | undefined): level is ArenaLevel {
  return isJlptLevel(level) || isKanaLevel(level);
}

export function isValidKanaSoundFilter(value: unknown): value is KanaSoundFilter {
  return (
    value === 'all' ||
    value === 'seion' ||
    value === 'dakuon' ||
    value === 'handakuon' ||
    value === 'youon'
  );
}

export function formatArenaLevelLabel(
  level: ArenaLevel | 'ALL' | string,
  kanaSoundFilter?: KanaSoundFilter
): string {
  const soundSuffix =
    isKanaLevel(level) && kanaSoundFilter && kanaSoundFilter !== 'all'
      ? ` (${KANA_SOUND_LABELS[kanaSoundFilter].short})`
      : '';
  if (level === 'HIRAGANA') return `入門 · Hiragana${soundSuffix}`;
  if (level === 'KATAKANA') return `入門 · Katakana${soundSuffix}`;
  if (level === 'KANA') return `入門 · Hiragana & Katakana${soundSuffix}`;
  if (level === 'ALL') return 'Campur JLPT';
  return `JLPT ${level}`;
}

export const DUEL_TIME_LIMIT_MS = 10000;
export const BASE_QUESTION_POINTS = 100;
export const MAX_SPEED_BONUS_POINTS = 100;
export const MAX_QUESTIONS_PER_SESSION = 25;

export function clampQuestionCount(raw: number, fallback = 5): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(MAX_QUESTIONS_PER_SESSION, Math.max(1, n));
}

export function formatResponseSeconds(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0.00 detik';
  return `${(ms / 1000).toFixed(2)} detik`;
}

export function getFuriganaVisibility(params: {
  showFurigana: boolean;
  promptType: 'reading' | 'meaning';
  isRevealed: boolean;
  isKana?: boolean;
}): {
  showPromptFurigana: boolean;
  showExampleFurigana: boolean;
  maskedForReadingQuestion: boolean;
} {
  if (params.isKana || !params.showFurigana) {
    return {
      showPromptFurigana: false,
      showExampleFurigana: false,
      maskedForReadingQuestion: false,
    };
  }
  if (params.promptType === 'reading' && !params.isRevealed) {
    return {
      showPromptFurigana: false,
      showExampleFurigana: false,
      maskedForReadingQuestion: true,
    };
  }
  return {
    showPromptFurigana: true,
    showExampleFurigana: true,
    maskedForReadingQuestion: false,
  };
}

const JAPANESE_WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const;

export function formatJapaneseDateParts(
  dateKey: string | null | undefined
): { dateLabel: string; weekdayLabel: string } | null {
  if (!dateKey || !/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const weekday = JAPANESE_WEEKDAYS[d.getUTCDay()];
  return {
    dateLabel: `${month}月${day}日`,
    weekdayLabel: `（${weekday}）`,
  };
}

export function formatJapaneseDate(dateKey: string | null | undefined): string | null {
  const parts = formatJapaneseDateParts(dateKey);
  if (!parts) return null;
  return `${parts.dateLabel}${parts.weekdayLabel}`;
}

export interface CharacterPresetDefinition {
  id: Exclude<CharacterArchetypeId, 'custom'>;
  label: string;
  tagline: string;
  baseAttributes: CharacterAttributes;
  defaultAvatar: PixelAvatarConfig;
}

export const CHARACTER_PRESETS: CharacterPresetDefinition[] = [
  {
    id: 'center_idol',
    label: 'Si Center Idol',
    tagline: 'Panggung milik sendiri, hafal kanji sambil tampil penuh percaya diri.',
    baseAttributes: { focus: 7, reflex: 9, memory: 8 },
    defaultAvatar: {
      archetypeId: 'center_idol',
      characterName: 'Kira Star',
      title: 'Si Center Idol',
      skinTone: '#FCD5B5',
      hairStyle: 'bob',
      hairColor: '#EA580C',
      outfitStyle: 'blazer',
      outfitColor: '#F97316',
      accessory: 'lightstick',
    },
  },
  {
    id: 'anak_kalcer',
    label: 'Si Anak Kalcer',
    tagline: 'Ngopi santai sambil nyicil kotoba N3 dengan gaya kasual.',
    baseAttributes: { focus: 8, reflex: 8, memory: 8 },
    defaultAvatar: {
      archetypeId: 'anak_kalcer',
      characterName: 'Raka Vibe',
      title: 'Si Anak Kalcer',
      skinTone: '#E0A980',
      hairStyle: 'spiky',
      hairColor: '#1E293B',
      outfitStyle: 'varsity',
      outfitColor: '#0D9488',
      accessory: 'beret',
    },
  },
  {
    id: 'introvert',
    label: 'Si Introvert',
    tagline: 'Mode hening dengan headphone, akurasi tanpa distraksi.',
    baseAttributes: { focus: 10, reflex: 7, memory: 9 },
    defaultAvatar: {
      archetypeId: 'introvert',
      characterName: 'Nadia Cozy',
      title: 'Si Introvert',
      skinTone: '#FDE2C8',
      hairStyle: 'hoodie',
      hairColor: '#4F46E5',
      outfitStyle: 'hoodie',
      outfitColor: '#475569',
      accessory: 'headphones',
    },
  },
  {
    id: 'ambis_study',
    label: 'Si Ambis Studygram',
    tagline: 'Catatan estetik rapi, target lulus JLPT lebih cepat.',
    baseAttributes: { focus: 9, reflex: 9, memory: 8 },
    defaultAvatar: {
      archetypeId: 'ambis_study',
      characterName: 'Salsa Ambis',
      title: 'Si Ambis Studygram',
      skinTone: '#F5C6A5',
      hairStyle: 'bun',
      hairColor: '#7C2D12',
      outfitStyle: 'blazer',
      outfitColor: '#F59E0B',
      accessory: 'glasses',
    },
  },
  {
    id: 'wibu_sepuh',
    label: 'Si Wibu Sepuh',
    tagline: 'Khatam ribuan kosakata, baca kanji cepat tanpa ragu.',
    baseAttributes: { focus: 8, reflex: 10, memory: 8 },
    defaultAvatar: {
      archetypeId: 'wibu_sepuh',
      characterName: 'Kenji Senpai',
      title: 'Si Wibu Sepuh',
      skinTone: '#FCD5B5',
      hairStyle: 'long',
      hairColor: '#0F172A',
      outfitStyle: 'cloak',
      outfitColor: '#E11D48',
      accessory: 'headband',
    },
  },
  {
    id: 'speedrunner',
    label: 'Si Speedrunner',
    tagline: 'Refleks kilat di bawah 1 detik, kejar skor tertinggi di arena.',
    baseAttributes: { focus: 7, reflex: 11, memory: 8 },
    defaultAvatar: {
      archetypeId: 'speedrunner',
      characterName: 'Rex Dash',
      title: 'Si Speedrunner',
      skinTone: '#B97A57',
      hairStyle: 'short_neat',
      hairColor: '#0F172A',
      outfitStyle: 'varsity',
      outfitColor: '#EA580C',
      accessory: 'cap',
    },
  },
  {
    id: 'night_owl',
    label: 'Si Anak Begadang',
    tagline: 'Makin larut makin tajam ingatan kotoba dan reading-nya.',
    baseAttributes: { focus: 9, reflex: 8, memory: 9 },
    defaultAvatar: {
      archetypeId: 'night_owl',
      characterName: 'Mika Dusk',
      title: 'Si Anak Begadang',
      skinTone: '#FFF0E5',
      hairStyle: 'wavy',
      hairColor: '#312E81',
      outfitStyle: 'hoodie',
      outfitColor: '#6D28D9',
      accessory: 'beanie',
    },
  },
  {
    id: 'strategist',
    label: 'Si Taktikus Arena',
    tagline: 'Bermain tenang, membaca pola soal dengan akurasi maksimal.',
    baseAttributes: { focus: 11, reflex: 7, memory: 8 },
    defaultAvatar: {
      archetypeId: 'strategist',
      characterName: 'Aiden Tact',
      title: 'Si Taktikus Arena',
      skinTone: '#E0A980',
      hairStyle: 'ponytail',
      hairColor: '#475569',
      outfitStyle: 'cloak',
      outfitColor: '#1E293B',
      accessory: 'scarf',
    },
  },
  {
    id: 'artisan_pixel',
    label: 'Si Kreator Pixel',
    tagline: 'Mengingat kanji lewat visual kreatif dan gaya unisex ekspresif.',
    baseAttributes: { focus: 8, reflex: 8, memory: 10 },
    defaultAvatar: {
      archetypeId: 'artisan_pixel',
      characterName: 'Yuna Craft',
      title: 'Si Kreator Pixel',
      skinTone: '#F5C6A5',
      hairStyle: 'curly',
      hairColor: '#D97706',
      outfitStyle: 'varsity',
      outfitColor: '#16A34A',
      accessory: 'beret',
    },
  },
  {
    id: 'cyber_wanderer',
    label: 'Si Pengelana Siber',
    tagline: 'Gaya futuristik universal, siap battle lintas level N5–N1.',
    baseAttributes: { focus: 9, reflex: 9, memory: 8 },
    defaultAvatar: {
      archetypeId: 'cyber_wanderer',
      characterName: 'Nova Lynx',
      title: 'Si Pengelana Siber',
      skinTone: '#8D5524',
      hairStyle: 'short_neat',
      hairColor: '#E2E8F0',
      outfitStyle: 'cloak',
      outfitColor: '#2563EB',
      accessory: 'visor',
    },
  },
];

export const SKIN_TONES = ['#FFF0E5', '#FDE2C8', '#F5C6A5', '#E0A980', '#B97A57', '#8D5524'];
export const HAIR_COLORS = [
  '#0F172A',
  '#7C2D12',
  '#EA580C',
  '#EC4899',
  '#4F46E5',
  '#0D9488',
  '#D97706',
  '#CBD5E1',
];
export const OUTFIT_COLORS = [
  '#EA580C',
  '#F59E0B',
  '#0D9488',
  '#2563EB',
  '#E11D48',
  '#475569',
  '#16A34A',
  '#6D28D9',
];

/**
 * Menghitung skor soal duel murni berdasarkan kebenaran & kecepatan menjawab.
 * TIDAK ADA double poin / 2x multiplier sama sekali agar duel adil & murni.
 */
export function calculateQuestionScore(params: {
  isCorrect: boolean;
  responseTimeMs: number;
  timeLimitMs?: number;
}): number {
  const { isCorrect, responseTimeMs, timeLimitMs = DUEL_TIME_LIMIT_MS } = params;
  if (!isCorrect) return 0;

  const clampedTime = Math.max(0, Math.min(responseTimeMs, timeLimitMs));
  const speedRatio = 1 - clampedTime / timeLimitMs;
  const speedBonus = Math.round(speedRatio * MAX_SPEED_BONUS_POINTS);
  return BASE_QUESTION_POINTS + speedBonus;
}

export function calculateAccuracyPct(correctCount: number, totalQuestions: number): number {
  if (totalQuestions <= 0) return 0;
  return Math.round((correctCount / totalQuestions) * 100);
}

export function calculateNewRating(params: {
  currentRating: number;
  opponentRating: number;
  won: boolean;
  isDraw?: boolean;
  accuracyPct: number;
}): number {
  const { currentRating, opponentRating, won, isDraw = false, accuracyPct } = params;
  const expectedScore = 1 / (1 + Math.pow(10, (opponentRating - currentRating) / 400));
  const actualScore = isDraw ? 0.5 : won ? 1 : 0;
  const kFactor = 32;
  const accuracyBonus = accuracyPct >= 80 ? 3 : 0;
  const delta = Math.round(kFactor * (actualScore - expectedScore)) + (won ? accuracyBonus : 0);
  return Math.max(500, currentRating + delta);
}

export function calculateLevelProgress(totalXp: number): {
  level: number;
  xpInCurrentLevel: number;
  xpNeededForNext: number;
  totalSkillPoints: number;
} {
  let level = 1;
  let remainingXp = Math.max(0, Math.floor(totalXp));
  let xpNeeded = 150;

  while (remainingXp >= xpNeeded && level < 99) {
    remainingXp -= xpNeeded;
    level += 1;
    xpNeeded = 150 + (level - 1) * 60;
  }

  return {
    level,
    xpInCurrentLevel: remainingXp,
    xpNeededForNext: xpNeeded,
    totalSkillPoints: Math.max(0, level - 1),
  };
}

export function getEffectiveAttributes(
  avatar: PixelAvatarConfig,
  upgrades: SkillUpgrades
): CharacterAttributes {
  const preset = CHARACTER_PRESETS.find((p) => p.id === avatar.archetypeId);
  const base: CharacterAttributes = preset
    ? preset.baseAttributes
    : { focus: 8, reflex: 8, memory: 8 };

  return {
    focus: base.focus + Math.max(0, upgrades.focus),
    reflex: base.reflex + Math.max(0, upgrades.reflex),
    memory: base.memory + Math.max(0, upgrades.memory),
  };
}

export function getAvailableSkillPoints(totalXp: number, upgrades: SkillUpgrades): number {
  const { totalSkillPoints } = calculateLevelProgress(totalXp);
  const spent = Math.max(0, upgrades.focus) + Math.max(0, upgrades.reflex) + Math.max(0, upgrades.memory);
  return Math.max(0, totalSkillPoints - spent);
}

export function toDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function diffDaysBetweenKeys(prevDateKey: string, nextDateKey: string): number {
  const prevMs = Date.parse(`${prevDateKey}T00:00:00Z`);
  const nextMs = Date.parse(`${nextDateKey}T00:00:00Z`);
  if (Number.isNaN(prevMs) || Number.isNaN(nextMs)) return 999;
  return Math.round((nextMs - prevMs) / 86400000);
}

export function evaluateDailyStreak(params: {
  currentStreak: number;
  longestStreak: number;
  longestStreakDate?: string | null;
  lastCompletedDate: string | null;
  streakDates: string[];
  todayDate: string;
}): {
  streak: number;
  longestStreak: number;
  longestStreakDate: string | null;
  lastCompletedDate: string;
  streakDates: string[];
  incrementedToday: boolean;
} {
  const {
    currentStreak,
    longestStreak,
    longestStreakDate = null,
    lastCompletedDate,
    streakDates,
    todayDate,
  } = params;

  if (lastCompletedDate === todayDate) {
    const nextStreak = Math.max(1, currentStreak);
    const nextLongest = Math.max(longestStreak, nextStreak, 1);
    const nextLongestDate =
      nextStreak >= longestStreak || !longestStreakDate ? todayDate : longestStreakDate;
    const nextDates = streakDates.includes(todayDate)
      ? streakDates
      : [...streakDates, todayDate].slice(-14);
    return {
      streak: nextStreak,
      longestStreak: nextLongest,
      longestStreakDate: nextLongestDate,
      lastCompletedDate: todayDate,
      streakDates: nextDates,
      incrementedToday: false,
    };
  }

  let nextStreak = 1;
  if (lastCompletedDate) {
    const gap = diffDaysBetweenKeys(lastCompletedDate, todayDate);
    if (gap === 1) {
      nextStreak = currentStreak + 1;
    } else if (gap < 0) {
      nextStreak = Math.max(1, currentStreak);
    }
  }

  const nextLongest = Math.max(longestStreak, nextStreak);
  const nextLongestDate =
    nextStreak >= longestStreak || !longestStreakDate ? todayDate : longestStreakDate;
  const nextDates = [...streakDates.filter((d) => d !== todayDate), todayDate].slice(-14);

  return {
    streak: nextStreak,
    longestStreak: nextLongest,
    longestStreakDate: nextLongestDate,
    lastCompletedDate: todayDate,
    streakDates: nextDates,
    incrementedToday: true,
  };
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function generateQuestions(params: {
  level: ArenaLevel | 'ALL';
  count: number;
  focus?: QuestionFocus;
  kanaSoundFilter?: KanaSoundFilter;
  seed?: number;
}): DuelQuestion[] {
  const { level, count, focus = 'mixed', seed = Date.now() } = params;
  const kanaSoundFilter: KanaSoundFilter = isValidKanaSoundFilter(params.kanaSoundFilter)
    ? params.kanaSoundFilter
    : 'all';
  const rng = seededRandom(seed);
  const pool = getKanjiByLevel(level, kanaSoundFilter);
  const isKanaPool = isKanaLevel(level);
  const fallbackPool = isKanaPool ? KANA_DATA : getKanjiByLevel('ALL');
  const shuffled = shuffleWithRng(pool, rng);
  const selected = shuffled.slice(0, Math.min(count, shuffled.length));

  return selected.map((entry: KanjiEntry, index: number) => {
    const promptType: 'reading' | 'meaning' =
      focus === 'mixed' ? (index % 2 === 0 ? 'reading' : 'meaning') : focus;
    const entryIsKana = entry.level === 'HIRAGANA' || entry.level === 'KATAKANA';

    if (entryIsKana) {
      const sameGroupPool = fallbackPool.filter(
        (item) =>
          item.id !== entry.id &&
          item.level === entry.level &&
          item.soundGroup === entry.soundGroup
      );
      const otherScriptPool = fallbackPool.filter(
        (item) =>
          item.id !== entry.id &&
          item.level === entry.level &&
          item.soundGroup !== entry.soundGroup
      );
      const distractorCandidates = [
        ...shuffleWithRng(sameGroupPool, rng),
        ...shuffleWithRng(otherScriptPool, rng),
      ];

      if (promptType === 'reading') {
        const correctAnswer = entry.romaji;
        const uniqueOptions = new Set<string>([correctAnswer]);
        for (const cand of distractorCandidates) {
          if (uniqueOptions.size >= 4) break;
          if (!uniqueOptions.has(cand.romaji)) {
            uniqueOptions.add(cand.romaji);
          }
        }
        const options = shuffleWithRng(Array.from(uniqueOptions), rng);
        return {
          index,
          kanjiId: entry.id,
          kanji: entry.kanji,
          promptDisplay: entry.kanji,
          level: entry.level,
          promptType,
          promptText:
            entry.level === 'HIRAGANA'
              ? 'Pilih cara baca (romaji) Hiragana ini:'
              : 'Pilih cara baca (romaji) Katakana ini:',
          options,
          correctAnswer,
          reading: entry.reading,
          romaji: entry.romaji,
          meaning: entry.meaning,
          exampleWord: entry.exampleWord,
          exampleReading: entry.exampleReading,
          exampleMeaning: entry.exampleMeaning,
        };
      }

      // Reverse recognition: Romaji -> Pick Kana character
      const correctAnswer = entry.kanji;
      const uniqueOptions = new Set<string>([correctAnswer]);
      for (const cand of distractorCandidates) {
        if (uniqueOptions.size >= 4) break;
        if (!uniqueOptions.has(cand.kanji)) {
          uniqueOptions.add(cand.kanji);
        }
      }
      const options = shuffleWithRng(Array.from(uniqueOptions), rng);
      return {
        index,
        kanjiId: entry.id,
        kanji: entry.kanji,
        promptDisplay: entry.romaji,
        level: entry.level,
        promptType,
        promptText:
          entry.level === 'HIRAGANA'
            ? 'Pilih huruf Hiragana yang tepat untuk bunyi ini:'
            : 'Pilih huruf Katakana yang tepat untuk bunyi ini:',
        options,
        correctAnswer,
        reading: entry.reading,
        romaji: entry.romaji,
        meaning: entry.meaning,
        exampleWord: entry.exampleWord,
        exampleReading: entry.exampleReading,
        exampleMeaning: entry.exampleMeaning,
      };
    }

    const correctAnswer = promptType === 'reading' ? entry.reading : entry.meaning;
    const sameLevelDistractors = pool.filter((item) => item.id !== entry.id);
    const otherDistractors = fallbackPool.filter(
      (item) => item.id !== entry.id && item.level !== entry.level
    );

    const distractorCandidates = [
      ...shuffleWithRng(sameLevelDistractors, rng),
      ...shuffleWithRng(otherDistractors, rng),
    ];

    const uniqueOptions = new Set<string>([correctAnswer]);
    for (const cand of distractorCandidates) {
      if (uniqueOptions.size >= 4) break;
      const val = promptType === 'reading' ? cand.reading : cand.meaning;
      if (!uniqueOptions.has(val)) {
        uniqueOptions.add(val);
      }
    }

    const options = shuffleWithRng(Array.from(uniqueOptions), rng);

    return {
      index,
      kanjiId: entry.id,
      kanji: entry.kanji,
      promptDisplay: entry.kanji,
      level: entry.level,
      promptType,
      promptText:
        promptType === 'reading'
          ? 'Pilih cara baca (hiragana) yang tepat:'
          : 'Pilih arti kata yang tepat:',
      options,
      correctAnswer,
      reading: entry.reading,
      romaji: entry.romaji,
      meaning: entry.meaning,
      exampleWord: entry.exampleWord,
      exampleReading: entry.exampleReading,
      exampleMeaning: entry.exampleMeaning,
    };
  });
}

export function generateRoomCode(existingCodes: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return `KJ${Date.now().toString().slice(-4)}`;
}

export function generateGuildCode(existingCodes: Set<string>): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 100; attempt++) {
    let suffix = '';
    for (let i = 0; i < 4; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const code = `GL${suffix}`;
    if (!existingCodes.has(code)) return code;
  }
  return `GL${Date.now().toString().slice(-4)}`;
}
