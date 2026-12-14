import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_QUESTION_POINTS,
  CHARACTER_PRESETS,
  DUEL_TIME_LIMIT_MS,
  MAX_SPEED_BONUS_POINTS,
  calculateAccuracyPct,
  calculateLevelProgress,
  calculateNewRating,
  calculateQuestionScore,
  clampQuestionCount,
  evaluateDailyStreak,
  formatArenaLevelLabel,
  formatJapaneseDate,
  formatJapaneseDateParts,
  formatResponseSeconds,
  generateGuildCode,
  generateQuestions,
  getAvailableSkillPoints,
  getFuriganaVisibility,
  isJlptLevel,
  isKanaLevel,
} from './gameRules.ts';
import { KANA_DATA } from './kanaData.ts';

test('calculateQuestionScore gives 0 for wrong answers and pure speed+accuracy points (no double points)', () => {
  assert.equal(calculateQuestionScore({ isCorrect: false, responseTimeMs: 500 }), 0);

  const instantScore = calculateQuestionScore({ isCorrect: true, responseTimeMs: 0 });
  assert.equal(instantScore, BASE_QUESTION_POINTS + MAX_SPEED_BONUS_POINTS);

  const fastScore = calculateQuestionScore({ isCorrect: true, responseTimeMs: 2000 });
  const slowScore = calculateQuestionScore({ isCorrect: true, responseTimeMs: 8000 });
  assert.ok(fastScore > slowScore, 'Faster answer must earn higher score');
  assert.ok(fastScore <= BASE_QUESTION_POINTS + MAX_SPEED_BONUS_POINTS);
  assert.equal(
    calculateQuestionScore({ isCorrect: true, responseTimeMs: DUEL_TIME_LIMIT_MS + 5000 }),
    BASE_QUESTION_POINTS
  );
});

test('calculateNewRating increases on win and decreases on loss', () => {
  const winRating = calculateNewRating({
    currentRating: 1000,
    opponentRating: 1000,
    won: true,
    accuracyPct: 90,
  });
  const lossRating = calculateNewRating({
    currentRating: 1000,
    opponentRating: 1000,
    won: false,
    accuracyPct: 40,
  });
  assert.ok(winRating > 1000);
  assert.ok(lossRating < 1000);
});

test('evaluateDailyStreak increments on consecutive day, preserves on same day, resets after gap, and tracks longestStreakDate', () => {
  const day1 = evaluateDailyStreak({
    currentStreak: 0,
    longestStreak: 0,
    longestStreakDate: null,
    lastCompletedDate: null,
    streakDates: [],
    todayDate: '2026-11-10',
  });
  assert.equal(day1.streak, 1);
  assert.equal(day1.longestStreakDate, '2026-11-10');
  assert.equal(day1.incrementedToday, true);

  const sameDay = evaluateDailyStreak({
    currentStreak: day1.streak,
    longestStreak: day1.longestStreak,
    longestStreakDate: day1.longestStreakDate,
    lastCompletedDate: day1.lastCompletedDate,
    streakDates: day1.streakDates,
    todayDate: '2026-11-10',
  });
  assert.equal(sameDay.streak, 1);
  assert.equal(sameDay.longestStreakDate, '2026-11-10');
  assert.equal(sameDay.incrementedToday, false);

  const day2 = evaluateDailyStreak({
    currentStreak: sameDay.streak,
    longestStreak: sameDay.longestStreak,
    longestStreakDate: sameDay.longestStreakDate,
    lastCompletedDate: sameDay.lastCompletedDate,
    streakDates: sameDay.streakDates,
    todayDate: '2026-11-11',
  });
  assert.equal(day2.streak, 2);
  assert.equal(day2.longestStreak, 2);
  assert.equal(day2.longestStreakDate, '2026-11-11');

  const afterGap = evaluateDailyStreak({
    currentStreak: day2.streak,
    longestStreak: day2.longestStreak,
    longestStreakDate: day2.longestStreakDate,
    lastCompletedDate: day2.lastCompletedDate,
    streakDates: day2.streakDates,
    todayDate: '2026-11-14',
  });
  assert.equal(afterGap.streak, 1);
  assert.equal(afterGap.longestStreak, 2);
  assert.equal(afterGap.longestStreakDate, '2026-11-11');
});

test('formatJapaneseDate and formatJapaneseDateParts format YYYY-MM-DD as M月D日（曜）', () => {
  assert.equal(formatJapaneseDate('2026-11-19'), '11月19日（木）');
  assert.equal(formatJapaneseDate('2026-01-04'), '1月4日（日）');
  assert.equal(formatJapaneseDate(null), null);
  assert.deepEqual(formatJapaneseDateParts('2026-11-19'), {
    dateLabel: '11月19日',
    weekdayLabel: '（木）',
  });
});

test('calculateLevelProgress & skill points track XP progression accurately', () => {
  const lvl1 = calculateLevelProgress(0);
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.totalSkillPoints, 0);

  const lvl2 = calculateLevelProgress(150);
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.totalSkillPoints, 1);

  const lvl3 = calculateLevelProgress(400);
  assert.equal(lvl3.level, 3);
  const available = getAvailableSkillPoints(400, { focus: 1, reflex: 0, memory: 0 });
  assert.equal(available, 1);
  assert.equal(calculateAccuracyPct(8, 10), 80);
});

test('generateQuestions produces up to 25 valid 4-option unique choices for every JLPT level', () => {
  const levels = ['N5', 'N4', 'N3', 'N2', 'N1', 'ALL'] as const;
  for (const level of levels) {
    const qs = generateQuestions({ level, count: 25, focus: 'mixed', seed: 42 });
    assert.equal(qs.length, 25);
    assert.equal(new Set(qs.map((q) => q.kanjiId)).size, 25);
    for (const q of qs) {
      assert.equal(q.options.length, 4);
      assert.equal(new Set(q.options).size, 4);
      assert.ok(q.options.includes(q.correctAnswer));
    }
  }
});

test('KANA_DATA contains 208 characters across Seion, Dakuon, Handakuon, and Youon with valid SVG kakijun strokes', () => {
  assert.equal(KANA_DATA.length, 208);
  assert.equal(KANA_DATA.filter((k) => k.level === 'HIRAGANA').length, 104);
  assert.equal(KANA_DATA.filter((k) => k.level === 'KATAKANA').length, 104);
  assert.equal(KANA_DATA.filter((k) => k.soundGroup === 'seion').length, 92);
  assert.equal(KANA_DATA.filter((k) => k.soundGroup === 'dakuon').length, 40);
  assert.equal(KANA_DATA.filter((k) => k.soundGroup === 'handakuon').length, 10);
  assert.equal(KANA_DATA.filter((k) => k.soundGroup === 'youon').length, 66);

  for (const entry of KANA_DATA) {
    assert.ok(entry.strokes.length >= 1, `${entry.kanji} must have at least 1 stroke`);
    for (const d of entry.strokes) {
      assert.match(d, /^M\s*-?\d+(?:\.\d+)?\s+-?\d+(?:\.\d+)?/, `${entry.kanji} stroke must start with M x y`);
    }
    if (entry.soundGroup !== 'seion') {
      assert.ok(entry.composition && entry.composition.includes('→'), `${entry.kanji} must include composition formula`);
    }
  }

  assert.equal(isJlptLevel('HIRAGANA'), false);
  assert.equal(isKanaLevel('HIRAGANA'), true);
  assert.equal(isKanaLevel('KANA'), true);
  assert.equal(isKanaLevel('N5'), false);
  assert.equal(formatArenaLevelLabel('HIRAGANA'), '入門 · Hiragana');
  assert.equal(formatArenaLevelLabel('HIRAGANA', 'dakuon'), '入門 · Hiragana (Dakuon)');
  assert.equal(formatArenaLevelLabel('KATAKANA', 'handakuon'), '入門 · Katakana (Handakuon)');
  assert.equal(formatArenaLevelLabel('KANA', 'youon'), '入門 · Hiragana & Katakana (Yōon)');
  assert.equal(formatArenaLevelLabel('N5'), 'JLPT N5');
});

test('generateQuestions creates valid 入門 Kana questions across all sound groups including Handakuon and Youon', () => {
  for (const level of ['HIRAGANA', 'KATAKANA', 'KANA'] as const) {
    for (const kanaSoundFilter of ['all', 'seion', 'dakuon', 'handakuon', 'youon'] as const) {
      const expectedCount = kanaSoundFilter === 'handakuon' && level !== 'KANA' ? 5 : 10;
      const qs = generateQuestions({ level, kanaSoundFilter, count: expectedCount, focus: 'mixed', seed: 99 });
      assert.equal(qs.length, expectedCount);
      for (const q of qs) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.ok(q.options.includes(q.correctAnswer));
        if (kanaSoundFilter !== 'all') {
          const sourceEntry = KANA_DATA.find((k) => k.id === q.kanjiId);
          assert.equal(sourceEntry?.soundGroup, kanaSoundFilter);
        }
        if (q.promptType === 'reading') {
          assert.equal(q.promptDisplay, q.kanji);
          assert.equal(q.correctAnswer, q.romaji);
        } else {
          assert.equal(q.promptDisplay, q.romaji);
          assert.equal(q.correctAnswer, q.kanji);
        }
        if (q.promptType === 'meaning') {
          const expectedScript = q.level;
          for (const opt of q.options) {
            const matched = KANA_DATA.find((k) => k.kanji === opt);
            assert.equal(matched?.level, expectedScript);
          }
        }
      }
    }
  }
});

test('clampQuestionCount, formatResponseSeconds, and RPG presets behave accurately', () => {
  assert.equal(clampQuestionCount(5), 5);
  assert.equal(clampQuestionCount(10), 10);
  assert.equal(clampQuestionCount(25), 25);
  assert.equal(clampQuestionCount(40), 25);
  assert.equal(clampQuestionCount(0, 5), 5);

  assert.equal(formatResponseSeconds(0), '0.00 detik');
  assert.equal(formatResponseSeconds(1850), '1.85 detik');
  assert.equal(formatResponseSeconds(2400), '2.40 detik');

  assert.ok(CHARACTER_PRESETS.length >= 10);

  const existing = new Set(['GLAAAA']);
  const guildCode = generateGuildCode(existing);
  assert.match(guildCode, /^GL[A-Z0-9]{4}$/);
  assert.ok(!existing.has(guildCode));
});

test('getFuriganaVisibility shows furigana on meaning questions, masks reading questions until revealed, and hides all for Kana or when disabled', () => {
  assert.deepEqual(
    getFuriganaVisibility({ showFurigana: false, promptType: 'meaning', isRevealed: false }),
    { showPromptFurigana: false, showExampleFurigana: false, maskedForReadingQuestion: false }
  );
  assert.deepEqual(
    getFuriganaVisibility({ showFurigana: true, promptType: 'meaning', isRevealed: false }),
    { showPromptFurigana: true, showExampleFurigana: true, maskedForReadingQuestion: false }
  );
  assert.deepEqual(
    getFuriganaVisibility({ showFurigana: true, promptType: 'reading', isRevealed: false }),
    { showPromptFurigana: false, showExampleFurigana: false, maskedForReadingQuestion: true }
  );
  assert.deepEqual(
    getFuriganaVisibility({ showFurigana: true, promptType: 'reading', isRevealed: true }),
    { showPromptFurigana: true, showExampleFurigana: true, maskedForReadingQuestion: false }
  );
  assert.deepEqual(
    getFuriganaVisibility({ showFurigana: true, promptType: 'meaning', isRevealed: false, isKana: true }),
    { showPromptFurigana: false, showExampleFurigana: false, maskedForReadingQuestion: false }
  );
});
