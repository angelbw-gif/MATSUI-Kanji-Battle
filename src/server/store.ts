import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  CHARACTER_PRESETS,
  calculateAccuracyPct,
  calculateLevelProgress,
  calculateNewRating,
  evaluateDailyStreak,
  generateGuildCode,
  getAvailableSkillPoints,
  isJlptLevel,
  isKanaLevel,
  toDateKey,
} from '../shared/gameRules.ts';
import { KANJI_DATA, findStudyEntryById } from '../shared/kanjiData.ts';
import type {
  ArenaLevel,
  GameMasterRequest,
  GameMasterSummary,
  Guild,
  GuildDetail,
  GuildMemberSummary,
  JlptLevel,
  KanaSoundFilter,
  KotobaStat,
  LeaderboardEntry,
  MatchPlayerSummary,
  MatchQuestionLog,
  MatchRecord,
  PixelAvatarConfig,
  SkillUpgrades,
  TeacherStudentOverview,
  UserProfile,
  UserRole,
} from '../shared/types.ts';

interface PersistedDatabase {
  users: Record<string, UserProfile>;
  emailIndex: Record<string, string>;
  sessions: Record<string, { userId: string; createdAt: string }>;
  matches: MatchRecord[];
  kotobaHistory: Record<string, Record<string, KotobaStat>>;
  gameMasterRequests: GameMasterRequest[];
  guilds: Record<string, Guild>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'kanji-arena.json');

export const GRAND_MASTER_EMAIL = (
  process.env.GRAND_MASTER_EMAIL || 'angelsalsadilla@gmail.com'
)
  .trim()
  .toLowerCase();

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createSeedDatabase(): PersistedDatabase {
  const today = toDateKey(new Date());
  const yesterday = toDateKey(new Date(Date.now() - 86400000));
  const twoDaysAgo = toDateKey(new Date(Date.now() - 2 * 86400000));

  const users: Record<string, UserProfile> = {};
  const emailIndex: Record<string, string> = {};
  const kotobaHistory: Record<string, Record<string, KotobaStat>> = {};

  const seedSpecs: Array<{
    id: string;
    email: string;
    name: string;
    role: UserRole;
    jlptLevel: JlptLevel;
    presetIdx: number;
    xp: number;
    rating: number;
    totalPoints: number;
    totalCorrect: number;
    totalAnswered: number;
    avgResponseMs: number;
    duelsPlayed: number;
    duelsWon: number;
    quizzesPlayed: number;
    streak: number;
    longestStreak: number;
    lastDate: string;
  }> = [
    {
      id: 'teacher-angel',
      email: 'angelsalsadilla@gmail.com',
      name: 'Matsui',
      role: 'teacher',
      jlptLevel: 'N5',
      presetIdx: 3,
      xp: 1280,
      rating: 1340,
      totalPoints: 6420,
      totalCorrect: 48,
      totalAnswered: 50,
      avgResponseMs: 1850,
      duelsPlayed: 8,
      duelsWon: 7,
      quizzesPlayed: 4,
      streak: 7,
      longestStreak: 12,
      lastDate: today,
    },
    {
      id: 'student-akira',
      email: 'akira.tanaka@sekolah.id',
      name: 'Akira Pratama',
      role: 'student',
      jlptLevel: 'N5',
      presetIdx: 0,
      xp: 920,
      rating: 1265,
      totalPoints: 5340,
      totalCorrect: 41,
      totalAnswered: 45,
      avgResponseMs: 2140,
      duelsPlayed: 9,
      duelsWon: 6,
      quizzesPlayed: 5,
      streak: 5,
      longestStreak: 8,
      lastDate: yesterday,
    },
    {
      id: 'student-nadia',
      email: 'nadia.cozy@sekolah.id',
      name: 'Nadia Putri',
      role: 'student',
      jlptLevel: 'N4',
      presetIdx: 2,
      xp: 810,
      rating: 1210,
      totalPoints: 4820,
      totalCorrect: 38,
      totalAnswered: 44,
      avgResponseMs: 2380,
      duelsPlayed: 7,
      duelsWon: 5,
      quizzesPlayed: 6,
      streak: 4,
      longestStreak: 6,
      lastDate: today,
    },
    {
      id: 'student-raka',
      email: 'raka.kalcer@sekolah.id',
      name: 'Raka Wijaya',
      role: 'student',
      jlptLevel: 'N4',
      presetIdx: 1,
      xp: 640,
      rating: 1145,
      totalPoints: 3690,
      totalCorrect: 30,
      totalAnswered: 40,
      avgResponseMs: 2790,
      duelsPlayed: 6,
      duelsWon: 3,
      quizzesPlayed: 4,
      streak: 3,
      longestStreak: 5,
      lastDate: yesterday,
    },
    {
      id: 'student-kenji',
      email: 'kenji.senpai@sekolah.id',
      name: 'Kenji Mahendra',
      role: 'student',
      jlptLevel: 'N3',
      presetIdx: 4,
      xp: 1080,
      rating: 1295,
      totalPoints: 5890,
      totalCorrect: 44,
      totalAnswered: 48,
      avgResponseMs: 1960,
      duelsPlayed: 10,
      duelsWon: 7,
      quizzesPlayed: 3,
      streak: 6,
      longestStreak: 9,
      lastDate: today,
    },
  ];

  for (const spec of seedSpecs) {
    const preset = CHARACTER_PRESETS[spec.presetIdx];
    const lvl = calculateLevelProgress(spec.xp).level;
    const profile: UserProfile = {
      id: spec.id,
      email: spec.email,
      name: spec.name,
      role: spec.role,
      isGrandMaster: spec.email.toLowerCase() === GRAND_MASTER_EMAIL,
      jlptLevel: spec.jlptLevel,
      onboardingCompleted: true,
      avatarConfig: {
        ...preset.defaultAvatar,
        characterName: spec.name.split(' ')[0],
      },
      xp: spec.xp,
      level: lvl,
      rating: spec.rating,
      totalPoints: spec.totalPoints,
      totalCorrect: spec.totalCorrect,
      totalAnswered: spec.totalAnswered,
      avgResponseMs: spec.avgResponseMs,
      duelsPlayed: spec.duelsPlayed,
      duelsWon: spec.duelsWon,
      quizzesPlayed: spec.quizzesPlayed,
      streak: spec.streak,
      longestStreak: spec.longestStreak,
      longestStreakDate: spec.lastDate,
      lastCompletedDate: spec.lastDate,
      streakDates: [twoDaysAgo, yesterday, spec.lastDate].filter(
        (v, i, arr) => arr.indexOf(v) === i
      ),
      skillUpgrades: { focus: Math.max(0, lvl - 2), reflex: 1, memory: 0 },
      createdAt: new Date(Date.now() - 5 * 86400000).toISOString(),
    };
    users[spec.id] = profile;
    emailIndex[spec.email.toLowerCase()] = spec.id;
    kotobaHistory[spec.id] = {};

    // Seed 6 encountered kotoba per user for immediate Flashcard & Teacher inspection
    const sampleOffset = spec.presetIdx * 3;
    for (let k = 0; k < 6; k++) {
      const entry = KANJI_DATA[(sampleOffset + k) % KANJI_DATA.length];
      kotobaHistory[spec.id][entry.id] = {
        kanjiId: entry.id,
        kanji: entry.kanji,
        reading: entry.reading,
        romaji: entry.romaji,
        meaning: entry.meaning,
        level: entry.level,
        exampleWord: entry.exampleWord,
        exampleReading: entry.exampleReading,
        exampleMeaning: entry.exampleMeaning,
        seenCount: 2 + (k % 3),
        correctCount: k % 3 === 0 ? 1 : 2,
        wrongCount: k % 3 === 0 ? 1 : 0,
        lastResponseMs: 1900 + k * 210,
        lastSeenAt: new Date(Date.now() - k * 3600000).toISOString(),
        mastered: k >= 4,
      };
    }
  }

  const akira = users['student-akira'];
  const kenji = users['student-kenji'];
  const nadia = users['student-nadia'];
  const raka = users['student-raka'];

  const sampleMatches: MatchRecord[] = [
    {
      id: 'match-seed-1',
      mode: 'duel',
      roomCode: 'N5DUEL',
      isPrivate: false,
      jlptLevel: 'N5',
      createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
      players: [
        {
          userId: kenji.id,
          name: kenji.name,
          avatarConfig: kenji.avatarConfig,
          score: 885,
          correctCount: 5,
          totalQuestions: 5,
          accuracyPct: 100,
          avgResponseMs: 1840,
          isWinner: true,
          ratingDelta: 18,
          xpEarned: 120,
        },
        {
          userId: akira.id,
          name: akira.name,
          avatarConfig: akira.avatarConfig,
          score: 740,
          correctCount: 4,
          totalQuestions: 5,
          accuracyPct: 80,
          avgResponseMs: 2210,
          isWinner: false,
          ratingDelta: -12,
          xpEarned: 75,
        },
      ],
      questionLogsByUser: {
        [kenji.id]: [
          {
            kanjiId: 'n5-1',
            kanji: '日',
            reading: 'にち / ひ',
            meaning: 'Hari / Matahari',
            level: 'N5',
            isCorrect: true,
            responseTimeMs: 1620,
            pointsEarned: 184,
          },
          {
            kanjiId: 'n5-2',
            kanji: '水',
            reading: 'みず',
            meaning: 'Air',
            level: 'N5',
            isCorrect: true,
            responseTimeMs: 1890,
            pointsEarned: 181,
          },
        ],
        [akira.id]: [
          {
            kanjiId: 'n5-1',
            kanji: '日',
            reading: 'にち / ひ',
            meaning: 'Hari / Matahari',
            level: 'N5',
            isCorrect: true,
            responseTimeMs: 2100,
            pointsEarned: 179,
          },
          {
            kanjiId: 'n5-2',
            kanji: '水',
            reading: 'みず',
            meaning: 'Air',
            level: 'N5',
            isCorrect: false,
            responseTimeMs: 3400,
            pointsEarned: 0,
          },
        ],
      },
    },
    {
      id: 'match-seed-2',
      mode: 'duel',
      roomCode: 'PRIV88',
      isPrivate: true,
      jlptLevel: 'N4',
      createdAt: new Date(Date.now() - 18 * 3600000).toISOString(),
      players: [
        {
          userId: nadia.id,
          name: nadia.name,
          avatarConfig: nadia.avatarConfig,
          score: 810,
          correctCount: 5,
          totalQuestions: 5,
          accuracyPct: 100,
          avgResponseMs: 2350,
          isWinner: true,
          ratingDelta: 19,
          xpEarned: 120,
        },
        {
          userId: raka.id,
          name: raka.name,
          avatarConfig: raka.avatarConfig,
          score: 615,
          correctCount: 4,
          totalQuestions: 5,
          accuracyPct: 80,
          avgResponseMs: 2920,
          isWinner: false,
          ratingDelta: -14,
          xpEarned: 70,
        },
      ],
      questionLogsByUser: {
        [nadia.id]: [
          {
            kanjiId: 'n4-1',
            kanji: '約束',
            reading: 'やくそく',
            meaning: 'Janji',
            level: 'N4',
            isCorrect: true,
            responseTimeMs: 2150,
            pointsEarned: 178,
          },
        ],
        [raka.id]: [
          {
            kanjiId: 'n4-1',
            kanji: '約束',
            reading: 'やくそく',
            meaning: 'Janji',
            level: 'N4',
            isCorrect: true,
            responseTimeMs: 2800,
            pointsEarned: 172,
          },
        ],
      },
    },
  ];

  const starterGuildId = 'guild-seed-sakura';
  const starterGuild: Guild = {
    id: starterGuildId,
    name: 'Guild Sakura N5',
    description: 'Kelas pemula N5 bersama Matsui untuk latihan battle & kotoba harian.',
    code: 'GLSAKU',
    ownerUserId: 'teacher-angel',
    ownerName: 'Matsui',
    memberIds: [akira.id, kenji.id],
    invitedEmails: [],
    createdAt: new Date(Date.now() - 3 * 86400000).toISOString(),
  };

  return {
    users,
    emailIndex,
    sessions: {},
    matches: sampleMatches,
    kotobaHistory,
    gameMasterRequests: [],
    guilds: {
      [starterGuildId]: starterGuild,
    },
  };
}

class ArenaStore {
  private db: PersistedDatabase;

  constructor() {
    this.db = this.load();
  }

  private load(): PersistedDatabase {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf8');
        const parsed = JSON.parse(raw) as PersistedDatabase;
        if (parsed && parsed.users && parsed.matches && parsed.kotobaHistory) {
          let migrated = false;
          for (const u of Object.values(parsed.users)) {
            if (!u.jlptLevel) {
              const userMatch = parsed.matches.find(
                (m) => isJlptLevel(m.jlptLevel) && m.players.some((p) => p.userId === u.id)
              );
              u.jlptLevel =
                userMatch && isJlptLevel(userMatch.jlptLevel) ? userMatch.jlptLevel : 'N5';
              migrated = true;
            }
            if (typeof u.onboardingCompleted !== 'boolean') {
              u.onboardingCompleted = Boolean(u.name);
              migrated = true;
            }
            if (u.longestStreakDate === undefined) {
              u.longestStreakDate =
                u.longestStreak > 0 ? (u.lastCompletedDate ?? toDateKey(new Date())) : null;
              migrated = true;
            }
            const shouldBeGrandMaster = u.email.trim().toLowerCase() === GRAND_MASTER_EMAIL;
            if (Boolean(u.isGrandMaster) !== shouldBeGrandMaster) {
              u.isGrandMaster = shouldBeGrandMaster;
              migrated = true;
            }
            if (shouldBeGrandMaster && u.role !== 'teacher') {
              u.role = 'teacher';
              migrated = true;
            }
          }
          if (!Array.isArray(parsed.gameMasterRequests)) {
            parsed.gameMasterRequests = [];
            migrated = true;
          }
          if (!parsed.guilds || typeof parsed.guilds !== 'object') {
            parsed.guilds = {};
            migrated = true;
          }
          if (migrated) {
            this.saveImmediate(parsed);
          }
          return parsed;
        }
      }
    } catch (err) {
      console.error('Failed loading store, creating fresh seed:', err);
    }
    const fresh = createSeedDatabase();
    this.saveImmediate(fresh);
    return fresh;
  }

  private saveImmediate(data: PersistedDatabase = this.db): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  }

  private autoJoinPendingGuildInvites(user: UserProfile): void {
    const cleanEmail = user.email.trim().toLowerCase();
    let changed = false;
    for (const guild of Object.values(this.db.guilds)) {
      if (guild.invitedEmails?.includes(cleanEmail)) {
        if (!guild.memberIds.includes(user.id) && guild.ownerUserId !== user.id) {
          guild.memberIds.push(user.id);
        }
        guild.invitedEmails = guild.invitedEmails.filter((e) => e !== cleanEmail);
        changed = true;
      }
    }
    if (changed) {
      this.saveImmediate();
    }
  }

  public requestGameMasterAccess(params: {
    email: string;
    name?: string;
  }):
    | { request: GameMasterRequest; alreadyApproved: false }
    | { alreadyApproved: true }
    | { error: string } {
    const cleanEmail = params.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { error: 'Masukkan alamat email Google yang valid.' };
    }
    if (cleanEmail === GRAND_MASTER_EMAIL) {
      return { alreadyApproved: true };
    }

    const existingId = this.db.emailIndex[cleanEmail];
    const existingUser = existingId ? this.db.users[existingId] : undefined;
    if (existingUser && existingUser.role === 'teacher') {
      return { alreadyApproved: true };
    }

    const cleanName = params.name?.trim().slice(0, 32) || existingUser?.name || '';
    const code = `GM${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    // Replace previous pending requests for the same email so code stays singular & fresh
    this.db.gameMasterRequests = this.db.gameMasterRequests.filter(
      (r) => !(r.email === cleanEmail && r.status === 'pending')
    );

    const request: GameMasterRequest = {
      id: `gmr-${crypto.randomUUID().slice(0, 8)}`,
      email: cleanEmail,
      name: cleanName,
      code,
      status: 'pending',
      emailSent: false,
      createdAt: new Date().toISOString(),
      resolvedAt: null,
    };

    this.db.gameMasterRequests.unshift(request);
    this.saveImmediate();
    return { request, alreadyApproved: false };
  }

  public markGameMasterRequestEmailSent(requestId: string): void {
    const req = this.db.gameMasterRequests.find((r) => r.id === requestId);
    if (req) {
      req.emailSent = true;
      this.saveImmediate();
    }
  }

  public loginOrCreateUser(params: {
    email: string;
    name?: string;
    roleRequest?: UserRole;
    teacherCode?: string;
  }): { token: string; user: UserProfile } | { error: string } {
    const cleanEmail = params.email.trim().toLowerCase();
    const cleanName = params.name?.trim().slice(0, 32) || '';
    const submittedCode = params.teacherCode?.trim().toUpperCase() || '';

    const isGrandMaster = cleanEmail === GRAND_MASTER_EMAIL;
    const existingId = this.db.emailIndex[cleanEmail];
    const existingUser = existingId ? this.db.users[existingId] : undefined;

    const approvedReq = this.db.gameMasterRequests.find(
      (r) => r.email === cleanEmail && r.status === 'approved'
    );
    const pendingReq = this.db.gameMasterRequests.find(
      (r) => r.email === cleanEmail && r.status === 'pending'
    );
    const envInviteCode = (process.env.GAME_MASTER_INVITE_CODE || '').trim().toUpperCase();

    const codeMatchesPending =
      Boolean(submittedCode) &&
      Boolean(pendingReq) &&
      safeTimingEqual(submittedCode, pendingReq!.code.toUpperCase());
    const codeMatchesEnv =
      Boolean(submittedCode) &&
      Boolean(envInviteCode) &&
      safeTimingEqual(submittedCode, envInviteCode);

    const hasTeacherGrant =
      isGrandMaster ||
      existingUser?.role === 'teacher' ||
      Boolean(approvedReq) ||
      codeMatchesPending ||
      codeMatchesEnv;

    if (params.roleRequest === 'teacher' && !hasTeacherGrant) {
      if (submittedCode) {
        return {
          error:
            'Kode verifikasi Game Master tidak valid. Pastikan kode sesuai dengan yang dikirimkan ke Grand Game Master.',
        };
      }
      return {
        error:
          'Akun ini belum di-ACC sebagai Game Master. Klik "Ajukan Verifikasi Game Master" agar kode verifikasi dikirim ke Grand Game Master.',
      };
    }

    if (codeMatchesPending && pendingReq) {
      pendingReq.status = 'approved';
      pendingReq.resolvedAt = new Date().toISOString();
    }

    const shouldBeTeacher =
      isGrandMaster ||
      existingUser?.role === 'teacher' ||
      (params.roleRequest === 'teacher' && hasTeacherGrant);

    let user: UserProfile;

    if (existingUser) {
      user = existingUser;
      if (cleanName && !user.name) {
        user.name = cleanName;
      }
      user.isGrandMaster = isGrandMaster;
      if (shouldBeTeacher && user.role !== 'teacher') {
        user.role = 'teacher';
      }
    } else {
      const id = `usr-${crypto.randomUUID().slice(0, 8)}`;
      const preset = CHARACTER_PRESETS[0];
      const hasPresetName = Boolean(cleanName);
      user = {
        id,
        email: cleanEmail,
        name: cleanName,
        role: shouldBeTeacher ? 'teacher' : 'student',
        isGrandMaster,
        jlptLevel: 'N5',
        onboardingCompleted: hasPresetName,
        avatarConfig: {
          ...preset.defaultAvatar,
          characterName: cleanName ? cleanName.split(' ')[0].slice(0, 14) : 'Player',
        },
        xp: 0,
        level: 1,
        rating: 1000,
        totalPoints: 0,
        totalCorrect: 0,
        totalAnswered: 0,
        avgResponseMs: 0,
        duelsPlayed: 0,
        duelsWon: 0,
        quizzesPlayed: 0,
        streak: 0,
        longestStreak: 0,
        longestStreakDate: null,
        lastCompletedDate: null,
        streakDates: [],
        skillUpgrades: { focus: 0, reflex: 0, memory: 0 },
        createdAt: new Date().toISOString(),
      };
      this.db.users[id] = user;
      this.db.emailIndex[cleanEmail] = id;
      this.db.kotobaHistory[id] = {};
    }

    this.autoJoinPendingGuildInvites(user);

    const token = crypto.randomBytes(24).toString('hex');
    this.db.sessions[token] = {
      userId: user.id,
      createdAt: new Date().toISOString(),
    };
    this.saveImmediate();
    return { token, user };
  }

  public getUserByToken(token: string | undefined | null): UserProfile | null {
    if (!token) return null;
    const session = this.db.sessions[token];
    if (!session) return null;
    return this.db.users[session.userId] ?? null;
  }

  public getUserById(userId: string): UserProfile | null {
    return this.db.users[userId] ?? null;
  }

  public logout(token: string | undefined | null): void {
    if (!token) return;
    if (this.db.sessions[token]) {
      delete this.db.sessions[token];
      this.saveImmediate();
    }
  }

  public completeOnboarding(
    userId: string,
    params: { name: string; jlptLevel: JlptLevel; avatarConfig: PixelAvatarConfig }
  ): { user: UserProfile } | { error: string } {
    const user = this.db.users[userId];
    if (!user) return { error: 'User tidak ditemukan.' };
    const cleanName = params.name.trim().slice(0, 32);
    if (!cleanName) {
      return { error: 'Nama tampilan wajib diisi.' };
    }
    if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(params.jlptLevel)) {
      return { error: 'Level JLPT tidak valid.' };
    }

    user.name = cleanName;
    user.jlptLevel = params.jlptLevel;
    user.onboardingCompleted = true;
    user.avatarConfig = {
      ...params.avatarConfig,
      characterName: params.avatarConfig.characterName.trim().slice(0, 16) || cleanName,
      title: params.avatarConfig.title.trim().slice(0, 24) || 'Pejuang Kanji',
    };
    this.saveImmediate();
    return { user };
  }

  public updateJlptLevel(userId: string, jlptLevel: JlptLevel): UserProfile | null {
    const user = this.db.users[userId];
    if (!user) return null;
    if (!['N5', 'N4', 'N3', 'N2', 'N1'].includes(jlptLevel)) return null;
    user.jlptLevel = jlptLevel;
    this.saveImmediate();
    return user;
  }

  public updateAvatar(userId: string, avatarConfig: PixelAvatarConfig): UserProfile | null {
    const user = this.db.users[userId];
    if (!user) return null;
    user.avatarConfig = {
      ...avatarConfig,
      characterName: avatarConfig.characterName.trim().slice(0, 16) || user.name || 'Player',
      title: avatarConfig.title.trim().slice(0, 24) || 'Pejuang Kanji',
    };
    this.saveImmediate();
    return user;
  }

  public upgradeAttribute(
    userId: string,
    attribute: keyof SkillUpgrades
  ): { user: UserProfile } | { error: string } {
    const user = this.db.users[userId];
    if (!user) return { error: 'User tidak ditemukan.' };
    const available = getAvailableSkillPoints(user.xp, user.skillUpgrades);
    if (available <= 0) {
      return { error: 'Poin skill tidak cukup. Mainkan battle atau kuis untuk naik level!' };
    }
    user.skillUpgrades = {
      ...user.skillUpgrades,
      [attribute]: user.skillUpgrades[attribute] + 1,
    };
    this.saveImmediate();
    return { user };
  }

  private recordKotobaForUser(
    userId: string,
    logs: MatchQuestionLog[],
    seenAtIso: string = new Date().toISOString()
  ): void {
    if (!this.db.kotobaHistory[userId]) {
      this.db.kotobaHistory[userId] = {};
    }
    const userMap = this.db.kotobaHistory[userId];

    for (const log of logs) {
      const entry = findStudyEntryById(log.kanjiId);
      if (!entry) continue;
      const existing = userMap[entry.id];
      if (existing) {
        existing.seenCount += 1;
        if (log.isCorrect) existing.correctCount += 1;
        else existing.wrongCount += 1;
        existing.lastResponseMs = log.responseTimeMs;
        existing.lastSeenAt = seenAtIso;
        if (!existing.soundGroup && entry.soundGroup) {
          existing.soundGroup = entry.soundGroup;
        }
      } else {
        userMap[entry.id] = {
          kanjiId: entry.id,
          kanji: entry.kanji,
          reading: entry.reading,
          romaji: entry.romaji,
          meaning: entry.meaning,
          level: entry.level,
          soundGroup: entry.soundGroup,
          exampleWord: entry.exampleWord,
          exampleReading: entry.exampleReading,
          exampleMeaning: entry.exampleMeaning,
          seenCount: 1,
          correctCount: log.isCorrect ? 1 : 0,
          wrongCount: log.isCorrect ? 0 : 1,
          lastResponseMs: log.responseTimeMs,
          lastSeenAt: seenAtIso,
          mastered: false,
        };
      }
    }
  }

  public setKotobaMastered(userId: string, kanjiId: string, mastered: boolean): KotobaStat | null {
    const userMap = this.db.kotobaHistory[userId];
    if (!userMap || !userMap[kanjiId]) return null;
    userMap[kanjiId].mastered = mastered;
    this.saveImmediate();
    return userMap[kanjiId];
  }

  public recordDuelResult(params: {
    roomCode: string;
    isPrivate: boolean;
    jlptLevel: ArenaLevel;
    kanaSoundFilter?: KanaSoundFilter;
    dateKey?: string;
    createdAt?: string;
    suppressSave?: boolean;
    playerResults: Array<{
      userId: string;
      name: string;
      avatarConfig: PixelAvatarConfig;
      isBot: boolean;
      score: number;
      correctCount: number;
      totalQuestions: number;
      avgResponseMs: number;
      logs: MatchQuestionLog[];
    }>;
  }): MatchRecord {
    const { roomCode, isPrivate, jlptLevel, kanaSoundFilter, playerResults } = params;
    const sorted = [...playerResults].sort((a, b) => b.score - a.score);
    const topScore = sorted[0]?.score ?? 0;
    const winners = sorted.filter((p) => p.score === topScore);
    const isDraw = winners.length > 1;
    const createdAtIso = params.createdAt || new Date().toISOString();
    const today = params.dateKey || toDateKey(new Date(createdAtIso));

    const questionLogsByUser: Record<string, MatchQuestionLog[]> = {};
    const summaries: MatchPlayerSummary[] = [];

    for (const pr of sorted) {
      questionLogsByUser[pr.userId] = pr.logs;
      const accuracyPct = calculateAccuracyPct(pr.correctCount, pr.totalQuestions);
      const isWinner = !isDraw && pr.score === topScore;
      const xpEarned = 35 + pr.correctCount * 15 + (isWinner ? 45 : 0);

      let ratingDelta = 0;
      const user = !pr.isBot ? this.db.users[pr.userId] : undefined;
      if (user) {
        const opponent = sorted.find((o) => o.userId !== pr.userId);
        const oppRating =
          opponent && !opponent.isBot && this.db.users[opponent.userId]
            ? this.db.users[opponent.userId].rating
            : 1000;
        const newRating = calculateNewRating({
          currentRating: user.rating,
          opponentRating: oppRating,
          won: isWinner,
          isDraw,
          accuracyPct,
        });
        ratingDelta = newRating - user.rating;
        user.rating = newRating;

        const prevTotalAns = user.totalAnswered;
        const nextTotalAns = prevTotalAns + pr.totalQuestions;
        user.avgResponseMs =
          nextTotalAns > 0
            ? Math.round(
                (user.avgResponseMs * prevTotalAns + pr.avgResponseMs * pr.totalQuestions) /
                  nextTotalAns
              )
            : pr.avgResponseMs;

        user.totalAnswered = nextTotalAns;
        user.totalCorrect += pr.correctCount;
        user.totalPoints += pr.score;
        user.duelsPlayed += 1;
        if (isWinner) user.duelsWon += 1;
        user.xp += xpEarned;
        user.level = calculateLevelProgress(user.xp).level;

        const streakResult = evaluateDailyStreak({
          currentStreak: user.streak,
          longestStreak: user.longestStreak,
          longestStreakDate: user.longestStreakDate,
          lastCompletedDate: user.lastCompletedDate,
          streakDates: user.streakDates,
          todayDate: today,
        });
        user.streak = streakResult.streak;
        user.longestStreak = streakResult.longestStreak;
        user.longestStreakDate = streakResult.longestStreakDate;
        user.lastCompletedDate = streakResult.lastCompletedDate;
        user.streakDates = streakResult.streakDates;

        this.recordKotobaForUser(user.id, pr.logs, createdAtIso);
      }

      summaries.push({
        userId: pr.userId,
        name: pr.name,
        avatarConfig: pr.avatarConfig,
        score: pr.score,
        correctCount: pr.correctCount,
        totalQuestions: pr.totalQuestions,
        accuracyPct,
        avgResponseMs: pr.avgResponseMs,
        isWinner,
        ratingDelta,
        xpEarned,
      });
    }

    const matchRecord: MatchRecord = {
      id: `match-${crypto.randomUUID().slice(0, 8)}`,
      mode: 'duel',
      roomCode,
      isPrivate,
      jlptLevel,
      ...(isKanaLevel(jlptLevel) && kanaSoundFilter ? { kanaSoundFilter } : {}),
      createdAt: createdAtIso,
      players: summaries,
      questionLogsByUser,
    };

    this.db.matches.unshift(matchRecord);
    if (this.db.matches.length > 250) {
      this.db.matches = this.db.matches.slice(0, 250);
    }
    if (!params.suppressSave) {
      this.saveImmediate();
    }
    return matchRecord;
  }

  public recordQuizResult(params: {
    userId: string;
    jlptLevel: ArenaLevel | 'ALL';
    kanaSoundFilter?: KanaSoundFilter;
    logs: MatchQuestionLog[];
    totalScore: number;
    dateKey?: string;
    createdAt?: string;
    suppressSave?: boolean;
  }): { match: MatchRecord; user: UserProfile; streakIncremented: boolean } | null {
    const user = this.db.users[params.userId];
    if (!user) return null;

    const createdAtIso = params.createdAt || new Date().toISOString();
    const today = params.dateKey || toDateKey(new Date(createdAtIso));

    const correctCount = params.logs.filter((l) => l.isCorrect).length;
    const totalQuestions = params.logs.length;
    const avgResponseMs =
      totalQuestions > 0
        ? Math.round(params.logs.reduce((acc, l) => acc + l.responseTimeMs, 0) / totalQuestions)
        : 0;
    const accuracyPct = calculateAccuracyPct(correctCount, totalQuestions);
    const xpEarned = 25 + correctCount * 12;

    const prevTotalAns = user.totalAnswered;
    const nextTotalAns = prevTotalAns + totalQuestions;
    user.avgResponseMs =
      nextTotalAns > 0
        ? Math.round(
            (user.avgResponseMs * prevTotalAns + avgResponseMs * totalQuestions) / nextTotalAns
          )
        : avgResponseMs;

    user.totalAnswered = nextTotalAns;
    user.totalCorrect += correctCount;
    user.totalPoints += params.totalScore;
    user.quizzesPlayed += 1;
    user.xp += xpEarned;
    user.level = calculateLevelProgress(user.xp).level;

    const streakResult = evaluateDailyStreak({
      currentStreak: user.streak,
      longestStreak: user.longestStreak,
      longestStreakDate: user.longestStreakDate,
      lastCompletedDate: user.lastCompletedDate,
      streakDates: user.streakDates,
      todayDate: today,
    });
    user.streak = streakResult.streak;
    user.longestStreak = streakResult.longestStreak;
    user.longestStreakDate = streakResult.longestStreakDate;
    user.lastCompletedDate = streakResult.lastCompletedDate;
    user.streakDates = streakResult.streakDates;

    this.recordKotobaForUser(user.id, params.logs, createdAtIso);

    const matchRecord: MatchRecord = {
      id: `quiz-${crypto.randomUUID().slice(0, 8)}`,
      mode: 'quiz',
      roomCode: null,
      isPrivate: false,
      jlptLevel: params.jlptLevel,
      ...(isKanaLevel(params.jlptLevel) && params.kanaSoundFilter
        ? { kanaSoundFilter: params.kanaSoundFilter }
        : {}),
      createdAt: createdAtIso,
      players: [
        {
          userId: user.id,
          name: user.name,
          avatarConfig: user.avatarConfig,
          score: params.totalScore,
          correctCount,
          totalQuestions,
          accuracyPct,
          avgResponseMs,
          isWinner: accuracyPct >= 70,
          ratingDelta: 0,
          xpEarned,
        },
      ],
      questionLogsByUser: {
        [user.id]: params.logs,
      },
    };

    this.db.matches.unshift(matchRecord);
    if (this.db.matches.length > 250) {
      this.db.matches = this.db.matches.slice(0, 250);
    }
    if (!params.suppressSave) {
      this.saveImmediate();
    }

    return {
      match: matchRecord,
      user,
      streakIncremented: streakResult.incrementedToday,
    };
  }

  public getLeaderboard(levelFilter: JlptLevel = 'N5'): LeaderboardEntry[] {
    const users = Object.values(this.db.users).filter(
      (u) => u.onboardingCompleted !== false && u.jlptLevel === levelFilter
    );

    const entries: LeaderboardEntry[] = users.map((u) => ({
      rank: 0,
      userId: u.id,
      name: u.name,
      role: u.role,
      isGrandMaster: Boolean(u.isGrandMaster),
      avatarConfig: u.avatarConfig,
      xp: u.xp,
      rating: u.rating,
      totalPoints: u.totalPoints,
      accuracyPct: calculateAccuracyPct(u.totalCorrect, u.totalAnswered),
      avgResponseMs: u.avgResponseMs,
      duelsPlayed: u.duelsPlayed,
      duelsWon: u.duelsWon,
      streak: u.streak,
      jlptLevel: u.jlptLevel,
    }));

    entries.sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      return b.rating - a.rating;
    });

    return entries.map((e, idx) => ({ ...e, rank: idx + 1 }));
  }

  public getStudentPersonalHistory(userId: string): {
    matches: MatchRecord[];
    kotoba: KotobaStat[];
  } {
    const matches = this.db.matches
      .filter((m) => m.players.some((p) => p.userId === userId))
      .slice(0, 40);

    const kotobaMap = this.db.kotobaHistory[userId] ?? {};
    const kotoba = Object.values(kotobaMap).sort(
      (a, b) => Date.parse(b.lastSeenAt) - Date.parse(a.lastSeenAt)
    );

    return { matches, kotoba };
  }

  // ==================== GRAND GAME MASTER MANAGEMENT ====================
  public getGrandMasterPanelData(onlineUserIds: Set<string>): {
    pendingRequests: GameMasterRequest[];
    gameMasters: GameMasterSummary[];
    allGuilds: GuildDetail[];
  } {
    const pendingRequests = this.db.gameMasterRequests.filter((r) => r.status === 'pending');

    const allGuildList = Object.values(this.db.guilds);
    const gameMasters: GameMasterSummary[] = Object.values(this.db.users)
      .filter((u) => u.role === 'teacher' || u.isGrandMaster)
      .map((gm) => {
        const ownedGuilds = allGuildList.filter((g) => g.ownerUserId === gm.id);
        const memberSet = new Set<string>();
        for (const g of ownedGuilds) {
          for (const mId of g.memberIds) memberSet.add(mId);
        }
        return {
          id: gm.id,
          name: gm.name || gm.email,
          email: gm.email,
          jlptLevel: gm.jlptLevel,
          avatarConfig: gm.avatarConfig,
          isGrandMaster: Boolean(gm.isGrandMaster),
          guildCount: ownedGuilds.length,
          memberCount: memberSet.size,
          isOnline: onlineUserIds.has(gm.id),
          createdAt: gm.createdAt,
        };
      })
      .sort((a, b) => {
        if (a.isGrandMaster !== b.isGrandMaster) return a.isGrandMaster ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    const allGuilds = allGuildList
      .map((g) => this.toGuildDetail(g, '', true, onlineUserIds))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return { pendingRequests, gameMasters, allGuilds };
  }

  public approveGameMasterRequest(
    requestId: string
  ): { request: GameMasterRequest; user: UserProfile | null } | { error: string } {
    const req = this.db.gameMasterRequests.find((r) => r.id === requestId);
    if (!req) return { error: 'Permintaan tidak ditemukan.' };
    req.status = 'approved';
    req.resolvedAt = new Date().toISOString();

    const existingId = this.db.emailIndex[req.email.toLowerCase()];
    let updatedUser: UserProfile | null = null;
    if (existingId && this.db.users[existingId]) {
      updatedUser = this.db.users[existingId];
      updatedUser.role = 'teacher';
    }

    this.saveImmediate();
    return { request: req, user: updatedUser };
  }

  public rejectGameMasterRequest(
    requestId: string
  ): { request: GameMasterRequest } | { error: string } {
    const req = this.db.gameMasterRequests.find((r) => r.id === requestId);
    if (!req) return { error: 'Permintaan tidak ditemukan.' };
    req.status = 'rejected';
    req.resolvedAt = new Date().toISOString();
    this.saveImmediate();
    return { request: req };
  }

  public removeGameMaster(
    targetUserId: string
  ): { user: UserProfile } | { error: string } {
    const target = this.db.users[targetUserId];
    if (!target) return { error: 'Game Master tidak ditemukan.' };
    if (target.isGrandMaster || target.email.trim().toLowerCase() === GRAND_MASTER_EMAIL) {
      return { error: 'Grand Game Master tidak dapat dicopot.' };
    }

    target.role = 'student';
    target.isGrandMaster = false;

    const cleanEmail = target.email.trim().toLowerCase();
    for (const req of this.db.gameMasterRequests) {
      if (req.email === cleanEmail && req.status === 'approved') {
        req.status = 'rejected';
        req.resolvedAt = new Date().toISOString();
      }
    }

    this.saveImmediate();
    return { user: target };
  }

  // ==================== GUILD MANAGEMENT ====================
  private toGuildDetail(
    guild: Guild,
    viewerUserId: string,
    viewerIsGrandMaster: boolean,
    onlineUserIds: Set<string>
  ): GuildDetail {
    const members: GuildMemberSummary[] = [];
    for (const memberId of guild.memberIds) {
      const m = this.db.users[memberId];
      if (!m) continue;
      members.push({
        userId: m.id,
        name: m.name || m.email,
        email: m.email,
        role: m.role,
        isGrandMaster: Boolean(m.isGrandMaster),
        jlptLevel: m.jlptLevel,
        avatarConfig: m.avatarConfig,
        rating: m.rating,
        totalPoints: m.totalPoints,
        accuracyPct: calculateAccuracyPct(m.totalCorrect, m.totalAnswered),
        streak: m.streak,
        isOnline: onlineUserIds.has(m.id),
      });
    }

    members.sort((a, b) => b.totalPoints - a.totalPoints);

    return {
      id: guild.id,
      name: guild.name,
      description: guild.description,
      code: guild.code,
      ownerUserId: guild.ownerUserId,
      ownerName: this.db.users[guild.ownerUserId]?.name || guild.ownerName,
      isOwner: guild.ownerUserId === viewerUserId || viewerIsGrandMaster,
      members,
      invitedEmails: guild.invitedEmails ?? [],
      createdAt: guild.createdAt,
    };
  }

  public getGuildsForUser(user: UserProfile, onlineUserIds: Set<string>): GuildDetail[] {
    const isGrand = Boolean(user.isGrandMaster);
    const matching = Object.values(this.db.guilds).filter(
      (g) => isGrand || g.ownerUserId === user.id || g.memberIds.includes(user.id)
    );
    return matching
      .map((g) => this.toGuildDetail(g, user.id, isGrand, onlineUserIds))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  public createGuild(
    owner: UserProfile,
    params: { name: string; description?: string },
    onlineUserIds: Set<string>
  ): { guild: GuildDetail } | { error: string } {
    if (owner.role !== 'teacher' && !owner.isGrandMaster) {
      return { error: 'Hanya Game Master yang dapat membuat guild.' };
    }
    const cleanName = params.name.trim().slice(0, 40);
    if (!cleanName) {
      return { error: 'Nama guild wajib diisi.' };
    }
    const cleanDesc = (params.description || '').trim().slice(0, 120);
    const existingCodes = new Set(Object.values(this.db.guilds).map((g) => g.code));
    const code = generateGuildCode(existingCodes);
    const id = `guild-${crypto.randomUUID().slice(0, 8)}`;

    const guild: Guild = {
      id,
      name: cleanName,
      description: cleanDesc,
      code,
      ownerUserId: owner.id,
      ownerName: owner.name || owner.email,
      memberIds: [],
      invitedEmails: [],
      createdAt: new Date().toISOString(),
    };

    this.db.guilds[id] = guild;
    this.saveImmediate();
    return {
      guild: this.toGuildDetail(guild, owner.id, Boolean(owner.isGrandMaster), onlineUserIds),
    };
  }

  public joinGuildByCode(
    user: UserProfile,
    rawCode: string,
    onlineUserIds: Set<string>
  ): { guild: GuildDetail } | { error: string } {
    const cleanCode = rawCode.trim().toUpperCase();
    const guild = Object.values(this.db.guilds).find((g) => g.code === cleanCode);
    if (!guild) {
      return { error: `Guild dengan kode ${cleanCode} tidak ditemukan.` };
    }
    if (guild.ownerUserId === user.id) {
      return {
        guild: this.toGuildDetail(guild, user.id, Boolean(user.isGrandMaster), onlineUserIds),
      };
    }
    if (!guild.memberIds.includes(user.id)) {
      guild.memberIds.push(user.id);
      const cleanEmail = user.email.trim().toLowerCase();
      guild.invitedEmails = (guild.invitedEmails ?? []).filter((e) => e !== cleanEmail);
      this.saveImmediate();
    }
    return {
      guild: this.toGuildDetail(guild, user.id, Boolean(user.isGrandMaster), onlineUserIds),
    };
  }

  public addMemberToGuildByEmail(
    actor: UserProfile,
    guildId: string,
    rawEmail: string,
    onlineUserIds: Set<string>
  ): { guild: GuildDetail; invitedPending: boolean } | { error: string } {
    const guild = this.db.guilds[guildId];
    if (!guild) return { error: 'Guild tidak ditemukan.' };
    if (guild.ownerUserId !== actor.id && !actor.isGrandMaster) {
      return { error: 'Kamu hanya dapat mengelola member guild milikmu sendiri.' };
    }

    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { error: 'Masukkan alamat email Google yang valid.' };
    }

    const targetId = this.db.emailIndex[cleanEmail];
    if (targetId && this.db.users[targetId]) {
      if (targetId === guild.ownerUserId) {
        return { error: 'Pemilik guild sudah memimpin guild ini.' };
      }
      if (!guild.memberIds.includes(targetId)) {
        guild.memberIds.push(targetId);
        this.saveImmediate();
      }
      return {
        guild: this.toGuildDetail(guild, actor.id, Boolean(actor.isGrandMaster), onlineUserIds),
        invitedPending: false,
      };
    }

    if (!guild.invitedEmails) guild.invitedEmails = [];
    if (!guild.invitedEmails.includes(cleanEmail)) {
      guild.invitedEmails.push(cleanEmail);
      this.saveImmediate();
    }
    return {
      guild: this.toGuildDetail(guild, actor.id, Boolean(actor.isGrandMaster), onlineUserIds),
      invitedPending: true,
    };
  }

  public removeMemberFromGuild(
    actor: UserProfile,
    guildId: string,
    memberId: string,
    onlineUserIds: Set<string>
  ): { guild: GuildDetail } | { error: string } {
    const guild = this.db.guilds[guildId];
    if (!guild) return { error: 'Guild tidak ditemukan.' };

    const isSelfLeave = actor.id === memberId;
    if (!isSelfLeave && guild.ownerUserId !== actor.id && !actor.isGrandMaster) {
      return { error: 'Kamu tidak memiliki izin mengeluarkan member ini.' };
    }

    guild.memberIds = guild.memberIds.filter((id) => id !== memberId);
    this.saveImmediate();
    return {
      guild: this.toGuildDetail(guild, actor.id, Boolean(actor.isGrandMaster), onlineUserIds),
    };
  }

  public deleteGuild(actor: UserProfile, guildId: string): { ok: true } | { error: string } {
    const guild = this.db.guilds[guildId];
    if (!guild) return { error: 'Guild tidak ditemukan.' };
    if (guild.ownerUserId !== actor.id && !actor.isGrandMaster) {
      return { error: 'Kamu hanya dapat menghapus guild milikmu sendiri.' };
    }
    delete this.db.guilds[guildId];
    this.saveImmediate();
    return { ok: true };
  }

  public isStudentInTeacherGuilds(teacherUserId: string, studentId: string): boolean {
    return Object.values(this.db.guilds).some(
      (g) => g.ownerUserId === teacherUserId && g.memberIds.includes(studentId)
    );
  }

  // ==================== TEACHER / GAME MASTER OVERVIEW ====================
  public getTeacherOverview(
    actor: UserProfile,
    onlineUserIds: Set<string>,
    guildFilterId?: string
  ): {
    students: TeacherStudentOverview[];
    allMatches: MatchRecord[];
    guilds: GuildDetail[];
  } {
    const isGrand = Boolean(actor.isGrandMaster);
    const visibleGuilds = Object.values(this.db.guilds).filter(
      (g) => isGrand || g.ownerUserId === actor.id
    );

    const activeGuild = guildFilterId
      ? visibleGuilds.find((g) => g.id === guildFilterId)
      : undefined;

    const allowedStudentIds = new Set<string>();
    if (activeGuild) {
      for (const mId of activeGuild.memberIds) allowedStudentIds.add(mId);
    } else if (!isGrand) {
      for (const g of visibleGuilds) {
        for (const mId of g.memberIds) allowedStudentIds.add(mId);
      }
    }

    const allStudents = Object.values(this.db.users).filter((u) => {
      if (u.role !== 'student') return false;
      if (activeGuild || !isGrand) {
        return allowedStudentIds.has(u.id);
      }
      return true;
    });

    const students: TeacherStudentOverview[] = allStudents.map((student) => {
      const recentMatches = this.db.matches
        .filter((m) => m.players.some((p) => p.userId === student.id))
        .slice(0, 15);
      const kotobaList = Object.values(this.db.kotobaHistory[student.id] ?? {});
      const masteredCount = kotobaList.filter((k) => k.mastered).length;
      const guildNames = visibleGuilds
        .filter((g) => g.memberIds.includes(student.id))
        .map((g) => g.name);
      return {
        student,
        recentMatches,
        kotobaCount: kotobaList.length,
        masteredCount,
        guildNames,
        isOnline: onlineUserIds.has(student.id),
      };
    });

    students.sort((a, b) => b.student.totalPoints - a.student.totalPoints);

    const visibleStudentIdSet = new Set(allStudents.map((s) => s.id));
    const filteredMatches = isGrand && !activeGuild
      ? this.db.matches.slice(0, 60)
      : this.db.matches
          .filter((m) => m.players.some((p) => visibleStudentIdSet.has(p.userId)))
          .slice(0, 60);

    return {
      students,
      allMatches: filteredMatches,
      guilds: visibleGuilds.map((g) => this.toGuildDetail(g, actor.id, isGrand, onlineUserIds)),
    };
  }

  public getTeacherStudentDetail(
    actor: UserProfile,
    studentId: string
  ): {
    student: UserProfile;
    matches: MatchRecord[];
    kotoba: KotobaStat[];
  } | null {
    const student = this.db.users[studentId];
    if (!student) return null;
    if (!actor.isGrandMaster && !this.isStudentInTeacherGuilds(actor.id, studentId)) {
      return null;
    }
    const { matches, kotoba } = this.getStudentPersonalHistory(studentId);
    return { student, matches, kotoba };
  }
}

export const arenaStore = new ArenaStore();
