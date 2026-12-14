import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  Eye,
  History,
  Shield,
  ShieldAlert,
  ShieldCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  calculateAccuracyPct,
  formatArenaLevelLabel,
  formatResponseSeconds,
} from '../shared/gameRules.ts';
import type {
  GameMasterRequest,
  GameMasterSummary,
  GuildDetail,
  KotobaStat,
  MatchRecord,
  TeacherStudentOverview,
  UserProfile,
} from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { FlashcardDeck } from './FlashcardDeck.tsx';
import { PixelSprite } from './PixelSprite.tsx';

interface HistoryAndTeacherViewProps {
  user: UserProfile;
  myMatches: MatchRecord[];
  myKotobaCount: number;
  mode: 'student_history' | 'teacher_panel';
  onlineCount?: number;
  initialGuildFilterId?: string;
  onGoToGuilds?: () => void;
}

export function HistoryAndTeacherView({
  user,
  myMatches,
  myKotobaCount,
  mode,
  onlineCount = 0,
  initialGuildFilterId,
  onGoToGuilds,
}: HistoryAndTeacherViewProps) {
  const [students, setStudents] = useState<TeacherStudentOverview[]>([]);
  const [allMatches, setAllMatches] = useState<MatchRecord[]>([]);
  const [guilds, setGuilds] = useState<GuildDetail[]>([]);
  const [guildFilterId, setGuildFilterId] = useState<string>(initialGuildFilterId || '');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [studentDetail, setStudentDetail] = useState<{
    student: UserProfile;
    matches: MatchRecord[];
    kotoba: KotobaStat[];
  } | null>(null);

  // Grand Game Master state
  const [panelTab, setPanelTab] = useState<'progress' | 'grand_gm'>('progress');
  const [pendingRequests, setPendingRequests] = useState<GameMasterRequest[]>([]);
  const [gameMasters, setGameMasters] = useState<GameMasterSummary[]>([]);
  const [confirmRemoveGmId, setConfirmRemoveGmId] = useState<string | null>(null);
  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null);
  const [gmNotice, setGmNotice] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialGuildFilterId !== undefined) {
      setGuildFilterId(initialGuildFilterId);
    }
  }, [initialGuildFilterId]);

  const loadTeacherData = useCallback(async () => {
    if (mode !== 'teacher_panel' || (user.role !== 'teacher' && !user.isGrandMaster)) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTeacherOverview(guildFilterId || undefined);
      setStudents(res.students);
      setAllMatches(res.allMatches);
      setGuilds(res.guilds);
      if (res.students.length > 0) {
        setSelectedStudentId((prev) =>
          prev && res.students.some((s) => s.student.id === prev) ? prev : res.students[0].student.id
        );
      } else {
        setSelectedStudentId(null);
        setStudentDetail(null);
      }

      if (user.isGrandMaster) {
        const gmRes = await api.getGrandMasterPanel();
        setPendingRequests(gmRes.pendingRequests);
        setGameMasters(gmRes.gameMasters);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data Game Master.');
    } finally {
      setLoading(false);
    }
  }, [mode, user.role, user.isGrandMaster, guildFilterId]);

  useEffect(() => {
    void loadTeacherData();
  }, [loadTeacherData]);

  useEffect(() => {
    if (
      mode !== 'teacher_panel' ||
      (user.role !== 'teacher' && !user.isGrandMaster) ||
      !selectedStudentId
    ) {
      return;
    }
    api
      .getTeacherStudentDetail(selectedStudentId)
      .then((res) => setStudentDetail(res))
      .catch(() => setStudentDetail(null));
  }, [mode, user.role, user.isGrandMaster, selectedStudentId]);

  async function handleApproveRequest(req: GameMasterRequest) {
    setError(null);
    setGmNotice(null);
    try {
      await api.approveGameMasterRequest(req.id);
      setGmNotice(`${req.email} telah di-ACC menjadi Game Master.`);
      await loadTeacherData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyetujui permintaan.');
    }
  }

  async function handleRejectRequest(req: GameMasterRequest) {
    setError(null);
    setGmNotice(null);
    try {
      await api.rejectGameMasterRequest(req.id);
      setGmNotice(`Permintaan ${req.email} telah ditolak.`);
      await loadTeacherData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menolak permintaan.');
    }
  }

  async function handleRemoveGameMaster(gm: GameMasterSummary) {
    setError(null);
    setGmNotice(null);
    try {
      await api.removeGameMaster(gm.id);
      setConfirmRemoveGmId(null);
      setGmNotice(`${gm.name} (${gm.email}) telah dicopot dari peran Game Master.`);
      await loadTeacherData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencopot Game Master.');
    }
  }

  function handleCopyCode(req: GameMasterRequest) {
    navigator.clipboard?.writeText(req.code).catch(() => {});
    setCopiedCodeId(req.id);
    setTimeout(() => setCopiedCodeId(null), 2000);
  }

  // ==================== STUDENT PERSONAL HISTORY ====================
  if (mode === 'student_history') {
    const myAcc = calculateAccuracyPct(user.totalCorrect, user.totalAnswered);

    return (
      <div className="space-y-6">
        <section className="pixel-card p-5 sm:p-6">
          <h2 className="font-display text-xl font-extrabold text-[#2a180d] flex items-center gap-2">
            <History className="w-5 h-5 text-[#ea580c]" />
            <span>Riwayat Bermain Pribadi — {user.name}</span>
          </h2>
          <p className="text-xs text-[#7c5840] mt-1">
            Statistik akurasi, rata-rata kecepatan respon, dan riwayat battle/kuis milik akun kamu
            sendiri.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            <div className="pixel-card-soft p-3">
              <div className="text-xs text-[#7c5840]">Akurasi Total</div>
              <div className="font-mono-tabular text-xl font-extrabold text-[#16a34a]">
                {myAcc}%
              </div>
            </div>
            <div className="pixel-card-soft p-3">
              <div className="text-xs text-[#7c5840]">Rata-rata Kecepatan Respon</div>
              <div className="font-mono-tabular text-xl font-extrabold text-[#ea580c]">
                {formatResponseSeconds(user.avgResponseMs)}
              </div>
            </div>
            <div className="pixel-card-soft p-3">
              <div className="text-xs text-[#7c5840]">Battle / Kuis</div>
              <div className="font-mono-tabular text-xl font-extrabold text-[#2a180d]">
                {user.duelsPlayed} / {user.quizzesPlayed}
              </div>
            </div>
            <div className="pixel-card-soft p-3">
              <div className="text-xs text-[#7c5840]">Kotoba Tercatat</div>
              <div className="font-mono-tabular text-xl font-extrabold text-[#c2410c]">
                {myKotobaCount}
              </div>
            </div>
          </div>
        </section>

        <section className="pixel-card p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-extrabold text-[#2a180d]">
            Riwayat Pertandingan & Kuis Terbaru
          </h3>
          {myMatches.length === 0 ? (
            <p className="text-sm text-[#7c5840]">
              Belum ada riwayat pertandingan. Mulai battle atau kuis pilihan ganda pertamamu!
            </p>
          ) : (
            <div className="space-y-2.5">
              {myMatches.map((m) => {
                const me = m.players.find((p) => p.userId === user.id);
                return (
                  <div
                    key={m.id}
                    className="bg-[#fffaf5] border-2 border-[#fed7aa] rounded-[6px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold text-sm text-[#2a180d]">
                        {m.mode === 'duel'
                          ? `Battle ${m.isPrivate ? '(Privat)' : '(Publik)'}`
                          : 'Kuis Pilihan Ganda'}{' '}
                        · {formatArenaLevelLabel(m.jlptLevel, m.kanaSoundFilter)}
                      </div>
                      <div className="text-xs text-[#7c5840] font-mono-tabular">
                        {new Date(m.createdAt).toLocaleString('id-ID')}
                        {m.roomCode ? ` · Room ${m.roomCode}` : ''}
                      </div>
                    </div>
                    {me && (
                      <div className="text-right font-mono-tabular">
                        <div className="text-sm font-extrabold text-[#2a180d]">
                          {me.score} pts · {me.accuracyPct}% ({formatResponseSeconds(me.avgResponseMs)})
                        </div>
                        <div
                          className={`text-xs font-bold ${
                            me.isWinner ? 'text-[#c2410c]' : 'text-[#7c5840]'
                          }`}
                        >
                          {m.mode === 'duel'
                            ? me.isWinner
                              ? 'Menang'
                              : 'Selesai'
                            : 'Latihan Selesai'}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    );
  }

  // ==================== GAME MASTER / GRAND GAME MASTER PANEL ====================
  if (user.role !== 'teacher' && !user.isGrandMaster) {
    return (
      <section className="pixel-card p-8 text-center space-y-2">
        <ShieldAlert className="w-8 h-8 mx-auto text-[#dc2626]" />
        <h2 className="font-display text-lg font-extrabold text-[#2a180d]">
          Akses Dibatasi untuk Game Master
        </h2>
        <p className="text-sm text-[#7c5840]">
          Akun Player hanya dapat melihat riwayat bermain dan progres belajar milik sendiri.
        </p>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="pixel-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold text-[#2a180d] flex items-center gap-2">
              {user.isGrandMaster ? (
                <Crown className="w-6 h-6 text-[#ea580c]" />
              ) : (
                <ShieldCheck className="w-6 h-6 text-[#ea580c]" />
              )}
              <span>{user.isGrandMaster ? 'Panel Grand Game Master' : 'Panel Game Master'}</span>
            </h2>
            <p className="text-xs text-[#7c5840] mt-0.5">
              {user.isGrandMaster
                ? 'Kelola persetujuan & daftar Game Master aktif serta pantau progres member seluruh guild.'
                : 'Pantau progres, akurasi, kecepatan respon, dan kotoba member di dalam guild milikmu.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded-[6px] border-2 border-[#16a34a] bg-[#dcfce7] text-[#166534] font-mono-tabular text-xs font-bold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#16a34a]" aria-hidden="true" />
              <span>{onlineCount} Player Online</span>
            </span>
            <span className="font-mono-tabular text-xs font-bold text-[#3b2314] px-2.5 py-1 rounded-[6px] border-2 border-[#fed7aa] bg-[#fff7ed]">
              {students.length} Player · {allMatches.length} Sesi
            </span>
          </div>
        </div>

        {/* Grand GM Sub-Tabs + Guild Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t-2 border-dashed border-[#fed7aa] pt-3">
          {user.isGrandMaster ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPanelTab('progress')}
                className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer flex items-center gap-1.5 ${
                  panelTab === 'progress'
                    ? 'bg-[#ea580c] border-[#3b2314] text-white'
                    : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Progress Player & Guild</span>
              </button>
              <button
                type="button"
                onClick={() => setPanelTab('grand_gm')}
                className={`px-3 py-1.5 text-xs font-bold rounded-[6px] border-2 cursor-pointer flex items-center gap-1.5 ${
                  panelTab === 'grand_gm'
                    ? 'bg-[#c2410c] border-[#3b2314] text-white'
                    : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                <span>
                  Kelola Game Master
                  {pendingRequests.length > 0 ? ` (${pendingRequests.length} Pending)` : ''}
                </span>
              </button>
            </div>
          ) : (
            <div className="text-xs font-bold text-[#3b2314] flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[#ea580c]" />
              <span>Filter Guild Kamu</span>
            </div>
          )}

          {panelTab === 'progress' && (
            <div className="flex items-center gap-2">
              <label htmlFor="gm-guild-filter" className="text-xs font-semibold text-[#7c5840]">
                Guild:
              </label>
              <select
                id="gm-guild-filter"
                value={guildFilterId}
                onChange={(e) => setGuildFilterId(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
              >
                <option value="">
                  {user.isGrandMaster ? 'Semua Player' : 'Semua Member Guild Saya'}
                </option>
                {guilds.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.members.length} member)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 text-xs font-semibold bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[6px]"
          >
            {error}
          </div>
        )}
        {gmNotice && (
          <div className="p-3 text-xs font-semibold bg-[#dcfce7] border-2 border-[#16a34a] text-[#166534] rounded-[6px]">
            {gmNotice}
          </div>
        )}
      </section>

      {loading ? (
        <div className="pixel-card p-8 text-center text-sm text-[#7c5840]">
          Memuat data Game Master...
        </div>
      ) : user.isGrandMaster && panelTab === 'grand_gm' ? (
        <div className="space-y-6">
          {/* Pending Game Master Verification Requests */}
          <section className="pixel-card p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#2a180d]">
                Permintaan Verifikasi Game Master ({pendingRequests.length})
              </h3>
              <p className="text-xs text-[#7c5840] mt-0.5">
                Calon Game Master yang mengajukan akses muncul di sini beserta kode verifikasi
                masing-masing. Kamu bisa ACC langsung atau bagikan kode verifikasinya.
              </p>
            </div>

            {pendingRequests.length === 0 ? (
              <div className="pixel-card-soft p-5 text-center text-xs text-[#7c5840]">
                Belum ada permintaan verifikasi Game Master yang menunggu persetujuan.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="bg-[#fffaf5] border-2 border-[#fed7aa] rounded-[6px] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-sm text-[#2a180d]">
                        {req.name ? `${req.name} · ` : ''}
                        <span className="font-mono-tabular">{req.email}</span>
                      </div>
                      <div className="text-xs text-[#7c5840] mt-1 flex flex-wrap items-center gap-2">
                        <span>Kode Verifikasi:</span>
                        <span className="font-mono-tabular font-extrabold text-[#c2410c] bg-[#ffedd5] border border-[#ea580c] px-2 py-0.5 rounded-[4px]">
                          {req.code}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(req)}
                          className="text-xs font-bold text-[#3b2314] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCodeId === req.id ? (
                            <Check className="w-3 h-3 text-[#16a34a]" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{copiedCodeId === req.id ? 'Tersalin' : 'Salin Kode'}</span>
                        </button>
                        <span>· {new Date(req.createdAt).toLocaleString('id-ID')}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleApproveRequest(req)}
                        className="pixel-btn bg-[#16a34a] text-white text-xs font-bold py-2 px-3.5 flex items-center gap-1 cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>ACC Game Master</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRejectRequest(req)}
                        className="pixel-btn bg-white text-[#dc2626] text-xs font-bold py-2 px-3 flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Tolak</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Active Game Masters List */}
          <section className="pixel-card p-5 sm:p-6 space-y-4">
            <div>
              <h3 className="font-display text-lg font-extrabold text-[#2a180d]">
                Daftar Game Master Terdaftar ({gameMasters.length})
              </h3>
              <p className="text-xs text-[#7c5840] mt-0.5">
                Lihat nama, email, jumlah guild, dan copot status Game Master jika akun tersebut
                sudah tidak aktif.
              </p>
            </div>

            <div className="space-y-2.5">
              {gameMasters.map((gm) => (
                <div
                  key={gm.id}
                  className="bg-[#fffaf5] border-2 border-[#fed7aa] rounded-[6px] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PixelSprite config={gm.avatarConfig} size={44} />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            gm.isOnline ? 'bg-[#16a34a]' : 'bg-[#d6d3d1]'
                          }`}
                        />
                        <span className="font-bold text-sm text-[#2a180d] truncate">
                          {gm.name}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-[4px] border ${
                            gm.isGrandMaster
                              ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                              : 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                          }`}
                        >
                          {gm.isGrandMaster ? 'Grand Game Master' : 'Game Master'}
                        </span>
                      </div>
                      <div className="text-xs font-mono-tabular text-[#7c5840] truncate mt-0.5">
                        {gm.email} · {gm.guildCount} Guild · {gm.memberCount} Member ·{' '}
                        {gm.isOnline ? 'Online' : 'Offline'}
                      </div>
                    </div>
                  </div>

                  {!gm.isGrandMaster && (
                    <div className="shrink-0">
                      {confirmRemoveGmId === gm.id ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleRemoveGameMaster(gm)}
                            className="pixel-btn bg-[#dc2626] text-white text-xs font-bold py-1.5 px-3 cursor-pointer"
                          >
                            Konfirmasi Remove
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveGmId(null)}
                            className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-1.5 px-2.5 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveGmId(gm.id)}
                          className="pixel-btn bg-white text-[#dc2626] text-xs font-bold py-1.5 px-3 flex items-center gap-1.5 cursor-pointer"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Remove Game Master</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : students.length === 0 ? (
        <section className="pixel-card p-8 text-center space-y-3">
          <Users className="w-8 h-8 mx-auto text-[#ea580c]" />
          <h3 className="font-display text-lg font-extrabold text-[#2a180d]">
            Belum Ada Member di Guild Kamu
          </h3>
          <p className="text-xs text-[#7c5840] max-w-md mx-auto">
            {user.isGrandMaster
              ? 'Belum ada player yang cocok dengan filter guild ini.'
              : 'Buat guild terlebih dahulu lalu tambahkan email player atau bagikan kode guild untuk memantau progres belajar mereka di sini.'}
          </p>
          {onGoToGuilds && (
            <button
              type="button"
              onClick={onGoToGuilds}
              className="pixel-btn bg-[#ea580c] text-white text-xs font-bold py-2 px-4 cursor-pointer"
            >
              Buka Menu Guild
            </button>
          )}
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Player List */}
          <section className="lg:col-span-4 pixel-card p-4 space-y-2.5">
            <h3 className="font-display text-sm font-extrabold text-[#3b2314] px-1">
              Daftar Player ({students.length})
            </h3>
            {students.map(({ student, kotobaCount, masteredCount, guildNames, isOnline }) => {
              const selected = selectedStudentId === student.id;
              const acc = calculateAccuracyPct(student.totalCorrect, student.totalAnswered);
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => setSelectedStudentId(student.id)}
                  className={`w-full p-3 rounded-[6px] border-2 text-left flex items-center justify-between gap-2 cursor-pointer ${
                    selected
                      ? 'bg-[#ffedd5] border-[#ea580c]'
                      : 'bg-white border-[#fed7aa] hover:border-[#3b2314]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <PixelSprite config={student.avatarConfig} size={40} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            isOnline ? 'bg-[#16a34a]' : 'bg-[#d6d3d1]'
                          }`}
                          title={isOnline ? 'Online' : 'Offline'}
                        />
                        <span className="font-bold text-sm text-[#2a180d] truncate">
                          {student.name}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#7c5840] font-mono-tabular">
                        Akurasi {acc}% · {formatResponseSeconds(student.avgResponseMs)} · Kotoba{' '}
                        {masteredCount}/{kotobaCount}
                      </div>
                      {guildNames.length > 0 && (
                        <div className="text-[10px] font-semibold text-[#c2410c] truncate mt-0.5">
                          {guildNames.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                  <Eye className="w-4 h-4 text-[#7c5840] shrink-0" />
                </button>
              );
            })}
          </section>

          {/* Student Detail Inspection */}
          <section className="lg:col-span-8 space-y-6">
            {studentDetail && (
              <>
                <div className="pixel-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <PixelSprite config={studentDetail.student.avatarConfig} size={56} />
                      <div>
                        <h3 className="font-display text-lg font-extrabold text-[#2a180d]">
                          {studentDetail.student.name}
                        </h3>
                        <p className="text-xs text-[#7c5840]">
                          {studentDetail.student.email} · JLPT {studentDetail.student.jlptLevel} ·
                          MMR {studentDetail.student.rating}
                        </p>
                      </div>
                    </div>
                    <div className="font-mono-tabular text-xs font-bold text-[#c2410c]">
                      Streak: {studentDetail.student.streak} hari (Rekor{' '}
                      {studentDetail.student.longestStreak} hari)
                    </div>
                  </div>

                  <h4 className="text-xs font-bold text-[#3b2314] uppercase">
                    Riwayat Battle & Kuis Player ({studentDetail.matches.length})
                  </h4>
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
                    {studentDetail.matches.map((m) => {
                      const p = m.players.find((pl) => pl.userId === studentDetail.student.id);
                      return (
                        <div
                          key={m.id}
                          className="bg-[#fffaf5] border border-[#fed7aa] rounded-[6px] p-3 flex items-center justify-between text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#2a180d]">
                              {m.mode === 'duel' ? 'Battle Arena' : 'Kuis Kosakata'} ·{' '}
                              {formatArenaLevelLabel(m.jlptLevel, m.kanaSoundFilter)}
                            </span>
                            <div className="text-[#7c5840] font-mono-tabular">
                              {new Date(m.createdAt).toLocaleString('id-ID')}
                            </div>
                          </div>
                          {p && (
                            <div className="text-right font-mono-tabular font-bold text-[#2a180d]">
                              {p.score} pts · {p.accuracyPct}% ·{' '}
                              {formatResponseSeconds(p.avgResponseMs)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Read-only flashcard preview of student's encountered kotoba */}
                <FlashcardDeck
                  kotoba={studentDetail.kotoba}
                  onKotobaUpdated={() => {}}
                  readOnly
                  ownerLabel={studentDetail.student.name}
                />
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

