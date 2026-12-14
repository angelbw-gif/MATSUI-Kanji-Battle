import { useCallback, useEffect, useRef, useState } from 'react';
import { LogOut, Volume2, VolumeX } from 'lucide-react';
import { DuelArena } from './components/DuelArena.tsx';
import { FloatingKanjiBg } from './components/FloatingKanjiBg.tsx';
import { GuildView } from './components/GuildView.tsx';
import { HistoryAndTeacherView } from './components/HistoryAndTeacherView.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { LobbyHub } from './components/LobbyHub.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { NyuumonLearnView } from './components/NyuumonLearnView.tsx';
import { OnboardingSetup } from './components/OnboardingSetup.tsx';
import { PixelSprite } from './components/PixelSprite.tsx';
import { ProfileHub, type ProfileSubTab } from './components/ProfileHub.tsx';
import { QuizMode } from './components/QuizMode.tsx';
import { StreakBanner } from './components/StreakBanner.tsx';
import type {
  ArenaLevel,
  DuelRoomState,
  DuelRoomSummary,
  KanaSoundFilter,
  KotobaStat,
  MatchRecord,
  QuestionFocus,
  UserProfile,
  UserRole,
} from './shared/types.ts';
import { api, getAuthToken, setAuthToken } from './utils/api.ts';
import { sfx } from './utils/sound.ts';

type AppTab = 'lobby' | 'learn' | 'quiz' | 'guild' | 'leaderboard' | 'profile' | 'teacher';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<AppTab>('lobby');
  const [profileSubTab, setProfileSubTab] = useState<ProfileSubTab>('character');
  const [nyuumonPreset, setNyuumonPreset] = useState<{
    level: ArenaLevel;
    soundFilter: KanaSoundFilter;
    nonce: number;
  } | null>(null);
  const [muted, setMuted] = useState(false);
  const [showFurigana, setShowFurigana] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('matsui_show_furigana') === 'true';
    } catch {
      return false;
    }
  });

  function toggleFurigana() {
    setShowFurigana((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('matsui_show_furigana', String(next));
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  }

  const [publicRooms, setPublicRooms] = useState<DuelRoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<DuelRoomState | null>(null);
  const [roomError, setRoomError] = useState<string | null>(null);
  const [onlineCount, setOnlineCount] = useState<number>(0);

  const [myMatches, setMyMatches] = useState<MatchRecord[]>([]);
  const [myKotoba, setMyKotoba] = useState<KotobaStat[]>([]);
  const [pendingInviteCode, setPendingInviteCode] = useState<string | null>(null);
  const [pendingGuildCode, setPendingGuildCode] = useState<string | null>(null);
  const [teacherGuildFilterId, setTeacherGuildFilterId] = useState<string>('');

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshPersonalData = useCallback(async () => {
    try {
      const [meRes, histRes] = await Promise.all([api.me(), api.getMyHistory()]);
      if (meRes.user) {
        setUser(meRes.user);
      }
      setMyMatches(histRes.matches);
      setMyKotoba(histRes.kotoba);
    } catch {
      // ignore transient refresh failure
    }
  }, []);

  // Parse ?room=CODE, ?guild=CODE & ?autostart=1 on mount, then restore online session
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      setPendingInviteCode(roomParam.trim().toUpperCase());
    }
    const guildParam = params.get('guild');
    if (guildParam) {
      setPendingGuildCode(guildParam.trim().toUpperCase());
    }
    const autostart = params.get('autostart') === '1';

    async function bootstrap() {
      try {
        const res = await api.me();
        if (res.user) {
          setUser(res.user);
          const hist = await api.getMyHistory();
          setMyMatches(hist.matches);
          setMyKotoba(hist.kotoba);
          setAuthChecked(true);
          return;
        }
      } catch {
        // not signed in yet
      }

      if (autostart) {
        try {
          const loginRes = await api.login({
            email: 'akira.tanaka@sekolah.id',
            name: 'Akira Pratama',
            roleRequest: 'student',
          });
          setAuthToken(loginRes.token);
          setUser(loginRes.user);
          const hist = await api.getMyHistory();
          setMyMatches(hist.matches);
          setMyKotoba(hist.kotoba);
        } catch {
          // ignore
        }
      }
      setAuthChecked(true);
    }

    void bootstrap();
  }, []);

  // Sync body dataset state for accessibility & testability
  useEffect(() => {
    if (!user) {
      document.body.dataset.state = 'login';
    } else if (!user.onboardingCompleted) {
      document.body.dataset.state = 'onboarding';
    } else if (currentRoom && currentRoom.status === 'playing') {
      document.body.dataset.state = 'playing';
    } else {
      document.body.dataset.state = activeTab;
    }
  }, [user, currentRoom, activeTab]);

  // Connect real-time WebSocket once authenticated
  useEffect(() => {
    if (!user) {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      setOnlineCount(0);
      return;
    }

    let cancelled = false;

    function connectWs() {
      if (cancelled) return;
      const token = getAuthToken();
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws${token ? `?token=${encodeURIComponent(token)}` : ''}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (pendingInviteCode) {
          ws.send(JSON.stringify({ type: 'room:join', code: pendingInviteCode }));
          setPendingInviteCode(null);
          const nextUrl = new URL(window.location.href);
          nextUrl.searchParams.delete('room');
          window.history.replaceState({}, '', nextUrl.toString());
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            rooms?: DuelRoomSummary[];
            room?: DuelRoomState;
            onlineCount?: number;
            message?: string;
          };
          if (msg.type === 'lobby:list' && msg.rooms) {
            setPublicRooms(msg.rooms);
          } else if (msg.type === 'presence:update' && typeof msg.onlineCount === 'number') {
            setOnlineCount(msg.onlineCount);
          } else if (msg.type === 'room:state' && msg.room) {
            setRoomError(null);
            setCurrentRoom(msg.room);
            setActiveTab('lobby');
            if (msg.room.status === 'finished') {
              void refreshPersonalData();
            }
          } else if (msg.type === 'room:left') {
            setCurrentRoom(null);
            setRoomError(null);
          } else if (msg.type === 'room:error' && msg.message) {
            setRoomError(msg.message);
          }
        } catch {
          // ignore malformed packet
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          reconnectTimerRef.current = setTimeout(connectWs, 1800);
        }
      };
    }

    connectWs();

    return () => {
      cancelled = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
      wsRef.current = null;
    };
  }, [user?.id, refreshPersonalData, pendingInviteCode]);

  // Auto-join pending ?guild=CODE once user is authenticated and onboarded
  useEffect(() => {
    if (!user || !user.onboardingCompleted || !pendingGuildCode) return;
    const code = pendingGuildCode;
    setPendingGuildCode(null);
    api
      .joinGuild(code)
      .then(() => {
        setActiveTab('guild');
      })
      .catch(() => {})
      .finally(() => {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete('guild');
        window.history.replaceState({}, '', nextUrl.toString());
      });
  }, [user, pendingGuildCode]);

  function sendWs(payload: unknown) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }

  async function handleLogin(payload: {
    email: string;
    roleRequest: UserRole;
    teacherCode?: string;
  }) {
    const res = await api.login(payload);
    setAuthToken(res.token);
    setUser(res.user);
    const hist = await api.getMyHistory();
    setMyMatches(hist.matches);
    setMyKotoba(hist.kotoba);
  }

  async function handleLogout() {
    sendWs({ type: 'room:leave' });
    await api.logout().catch(() => {});
    setAuthToken(null);
    setUser(null);
    setCurrentRoom(null);
    setMyMatches([]);
    setMyKotoba([]);
    setOnlineCount(0);
    setTeacherGuildFilterId('');
    setProfileSubTab('character');
    setActiveTab('lobby');
  }

  function toggleMute() {
    const next = !muted;
    sfx.muted = next;
    setMuted(next);
  }

  function handleKotobaUpdated(updated: KotobaStat) {
    setMyKotoba((prev) => prev.map((k) => (k.kanjiId === updated.kanjiId ? updated : k)));
  }

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm font-bold text-[#3b2314]">
        Memuat Arena Kanji...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <FloatingKanjiBg />
        <LoginScreen
          onLogin={handleLogin}
          inviteCode={pendingInviteCode}
          guildInviteCode={pendingGuildCode}
        />
      </>
    );
  }

  if (!user.onboardingCompleted) {
    return (
      <>
        <FloatingKanjiBg />
        <OnboardingSetup
          user={user}
          onCompleted={(updatedUser) => {
            setUser(updatedUser);
            setActiveTab('lobby');
          }}
          onLogout={handleLogout}
        />
      </>
    );
  }

  const inActiveDuel =
    currentRoom && (currentRoom.status === 'playing' || currentRoom.status === 'finished');

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'lobby', label: 'Battle Lobby' },
    { id: 'learn', label: 'Belajar 入門' },
    { id: 'quiz', label: 'Kuis' },
    { id: 'guild', label: 'Guild' },
    { id: 'leaderboard', label: 'Leaderboard' },
  ];

  if (user.role === 'teacher' || user.isGrandMaster) {
    navItems.push({ id: 'teacher', label: 'Panel Game Master' });
  }

  return (
    <div className="min-h-screen relative z-10 flex flex-col">
      <FloatingKanjiBg />

      {/* Game Shell Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 border-b-2 border-[#3b2314]">
        <div className="max-w-[1400px] mx-auto px-3 sm:px-4 py-2 flex items-center justify-between gap-2">
          {/* Brand Zone */}
          <button
            type="button"
            onClick={() => {
              if (!inActiveDuel) setActiveTab('lobby');
            }}
            className="flex items-center gap-2 text-left cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 rounded-[4px] border-2 border-[#3b2314] bg-[#ffedd5] flex items-center justify-center font-jp font-black text-lg text-[#ea580c]">
              漢
            </span>
            <span className="font-display font-extrabold text-sm sm:text-base tracking-tight text-[#2a180d]">
              MATSUI KANJI
            </span>
          </button>

          {/* User & Actions */}
          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                if (!inActiveDuel) setActiveTab('profile');
              }}
              title="Buka Profil Saya (Karakter, Riwayat & Flashcard)"
              className={`flex items-center gap-2 px-2 py-1 rounded-[6px] border transition-colors cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-[#fff7ed] border-[#ea580c]'
                  : 'border-transparent hover:bg-[#fff7ed] hover:border-[#fed7aa]'
              }`}
            >
              <PixelSprite config={user.avatarConfig} size={30} />
              <div className="hidden sm:block text-right leading-tight">
                <div className="text-xs font-bold text-[#2a180d] max-w-[135px] truncate">
                  {user.name}
                </div>
                <div className="text-[11px] font-mono-tabular text-[#7c5840] whitespace-nowrap">
                  JLPT {user.jlptLevel} ·{' '}
                  {user.isGrandMaster
                    ? 'Grand Game Master'
                    : user.role === 'teacher'
                      ? 'Game Master'
                      : 'Player'}
                </div>
              </div>
            </button>

            <span
              data-testid="header-online-count"
              className="hidden md:inline-flex items-center gap-1.5 px-2 py-1 rounded-[6px] border-2 font-mono-tabular text-[11px] font-bold whitespace-nowrap border-[#16a34a] bg-[#dcfce7] text-[#166534]"
              title="Jumlah player yang sedang online"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" aria-hidden="true" />
              <span>{onlineCount} Online</span>
            </span>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Nyalakan suara' : 'Bisukan suara'}
              className="pixel-btn bg-white text-[#3b2314] p-1.5 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Keluar akun"
              className="pixel-btn bg-white text-[#dc2626] px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>

        {/* Primary Navigation Bar (wrapping cleanly without horizontal scroll) */}
        {!inActiveDuel && (
          <nav
            aria-label="Navigasi Utama"
            className="border-t border-[#fed7aa] bg-[#fffaf5]/90 px-3 py-1.5 flex flex-wrap items-center justify-center gap-1.5"
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-1.5 text-xs font-bold rounded-[6px] whitespace-nowrap cursor-pointer transition-colors ${
                  activeTab === item.id
                    ? 'bg-[#ea580c] text-white'
                    : 'text-[#2a180d] hover:bg-[#ffedd5]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-6 relative z-10">
        {!inActiveDuel && (
          <StreakBanner
            streak={user.streak}
            longestStreak={user.longestStreak}
            longestStreakDate={user.longestStreakDate}
            lastCompletedDate={user.lastCompletedDate}
            streakDates={user.streakDates}
          />
        )}

        {inActiveDuel && currentRoom ? (
          <DuelArena
            user={user}
            room={currentRoom}
            showFurigana={showFurigana}
            onToggleFurigana={toggleFurigana}
            onSubmitAnswer={(questionIndex, answer) => {
              sendWs({ type: 'duel:answer', questionIndex, answer });
            }}
            onLeaveRoom={() => {
              sendWs({ type: 'room:leave' });
              setCurrentRoom(null);
            }}
            onOpenFlashcards={() => {
              sendWs({ type: 'room:leave' });
              setCurrentRoom(null);
              setProfileSubTab('flashcards');
              setActiveTab('profile');
              void refreshPersonalData();
            }}
          />
        ) : activeTab === 'lobby' ? (
          <LobbyHub
            user={user}
            publicRooms={publicRooms}
            currentRoom={currentRoom}
            onlineCount={onlineCount}
            roomError={roomError}
            presetLevel={nyuumonPreset?.level}
            presetSoundFilter={nyuumonPreset?.soundFilter}
            presetNonce={nyuumonPreset?.nonce}
            onCreateRoom={(options: {
              jlptLevel: ArenaLevel;
              kanaSoundFilter?: KanaSoundFilter;
              questionCount: number;
              questionFocus: QuestionFocus;
              isPrivate: boolean;
            }) => {
              setRoomError(null);
              sendWs({ type: 'room:create', ...options });
            }}
            onJoinRoom={(code) => {
              setRoomError(null);
              sendWs({ type: 'room:join', code });
            }}
            onLeaveRoom={() => {
              sendWs({ type: 'room:leave' });
            }}
            onStartDuel={(withBotSparring) => {
              sendWs({ type: 'room:start', withBotSparring });
            }}
            onRefreshLobby={() => {
              sendWs({ type: 'lobby:refresh' });
            }}
            onGoToQuiz={() => setActiveTab('quiz')}
            onGoToLearn={() => setActiveTab('learn')}
          />
        ) : activeTab === 'learn' ? (
          <NyuumonLearnView
            userEmail={user.email}
            onGoToQuiz={(level, soundFilter) => {
              setNyuumonPreset({ level, soundFilter, nonce: Date.now() });
              setActiveTab('quiz');
            }}
            onGoToLobby={(level, soundFilter) => {
              setNyuumonPreset({ level, soundFilter, nonce: Date.now() });
              setActiveTab('lobby');
            }}
          />
        ) : activeTab === 'quiz' ? (
          <QuizMode
            defaultJlptLevel={user.jlptLevel}
            presetLevel={nyuumonPreset?.level}
            presetSoundFilter={nyuumonPreset?.soundFilter}
            presetNonce={nyuumonPreset?.nonce}
            showFurigana={showFurigana}
            onToggleFurigana={toggleFurigana}
            onUserUpdated={(updatedUser) => {
              setUser(updatedUser);
              void refreshPersonalData();
            }}
            onGoToFlashcards={() => {
              void refreshPersonalData();
              setProfileSubTab('flashcards');
              setActiveTab('profile');
            }}
            onGoToLearn={() => setActiveTab('learn')}
          />
        ) : activeTab === 'guild' ? (
          <GuildView
            user={user}
            onlineCount={onlineCount}
            onInspectGuildProgress={(guildId) => {
              setTeacherGuildFilterId(guildId);
              setActiveTab('teacher');
            }}
          />
        ) : activeTab === 'leaderboard' ? (
          <LeaderboardView currentUserId={user.id} userJlptLevel={user.jlptLevel} />
        ) : activeTab === 'profile' ? (
          <ProfileHub
            user={user}
            myMatches={myMatches}
            myKotoba={myKotoba}
            subTab={profileSubTab}
            onSubTabChange={setProfileSubTab}
            onUserUpdated={(updatedUser) => {
              setUser(updatedUser);
            }}
            onKotobaUpdated={handleKotobaUpdated}
          />
        ) : (
          <HistoryAndTeacherView
            user={user}
            myMatches={myMatches}
            myKotobaCount={myKotoba.length}
            mode="teacher_panel"
            onlineCount={onlineCount}
            initialGuildFilterId={teacherGuildFilterId}
            onGoToGuilds={() => setActiveTab('guild')}
          />
        )}
      </main>
    </div>
  );
}
