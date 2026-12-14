import type {
  ArenaLevel,
  DuelQuestion,
  DuelRoomSummary,
  GameMasterRequest,
  GameMasterSummary,
  GuildDetail,
  JlptLevel,
  KanaSoundFilter,
  KotobaStat,
  LeaderboardEntry,
  MatchQuestionLog,
  MatchRecord,
  PixelAvatarConfig,
  QuestionFocus,
  SkillUpgrades,
  TeacherStudentOverview,
  UserProfile,
  UserRole,
} from '../shared/types.ts';

let inMemoryAuthToken: string | null = null;

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

export function setAuthToken(token: string | null): void {
  inMemoryAuthToken = token;
}

class HttpError extends Error {
  public status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 405) {
      throw new HttpError(
        405,
        'Server backend tidak aktif pada tautan preview statis (405). Buka lewat Preview Development atau Publish aplikasi ke Cloud Run agar sistem login & battle online aktif.'
      );
    }
    throw new HttpError(res.status, data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  requestGameMaster(payload: { email: string; name?: string }) {
    return apiFetch<{
      alreadyApproved: boolean;
      emailSent: boolean;
      grandMasterEmail?: string;
      message: string;
    }>('/api/auth/request-game-master', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(payload: {
    email: string;
    name?: string;
    roleRequest?: UserRole;
    teacherCode?: string;
  }) {
    return apiFetch<{ token: string; user: UserProfile }>('/api/auth/google-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  me() {
    return apiFetch<{ user: UserProfile | null }>('/api/auth/me');
  },
  logout() {
    return apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
  },
  getPresence() {
    return apiFetch<{ onlineCount: number; onlineUserIds: string[] }>('/api/presence');
  },
  getLeaderboard(level: JlptLevel) {
    return apiFetch<{ entries: LeaderboardEntry[] }>(`/api/leaderboard?level=${level}`);
  },
  getLobby() {
    return apiFetch<{ rooms: DuelRoomSummary[]; onlineCount: number; onlineUserIds: string[] }>(
      '/api/lobby'
    );
  },
  getMyHistory() {
    return apiFetch<{ matches: MatchRecord[]; kotoba: KotobaStat[] }>('/api/students/me/history');
  },
  completeOnboarding(payload: {
    name: string;
    jlptLevel: JlptLevel;
    avatarConfig: PixelAvatarConfig;
  }) {
    return apiFetch<{ user: UserProfile }>('/api/profile/onboarding', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateJlptLevel(jlptLevel: JlptLevel) {
    return apiFetch<{ user: UserProfile }>('/api/profile/jlpt-level', {
      method: 'POST',
      body: JSON.stringify({ jlptLevel }),
    });
  },
  updateAvatar(avatarConfig: PixelAvatarConfig) {
    return apiFetch<{ user: UserProfile }>('/api/profile/avatar', {
      method: 'POST',
      body: JSON.stringify({ avatarConfig }),
    });
  },
  upgradeAttribute(attribute: keyof SkillUpgrades) {
    return apiFetch<{ user: UserProfile }>('/api/profile/upgrade', {
      method: 'POST',
      body: JSON.stringify({ attribute }),
    });
  },
  generateQuiz(payload: {
    level: ArenaLevel | 'ALL';
    count: number;
    focus: QuestionFocus;
    kanaSoundFilter?: KanaSoundFilter;
  }) {
    return apiFetch<{ questions: DuelQuestion[] }>('/api/quiz/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  submitQuiz(payload: {
    jlptLevel: ArenaLevel | 'ALL';
    kanaSoundFilter?: KanaSoundFilter;
    logs: MatchQuestionLog[];
    totalScore: number;
  }) {
    return apiFetch<{ match: MatchRecord; user: UserProfile; streakIncremented: boolean }>(
      '/api/quiz/submit',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
  setKotobaMastered(kanjiId: string, mastered: boolean) {
    return apiFetch<{ kotoba: KotobaStat }>('/api/kotoba/master', {
      method: 'POST',
      body: JSON.stringify({ kanjiId, mastered }),
    });
  },
  // Guilds
  getGuilds() {
    return apiFetch<{ guilds: GuildDetail[] }>('/api/guilds');
  },
  createGuild(payload: { name: string; description?: string }) {
    return apiFetch<{ guild: GuildDetail }>('/api/guilds', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  joinGuild(code: string) {
    return apiFetch<{ guild: GuildDetail }>('/api/guilds/join', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
  },
  addGuildMember(guildId: string, email: string) {
    return apiFetch<{ guild: GuildDetail; invitedPending: boolean }>(
      `/api/guilds/${encodeURIComponent(guildId)}/members`,
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      }
    );
  },
  removeGuildMember(guildId: string, memberId: string) {
    return apiFetch<{ guild: GuildDetail }>(
      `/api/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(memberId)}`,
      { method: 'DELETE' }
    );
  },
  deleteGuild(guildId: string) {
    return apiFetch<{ ok: boolean }>(`/api/guilds/${encodeURIComponent(guildId)}`, {
      method: 'DELETE',
    });
  },
  // Grand Game Master
  getGrandMasterPanel() {
    return apiFetch<{
      pendingRequests: GameMasterRequest[];
      gameMasters: GameMasterSummary[];
      allGuilds: GuildDetail[];
    }>('/api/grand-master/panel');
  },
  approveGameMasterRequest(requestId: string) {
    return apiFetch<{ request: GameMasterRequest; user: UserProfile | null }>(
      `/api/grand-master/requests/${encodeURIComponent(requestId)}/approve`,
      { method: 'POST' }
    );
  },
  rejectGameMasterRequest(requestId: string) {
    return apiFetch<{ request: GameMasterRequest }>(
      `/api/grand-master/requests/${encodeURIComponent(requestId)}/reject`,
      { method: 'POST' }
    );
  },
  removeGameMaster(userId: string) {
    return apiFetch<{ user: UserProfile }>(
      `/api/grand-master/game-masters/${encodeURIComponent(userId)}/remove`,
      { method: 'POST' }
    );
  },
  // Teacher / Game Master
  getTeacherOverview(guildId?: string) {
    const query = guildId ? `?guildId=${encodeURIComponent(guildId)}` : '';
    return apiFetch<{
      students: TeacherStudentOverview[];
      allMatches: MatchRecord[];
      guilds: GuildDetail[];
      onlineCount: number;
      onlineUserIds: string[];
    }>(`/api/teacher/overview${query}`);
  },
  getTeacherStudentDetail(studentId: string) {
    return apiFetch<{
      student: UserProfile;
      matches: MatchRecord[];
      kotoba: KotobaStat[];
    }>(`/api/teacher/students/${encodeURIComponent(studentId)}`);
  },
};
