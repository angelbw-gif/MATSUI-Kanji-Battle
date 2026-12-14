export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1';

export type KanaScript = 'HIRAGANA' | 'KATAKANA';

export type KanaLevel = KanaScript | 'KANA';

export type ArenaLevel = JlptLevel | KanaLevel;

export type StudyEntryLevel = JlptLevel | KanaScript;

export type KanaSoundGroup = 'seion' | 'dakuon' | 'handakuon' | 'youon';

export type KanaSoundFilter = 'all' | KanaSoundGroup;

export type UserRole = 'student' | 'teacher';

export type QuestionFocus = 'mixed' | 'reading' | 'meaning';

export type CharacterArchetypeId =
  | 'center_idol'
  | 'anak_kalcer'
  | 'introvert'
  | 'ambis_study'
  | 'wibu_sepuh'
  | 'speedrunner'
  | 'night_owl'
  | 'strategist'
  | 'artisan_pixel'
  | 'cyber_wanderer'
  | 'custom';

export type HairStyleId =
  | 'short_neat'
  | 'bob'
  | 'spiky'
  | 'wavy'
  | 'long'
  | 'bun'
  | 'ponytail'
  | 'curly'
  | 'hoodie';

export type AccessoryId =
  | 'none'
  | 'headphones'
  | 'beret'
  | 'cap'
  | 'beanie'
  | 'glasses'
  | 'visor'
  | 'scarf'
  | 'lightstick'
  | 'headband';

export type OutfitStyleId = 'varsity' | 'hoodie' | 'cloak' | 'blazer';

export interface PixelAvatarConfig {
  archetypeId: CharacterArchetypeId;
  characterName: string;
  title: string;
  skinTone: string;
  hairStyle: HairStyleId;
  hairColor: string;
  outfitStyle?: OutfitStyleId;
  outfitColor: string;
  accessory: AccessoryId;
}

export interface CharacterAttributes {
  focus: number;   // Ketelitian & akurasi
  reflex: number;  // Kecepatan respon
  memory: number;  // Retensi kotoba
}

export interface SkillUpgrades {
  focus: number;
  reflex: number;
  memory: number;
}

export interface KanjiEntry {
  id: string;
  kanji: string;
  reading: string;
  romaji: string;
  meaning: string;
  level: StudyEntryLevel;
  exampleWord: string;
  exampleReading: string;
  exampleMeaning: string;
  soundGroup?: KanaSoundGroup;
  strokes?: string[];
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  isGrandMaster?: boolean;
  jlptLevel: JlptLevel;
  onboardingCompleted: boolean;
  avatarConfig: PixelAvatarConfig;
  xp: number;
  level: number;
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
  longestStreakDate: string | null; // YYYY-MM-DD
  lastCompletedDate: string | null; // YYYY-MM-DD
  streakDates: string[];           // recent YYYY-MM-DD dates
  skillUpgrades: SkillUpgrades;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  name: string;
  role: UserRole;
  isGrandMaster?: boolean;
  avatarConfig: PixelAvatarConfig;
  xp: number;
  rating: number;
  totalPoints: number;
  accuracyPct: number;
  avgResponseMs: number;
  duelsPlayed: number;
  duelsWon: number;
  streak: number;
  jlptLevel: JlptLevel;
}

export interface KotobaStat {
  kanjiId: string;
  kanji: string;
  reading: string;
  romaji: string;
  meaning: string;
  level: StudyEntryLevel;
  exampleWord: string;
  exampleReading: string;
  exampleMeaning: string;
  seenCount: number;
  correctCount: number;
  wrongCount: number;
  lastResponseMs: number;
  lastSeenAt: string;
  mastered: boolean;
  soundGroup?: KanaSoundGroup;
}

export interface MatchQuestionLog {
  kanjiId: string;
  kanji: string;
  reading: string;
  meaning: string;
  level: StudyEntryLevel;
  isCorrect: boolean;
  responseTimeMs: number;
  pointsEarned: number;
}

export interface MatchPlayerSummary {
  userId: string;
  name: string;
  avatarConfig: PixelAvatarConfig;
  score: number;
  correctCount: number;
  totalQuestions: number;
  accuracyPct: number;
  avgResponseMs: number;
  isWinner: boolean;
  ratingDelta: number;
  xpEarned: number;
}

export interface MatchRecord {
  id: string;
  mode: 'duel' | 'quiz';
  roomCode: string | null;
  isPrivate: boolean;
  jlptLevel: ArenaLevel | 'ALL';
  kanaSoundFilter?: KanaSoundFilter;
  createdAt: string;
  players: MatchPlayerSummary[];
  questionLogsByUser: Record<string, MatchQuestionLog[]>;
}

export interface DuelQuestion {
  index: number;
  kanjiId: string;
  kanji: string;
  promptDisplay?: string;
  level: StudyEntryLevel;
  promptType: 'reading' | 'meaning';
  promptText: string;
  options: string[];
  correctAnswer: string;
  reading: string;
  romaji: string;
  meaning: string;
  exampleWord: string;
  exampleReading: string;
  exampleMeaning: string;
}

export interface RoomPlayerState {
  userId: string;
  name: string;
  avatarConfig: PixelAvatarConfig;
  jlptLevel: JlptLevel;
  level: number;
  rating: number;
  isBot: boolean;
  score: number;
  hp: number;
  maxHp: number;
  correctCount: number;
  answeredCount: number;
  totalResponseMs: number;
  lastAnswerCorrect: boolean | null;
  lastResponseMs: number | null;
  lastPointsEarned: number;
  ready: boolean;
}

export interface DuelRoomSummary {
  code: string;
  hostUserId: string;
  hostName: string;
  jlptLevel: ArenaLevel;
  kanaSoundFilter?: KanaSoundFilter;
  questionCount: number;
  questionFocus: QuestionFocus;
  isPrivate: boolean;
  status: 'waiting' | 'playing' | 'finished';
  playerCount: number;
  maxPlayers: number;
  createdAt: string;
}

export interface DuelRoomState {
  code: string;
  hostUserId: string;
  jlptLevel: ArenaLevel;
  kanaSoundFilter?: KanaSoundFilter;
  questionCount: number;
  questionFocus: QuestionFocus;
  isPrivate: boolean;
  status: 'waiting' | 'playing' | 'finished';
  currentQuestionIndex: number;
  questionStartedAt: number | null;
  timeLimitMs: number;
  currentQuestion: Omit<DuelQuestion, 'correctAnswer'> | null;
  players: RoomPlayerState[];
  lastReveal: {
    questionIndex: number;
    kanji: string;
    correctAnswer: string;
    reading: string;
    meaning: string;
  } | null;
  finalResult: {
    winnerUserId: string | null;
    matchId: string;
    players: MatchPlayerSummary[];
    questionLogsByUser?: Record<string, MatchQuestionLog[]>;
  } | null;
}

export interface TeacherStudentOverview {
  student: UserProfile;
  recentMatches: MatchRecord[];
  kotobaCount: number;
  masteredCount: number;
  guildNames: string[];
  isOnline: boolean;
}

export interface GameMasterRequest {
  id: string;
  email: string;
  name: string;
  code: string;
  status: 'pending' | 'approved' | 'rejected';
  emailSent: boolean;
  createdAt: string;
  resolvedAt: string | null;
}

export interface GameMasterSummary {
  id: string;
  name: string;
  email: string;
  jlptLevel: JlptLevel;
  avatarConfig: PixelAvatarConfig;
  isGrandMaster: boolean;
  guildCount: number;
  memberCount: number;
  isOnline: boolean;
  createdAt: string;
}

export interface Guild {
  id: string;
  name: string;
  description: string;
  code: string;
  ownerUserId: string;
  ownerName: string;
  memberIds: string[];
  invitedEmails: string[];
  createdAt: string;
}

export interface GuildMemberSummary {
  userId: string;
  name: string;
  email: string;
  role: UserRole;
  isGrandMaster: boolean;
  jlptLevel: JlptLevel;
  avatarConfig: PixelAvatarConfig;
  rating: number;
  totalPoints: number;
  accuracyPct: number;
  streak: number;
  isOnline: boolean;
}

export interface GuildDetail {
  id: string;
  name: string;
  description: string;
  code: string;
  ownerUserId: string;
  ownerName: string;
  isOwner: boolean;
  members: GuildMemberSummary[];
  invitedEmails: string[];
  createdAt: string;
}
