import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Bot,
  Check,
  Copy,
  DoorOpen,
  Globe,
  Link as LinkIcon,
  Lock,
  Plus,
  RefreshCw,
  Swords,
  Users,
} from 'lucide-react';
import {
  JLPT_LEVELS,
  KANA_LEVELS,
  KANA_SOUND_GROUPS,
  KANA_SOUND_LABELS,
  clampQuestionCount,
  formatArenaLevelLabel,
  isKanaLevel,
} from '../shared/gameRules.ts';
import type {
  ArenaLevel,
  DuelRoomState,
  DuelRoomSummary,
  KanaLevel,
  KanaSoundFilter,
  QuestionFocus,
  UserProfile,
} from '../shared/types.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface LobbyHubProps {
  user: UserProfile;
  publicRooms: DuelRoomSummary[];
  currentRoom: DuelRoomState | null;
  onlineCount: number;
  roomError: string | null;
  presetLevel?: ArenaLevel;
  presetSoundFilter?: KanaSoundFilter;
  presetNonce?: number;
  onCreateRoom: (options: {
    jlptLevel: ArenaLevel;
    kanaSoundFilter?: KanaSoundFilter;
    questionCount: number;
    questionFocus: QuestionFocus;
    isPrivate: boolean;
  }) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onStartDuel: (withBotSparring: boolean) => void;
  onRefreshLobby: () => void;
  onGoToQuiz: () => void;
  onGoToLearn?: () => void;
}

const KANA_BUTTON_LABELS: Record<KanaLevel, { title: string; sub: string }> = {
  HIRAGANA: { title: 'ひらがな', sub: 'Hiragana' },
  KATAKANA: { title: 'カタカナ', sub: 'Katakana' },
  KANA: { title: 'あ / ア', sub: 'Kana Campur' },
};

const KANA_SOUND_FILTER_LIST: KanaSoundFilter[] = ['all', ...KANA_SOUND_GROUPS];

export function LobbyHub({
  user,
  publicRooms,
  currentRoom,
  onlineCount,
  roomError,
  presetLevel,
  presetSoundFilter,
  presetNonce,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartDuel,
  onRefreshLobby,
  onGoToQuiz,
  onGoToLearn,
}: LobbyHubProps) {
  const [jlptLevel, setJlptLevel] = useState<ArenaLevel>(presetLevel ?? user.jlptLevel ?? 'N5');
  const [kanaSoundFilter, setKanaSoundFilter] = useState<KanaSoundFilter>(
    presetSoundFilter ?? 'all'
  );
  const isKanaSelected = isKanaLevel(jlptLevel);

  useEffect(() => {
    if (!presetNonce || !presetLevel) return;
    setJlptLevel(presetLevel);
    if (presetSoundFilter) setKanaSoundFilter(presetSoundFilter);
  }, [presetNonce, presetLevel, presetSoundFilter]);
  const [countMode, setCountMode] = useState<'5' | '10' | 'custom'>('5');
  const [customCountInput, setCustomCountInput] = useState('15');
  const [questionFocus, setQuestionFocus] = useState<QuestionFocus>('mixed');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const effectiveQuestionCount =
    countMode === '5' ? 5 : countMode === '10' ? 10 : clampQuestionCount(Number(customCountInput), 15);
  const parsedCustomRaw = Number(customCountInput);
  const customOutOfRange =
    countMode === 'custom' &&
    (customCountInput.trim() === '' ||
      Number.isNaN(parsedCustomRaw) ||
      parsedCustomRaw < 1 ||
      parsedCustomRaw > 25);

  function handleJoinSubmit(e: FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase());
  }

  function handleCopy(type: 'code' | 'link', roomCode: string) {
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
    const text = type === 'code' ? roomCode : shareUrl;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedType(type);
    setTimeout(() => setCopiedType(null), 2000);
  }

  // ==================== WAITING ROOM VIEW ====================
  if (currentRoom && currentRoom.status === 'waiting') {
    const isHost = currentRoom.hostUserId === user.id;
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${currentRoom.code}`;

    return (
      <section className="pixel-card p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b-2 border-dashed border-[#fed7aa] pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#7c5840]">
              {currentRoom.isPrivate ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#c2410c]" />
                  <span>Room Battle Privat</span>
                </>
              ) : (
                <>
                  <Globe className="w-3.5 h-3.5 text-[#ea580c]" />
                  <span>Room Battle Publik (Tampil di Lobby)</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>{formatArenaLevelLabel(currentRoom.jlptLevel, currentRoom.kanaSoundFilter)}</span>
              <span aria-hidden="true">·</span>
              <span>{currentRoom.questionCount} Soal</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#2a180d] mt-1">
              Menunggu Penantang Masuk
            </h2>
          </div>

          <button
            type="button"
            onClick={onLeaveRoom}
            className="pixel-btn bg-white text-[#dc2626] text-xs font-bold py-2 px-4 flex items-center gap-1.5 self-start cursor-pointer"
          >
            <DoorOpen className="w-4 h-4" />
            <span>Keluar Room</span>
          </button>
        </div>

        {/* Invite code + shareable link */}
        <div className="pixel-card-soft p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5">
              <span className="text-xs font-bold text-[#7c5840] block mb-1">Kode Room Unik</span>
              <div className="flex items-center gap-2">
                <span
                  data-testid="active-room-code"
                  className="font-mono-tabular text-2xl font-extrabold tracking-widest bg-white border-2 border-[#3b2314] px-4 py-1.5 rounded-[6px] text-[#2a180d]"
                >
                  {currentRoom.code}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy('code', currentRoom.code)}
                  className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-2 px-3 flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16a34a]" />
                      <span>Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Kode</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="md:col-span-7">
              <span className="text-xs font-bold text-[#7c5840] block mb-1">
                Tautan Undangan Teman
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Tautan undangan room"
                  className="w-full text-xs font-mono-tabular bg-white border-2 border-[#fed7aa] rounded-[6px] px-3 py-2 text-[#3b2314]"
                />
                <button
                  type="button"
                  onClick={() => handleCopy('link', currentRoom.code)}
                  className="pixel-btn bg-[#ffedd5] text-[#9a3412] text-xs font-bold py-2 px-3 flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {copiedType === 'link' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#16a34a]" />
                      <span>Link Tersalin</span>
                    </>
                  ) : (
                    <>
                      <LinkIcon className="w-3.5 h-3.5" />
                      <span>Salin Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

        {/* Connected players */}
        <div>
          <h3 className="text-sm font-bold text-[#3b2314] mb-3 flex items-center gap-2">
            <Users className="w-4 h-4 text-[#ea580c]" />
            <span>Pemain di Room ({currentRoom.players.length}/4)</span>
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {currentRoom.players.map((p) => (
              <div
                key={p.userId}
                className="bg-white border-2 border-[#3b2314] rounded-[6px] p-3 flex items-center gap-3"
              >
                <PixelSprite config={p.avatarConfig} size={52} />
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#2a180d] truncate">{p.name}</div>
                  <div className="text-xs text-[#7c5840] font-mono-tabular">
                    JLPT {p.jlptLevel} · MMR {p.rating}
                  </div>
                  <div className="text-[11px] font-semibold text-[#ea580c] mt-0.5">
                    {p.userId === currentRoom.hostUserId ? 'Host Room' : 'Siap Battle'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {roomError && (
          <div
            role="alert"
            className="p-3 text-xs font-medium bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[6px]"
          >
            {roomError}
          </div>
        )}

        {/* Start actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          <p className="text-xs text-[#7c5840]">
            Aturan battle: Skor murni berdasarkan ketepatan & kecepatan menjawab (tanpa poin ganda).
          </p>
          {isHost ? (
            <div className="flex flex-wrap items-center gap-3">
              {currentRoom.players.length >= 2 ? (
                <button
                  type="button"
                  data-testid="start-duel-btn"
                  onClick={() => onStartDuel(false)}
                  className="pixel-btn bg-[#c2410c] text-white font-display font-bold text-sm py-2.5 px-5 flex items-center gap-2 cursor-pointer"
                >
                  <Swords className="w-4 h-4" />
                  <span>Mulai Battle Sekarang</span>
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="start-sparring-btn"
                  onClick={() => onStartDuel(true)}
                  className="pixel-btn bg-[#ea580c] text-white font-display font-bold text-sm py-2.5 px-5 flex items-center gap-2 cursor-pointer"
                >
                  <Bot className="w-4 h-4" />
                  <span>Mulai Battle (vs Bot Sparring)</span>
                </button>
              )}
            </div>
          ) : (
            <span className="text-sm font-semibold text-[#ea580c]">
              Menunggu host memulai battle...
            </span>
          )}
        </div>
      </section>
    );
  }

  // ==================== LOBBY HUB VIEW ====================
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Create Room Column */}
      <section className="lg:col-span-5 pixel-card p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="font-display text-xl font-extrabold text-[#2a180d]">
            Buat Room Battle
          </h2>
          <p className="text-xs text-[#7c5840] mt-1">
            Pilih level JLPT N5–N1 atau mode dasar 入門 (Hiragana &amp; Katakana), atur jumlah soal (maks. 25).
          </p>
        </div>

        <div className="space-y-3">
          <div>
            <span className="block text-xs font-bold text-[#3b2314] mb-1.5">Level JLPT</span>
            <div className="grid grid-cols-5 gap-1.5">
              {JLPT_LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setJlptLevel(lvl)}
                  className={`py-2 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
                    jlptLevel === lvl
                      ? 'bg-[#ea580c] border-[#3b2314] text-white'
                      : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="pixel-card-soft p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#9a3412]">
                入門 · Dasar Huruf (Non-JLPT)
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold text-[#7c5840]">
                  208 Huruf &amp; Bunyi
                </span>
                {onGoToLearn && (
                  <button
                    type="button"
                    data-testid="lobby-go-learn-btn"
                    onClick={onGoToLearn}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold rounded-[4px] border border-[#3b2314] bg-white text-[#9a3412] hover:bg-[#fff7ed] cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3 h-3" />
                    <span>Belajar dulu</span>
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {KANA_LEVELS.map((lvl) => {
                const label = KANA_BUTTON_LABELS[lvl];
                const active = jlptLevel === lvl;
                return (
                  <button
                    key={lvl}
                    type="button"
                    data-testid={`lobby-level-${lvl.toLowerCase()}`}
                    onClick={() => setJlptLevel(lvl)}
                    className={`py-1.5 px-2 rounded-[6px] border-2 text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#c2410c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                    }`}
                  >
                    <div className="font-jp text-xs font-black leading-tight">{label.title}</div>
                    <div className="text-[10px] font-bold leading-tight mt-0.5">{label.sub}</div>
                  </button>
                );
              })}
            </div>

            {isKanaSelected && (
              <div className="border-t border-dashed border-[#fed7aa] pt-2.5 space-y-1.5">
                <span className="block text-[11px] font-bold text-[#3b2314]">
                  Jenis Bunyi Kana
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {KANA_SOUND_FILTER_LIST.map((sf) => {
                    const active = kanaSoundFilter === sf;
                    return (
                      <button
                        key={sf}
                        type="button"
                        data-testid={`lobby-sound-${sf}`}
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
                <p className="text-[10px] text-[#7c5840]">
                  {KANA_SOUND_LABELS[kanaSoundFilter].desc}
                  {kanaSoundFilter === 'handakuon' && jlptLevel !== 'KANA'
                    ? ' (tersedia 5 soal unik per skrip)'
                    : ''}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <span className="block text-xs font-bold text-[#3b2314] mb-1.5">
              Jumlah Soal Battle (Maks. 25 Soal)
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setCountMode('5')}
                className={`py-2 px-2 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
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
                className={`py-2 px-2 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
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
                className={`py-2 px-2 text-xs font-bold rounded-[6px] border-2 cursor-pointer ${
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
                <label htmlFor="battle-custom-qcount" className="text-xs font-semibold text-[#7c5840] shrink-0">
                  Isi jumlah soal:
                </label>
                <input
                  id="battle-custom-qcount"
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
            <label htmlFor="room-qfocus" className="block text-xs font-bold text-[#3b2314] mb-1">
              Tipe Tantangan
            </label>
            <select
              id="room-qfocus"
              value={questionFocus}
              onChange={(e) => setQuestionFocus(e.target.value as QuestionFocus)}
              className="w-full px-3 py-2 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
            >
              {isKanaSelected ? (
                <>
                  <option value="mixed">Campuran (Baca Romaji & Tebak Huruf)</option>
                  <option value="reading">Cara Baca (Huruf Kana → Romaji)</option>
                  <option value="meaning">Tebak Huruf (Romaji → Huruf Kana)</option>
                </>
              ) : (
                <>
                  <option value="mixed">Campuran (Baca/Arti)</option>
                  <option value="reading">Cara Baca (Hiragana)</option>
                  <option value="meaning">Arti Kosakata</option>
                </>
              )}
            </select>
          </div>
        </div>

        <div>
          <span className="block text-xs font-bold text-[#3b2314] mb-1.5">Visibilitas Room</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setIsPrivate(false)}
              className={`py-2 px-3 text-xs font-bold rounded-[6px] border-2 flex items-center justify-center gap-1.5 cursor-pointer ${
                !isPrivate
                  ? 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                  : 'bg-white border-[#fed7aa] text-[#7c5840]'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Publik (Lobby)</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPrivate(true)}
              className={`py-2 px-3 text-xs font-bold rounded-[6px] border-2 flex items-center justify-center gap-1.5 cursor-pointer ${
                isPrivate
                  ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                  : 'bg-white border-[#fed7aa] text-[#7c5840]'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Privat (Kode & Link)</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          data-testid="create-room-btn"
          disabled={customOutOfRange}
          onClick={() =>
            onCreateRoom({
              jlptLevel,
              ...(isKanaSelected ? { kanaSoundFilter } : {}),
              questionCount: effectiveQuestionCount,
              questionFocus,
              isPrivate,
            })
          }
          className="w-full pixel-btn bg-[#c2410c] text-white font-display font-bold py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>
            {isPrivate
              ? `Buat Room Privat (${effectiveQuestionCount} Soal)`
              : `Buat Room Publik (${effectiveQuestionCount} Soal)`}
          </span>
        </button>

        <div className="border-t-2 border-dashed border-[#fed7aa] pt-4 flex items-center justify-between gap-2">
          <span className="text-xs text-[#7c5840]">Ingin latihan mandiri?</span>
          <button
            type="button"
            onClick={onGoToQuiz}
            className="text-xs font-bold text-[#c2410c] hover:underline cursor-pointer"
          >
            Buka Kuis Pilihan Ganda
          </button>
        </div>
      </section>

      {/* Right Column: Join by Code + Public Lobby Rooms */}
      <section className="lg:col-span-7 space-y-6">
        <div className="pixel-card p-5">
          <h2 className="font-display text-lg font-extrabold text-[#2a180d] mb-2">
            Gabung Room dengan Kode
          </h2>
          <form onSubmit={handleJoinSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="Masukkan kode room (misal: KJN482)"
              maxLength={10}
              aria-label="Kode Room"
              className="flex-1 px-3 py-2.5 text-sm font-mono-tabular uppercase bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
            />
            <button
              type="submit"
              className="pixel-btn bg-[#ea580c] text-white font-display font-bold py-2.5 px-5 text-sm whitespace-nowrap cursor-pointer"
            >
              Masuk Room
            </button>
          </form>
          {roomError && (
            <div
              role="alert"
              className="mt-3 p-2.5 text-xs font-medium bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[6px]"
            >
              {roomError}
            </div>
          )}
        </div>

        <div className="pixel-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-lg font-extrabold text-[#2a180d]">
                Lobby Room Publik Tersedia
              </h2>
              <p className="text-xs text-[#7c5840]">
                Pilih room yang masih menunggu lawan untuk langsung bertanding.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span
                data-testid="lobby-online-count"
                className="px-2.5 py-1 rounded-[6px] border-2 font-mono-tabular text-xs font-bold flex items-center gap-1.5 border-[#16a34a] bg-[#dcfce7] text-[#166534]"
              >
                <span className="w-2 h-2 rounded-full bg-[#16a34a]" aria-hidden="true" />
                <span>{onlineCount} Player Online</span>
              </span>
              <button
                type="button"
                onClick={onRefreshLobby}
                aria-label="Segarkan daftar room lobby"
                className="pixel-btn bg-white text-[#3b2314] p-2 cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {publicRooms.length === 0 ? (
            <div className="pixel-card-soft p-6 text-center">
              <p className="text-sm font-semibold text-[#3b2314]">
                Belum ada room publik yang menunggu saat ini.
              </p>
              <p className="text-xs text-[#7c5840] mt-1">
                Buat room baru di sebelah kiri—kamu juga bisa langsung battle lawan Bot Sparring!
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {publicRooms.map((r) => (
                <div
                  key={r.code}
                  className="bg-[#fffaf5] border-2 border-[#3b2314] rounded-[6px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-[#2a180d]">{r.hostName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-xs font-bold text-[#ea580c]">
                        {formatArenaLevelLabel(r.jlptLevel, r.kanaSoundFilter)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tabular text-xs text-[#7c5840]">
                        {r.questionCount} Soal
                      </span>
                    </div>
                    <div className="text-xs text-[#7c5840] mt-0.5 font-mono-tabular">
                      Kode: {r.code} · Pemain: {r.playerCount}/{r.maxPlayers}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJoinRoom(r.code)}
                    className="pixel-btn bg-[#c2410c] text-white text-xs font-bold py-2 px-4 cursor-pointer whitespace-nowrap"
                  >
                    Gabung Battle
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
