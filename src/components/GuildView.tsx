import { useEffect, useState, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  DoorOpen,
  Link as LinkIcon,
  Plus,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type { GuildDetail, UserProfile } from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface GuildViewProps {
  user: UserProfile;
  onlineCount: number;
  onInspectGuildProgress?: (guildId: string) => void;
}

export function GuildView({ user, onlineCount, onInspectGuildProgress }: GuildViewProps) {
  const [guilds, setGuilds] = useState<GuildDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create guild state (Game Master / Grand Game Master)
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [creating, setCreating] = useState(false);

  // Join guild by code state
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);

  // Per-guild invite by email state
  const [inviteEmails, setInviteEmails] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isTeacher = user.role === 'teacher' || Boolean(user.isGrandMaster);

  async function loadGuilds() {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getGuilds();
      setGuilds(res.guilds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar guild.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadGuilds();
  }, [user.id]);

  async function handleCreateGuild(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!newName.trim()) {
      setError('Nama guild wajib diisi.');
      return;
    }
    setCreating(true);
    try {
      const res = await api.createGuild({ name: newName.trim(), description: newDesc.trim() });
      setGuilds((prev) => [res.guild, ...prev]);
      setNewName('');
      setNewDesc('');
      setNotice(`Guild "${res.guild.name}" berhasil dibuat dengan kode ${res.guild.code}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat guild.');
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinGuild(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      const res = await api.joinGuild(joinCode.trim().toUpperCase());
      setJoinCode('');
      await loadGuilds();
      setNotice(`Berhasil bergabung ke guild "${res.guild.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kode guild tidak ditemukan.');
    } finally {
      setJoining(false);
    }
  }

  async function handleAddMember(guildId: string, e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const email = (inviteEmails[guildId] || '').trim();
    if (!email || !email.includes('@')) {
      setError('Masukkan alamat email Google player yang valid.');
      return;
    }
    try {
      const res = await api.addGuildMember(guildId, email);
      setGuilds((prev) => prev.map((g) => (g.id === guildId ? res.guild : g)));
      setInviteEmails((prev) => ({ ...prev, [guildId]: '' }));
      setNotice(
        res.invitedPending
          ? `Undangan untuk ${email} dicatat. Player otomatis masuk guild saat login dengan email tersebut.`
          : `${email} berhasil ditambahkan ke guild.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menambahkan member.');
    }
  }

  async function handleRemoveMember(guildId: string, memberId: string) {
    setError(null);
    setNotice(null);
    try {
      const res = await api.removeGuildMember(guildId, memberId);
      if (memberId === user.id) {
        setGuilds((prev) => prev.filter((g) => g.id !== guildId));
        setNotice('Kamu telah keluar dari guild.');
      } else {
        setGuilds((prev) => prev.map((g) => (g.id === guildId ? res.guild : g)));
        setNotice('Member berhasil dikeluarkan dari guild.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengeluarkan member.');
    }
  }

  async function handleDeleteGuild(guildId: string) {
    setError(null);
    setNotice(null);
    try {
      await api.deleteGuild(guildId);
      setGuilds((prev) => prev.filter((g) => g.id !== guildId));
      setConfirmDeleteId(null);
      setNotice('Guild berhasil dihapus.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus guild.');
    }
  }

  function handleCopy(type: 'code' | 'link', guildCode: string) {
    const shareUrl = `${window.location.origin}${window.location.pathname}?guild=${guildCode}`;
    navigator.clipboard?.writeText(type === 'code' ? guildCode : shareUrl).catch(() => {});
    const key = `${type}-${guildCode}`;
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="pixel-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold text-[#2a180d] flex items-center gap-2">
            <Shield className="w-6 h-6 text-[#ea580c]" />
            <span>Guild & Kelas Kanji</span>
          </h2>
          <p className="text-xs text-[#7c5840] mt-0.5">
            {isTeacher
              ? 'Buat guild kelas, tambahkan member lewat email atau bagikan kode, lalu pantau progres member guild kamu.'
              : 'Gabung ke guild dari Game Master menggunakan kode atau link undangan untuk belajar bersama satu kelas.'}
          </p>
        </div>

        <div className="px-3 py-1.5 rounded-[6px] border-2 font-mono-tabular text-xs font-bold flex items-center gap-2 self-start sm:self-auto border-[#16a34a] bg-[#dcfce7] text-[#166534]">
          <span className="w-2 h-2 rounded-full bg-[#16a34a]" aria-hidden="true" />
          <span>{onlineCount} Player Online</span>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="p-3 text-xs font-semibold bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[6px]"
        >
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 text-xs font-semibold bg-[#dcfce7] border-2 border-[#16a34a] text-[#166534] rounded-[6px]">
          {notice}
        </div>
      )}

      {/* Actions Row: Join Guild + Create Guild (Teacher/GM) */}
      <div className={`grid grid-cols-1 ${isTeacher ? 'lg:grid-cols-2' : ''} gap-6`}>
        {/* Join by Code */}
        <section className="pixel-card p-5 space-y-3">
          <h3 className="font-display text-base font-extrabold text-[#2a180d] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#ea580c]" />
            <span>Gabung Guild dengan Kode</span>
          </h3>
          <p className="text-xs text-[#7c5840]">
            Masukkan kode guild dari Game Master (contoh: <span className="font-mono-tabular font-bold">GLSAKU</span>) untuk bergabung.
          </p>
          <form onSubmit={handleJoinGuild} className="flex gap-2">
            <input
              type="text"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="MASUKKAN KODE GUILD"
              maxLength={12}
              aria-label="Kode Guild"
              className="flex-1 px-3 py-2 text-sm font-mono-tabular uppercase bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
            />
            <button
              type="submit"
              disabled={joining}
              className="pixel-btn bg-[#ea580c] text-white font-display font-bold text-xs px-4 py-2 cursor-pointer whitespace-nowrap"
            >
              {joining ? 'Memproses...' : 'Gabung Guild'}
            </button>
          </form>
        </section>

        {/* Create Guild (Game Master / Grand Game Master only) */}
        {isTeacher && (
          <section className="pixel-card p-5 space-y-3">
            <h3 className="font-display text-base font-extrabold text-[#2a180d] flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#ea580c]" />
              <span>Buat Guild Baru</span>
            </h3>
            <form onSubmit={handleCreateGuild} className="space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Nama Guild (misal: Kelas N4 Pagi)"
                  maxLength={40}
                  aria-label="Nama Guild Baru"
                  className="px-3 py-2 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
                />
                <input
                  type="text"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Deskripsi singkat (opsional)"
                  maxLength={120}
                  aria-label="Deskripsi Guild"
                  className="px-3 py-2 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
                />
              </div>
              <button
                type="submit"
                disabled={creating}
                data-testid="create-guild-btn"
                className="pixel-btn bg-[#c2410c] text-white font-display font-bold text-xs px-4 py-2 flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{creating ? 'Membuat...' : 'Buat Guild & Dapatkan Kode'}</span>
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Guild List */}
      {loading ? (
        <div className="pixel-card p-8 text-center text-sm text-[#7c5840]">Memuat guild...</div>
      ) : guilds.length === 0 ? (
        <div className="pixel-card p-8 text-center space-y-2">
          <Users className="w-8 h-8 mx-auto text-[#ea580c]" />
          <h3 className="font-display text-base font-bold text-[#2a180d]">Belum Ada Guild</h3>
          <p className="text-xs text-[#7c5840]">
            {isTeacher
              ? 'Buat guild baru di atas lalu bagikan kodenya atau tambahkan email player.'
              : 'Masukkan kode guild dari Game Master di atas untuk bergabung ke kelas belajar.'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {guilds.map((guild) => {
            const onlineMembersCount = guild.members.filter((m) => m.isOnline).length;
            return (
              <section key={guild.id} className="pixel-card p-5 sm:p-6 space-y-4">
                {/* Guild Header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b-2 border-dashed border-[#fed7aa] pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-xl font-extrabold text-[#2a180d]">
                        {guild.name}
                      </h3>
                      <span className="font-mono-tabular text-xs font-bold px-2 py-0.5 rounded-[4px] bg-[#ffedd5] border border-[#ea580c] text-[#9a3412]">
                        {guild.members.length} Member · {onlineMembersCount} Online
                      </span>
                    </div>
                    {guild.description && (
                      <p className="text-xs text-[#7c5840] mt-1">{guild.description}</p>
                    )}
                    <p className="text-[11px] font-semibold text-[#7c5840] mt-1">
                      Game Master: <strong className="text-[#2a180d]">{guild.ownerName}</strong>
                    </p>
                  </div>

                  {/* Share Code & Owner Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono-tabular text-sm font-extrabold tracking-widest bg-[#fff7ed] border-2 border-[#3b2314] px-3 py-1.5 rounded-[6px] text-[#2a180d]">
                      {guild.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('code', guild.code)}
                      className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-1.5 px-2.5 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `code-${guild.code}` ? (
                        <Check className="w-3.5 h-3.5 text-[#16a34a]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Salin Kode</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy('link', guild.code)}
                      className="pixel-btn bg-white text-[#ea580c] text-xs font-bold py-1.5 px-2.5 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedKey === `link-${guild.code}` ? (
                        <Check className="w-3.5 h-3.5 text-[#16a34a]" />
                      ) : (
                        <LinkIcon className="w-3.5 h-3.5" />
                      )}
                      <span>Salin Link</span>
                    </button>
                    {guild.isOwner && onInspectGuildProgress && (
                      <button
                        type="button"
                        onClick={() => onInspectGuildProgress(guild.id)}
                        className="pixel-btn bg-[#ea580c] text-white text-xs font-bold py-1.5 px-3 flex items-center gap-1 cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Lihat Progres Guild</span>
                      </button>
                    )}
                    {!guild.isOwner && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMember(guild.id, user.id)}
                        className="pixel-btn bg-white text-[#dc2626] text-xs font-bold py-1.5 px-2.5 flex items-center gap-1 cursor-pointer"
                      >
                        <DoorOpen className="w-3.5 h-3.5" />
                        <span>Keluar Guild</span>
                      </button>
                    )}
                    {guild.isOwner &&
                      (confirmDeleteId === guild.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleDeleteGuild(guild.id)}
                            className="pixel-btn bg-[#dc2626] text-white text-xs font-bold py-1.5 px-2.5 cursor-pointer"
                          >
                            Yakin Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="pixel-btn bg-white text-[#3b2314] text-xs font-bold py-1.5 px-2 cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(guild.id)}
                          aria-label={`Hapus guild ${guild.name}`}
                          className="pixel-btn bg-white text-[#dc2626] text-xs font-bold p-1.5 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>

                {/* Owner: Add member directly by email */}
                {guild.isOwner && (
                  <form
                    onSubmit={(e) => handleAddMember(guild.id, e)}
                    className="pixel-card-soft p-3 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center"
                  >
                    <label
                      htmlFor={`invite-${guild.id}`}
                      className="text-xs font-bold text-[#3b2314] flex items-center gap-1.5 shrink-0"
                    >
                      <UserPlus className="w-4 h-4 text-[#ea580c]" />
                      <span>Tambah Member:</span>
                    </label>
                    <input
                      id={`invite-${guild.id}`}
                      type="email"
                      value={inviteEmails[guild.id] || ''}
                      onChange={(e) =>
                        setInviteEmails((prev) => ({ ...prev, [guild.id]: e.target.value }))
                      }
                      placeholder="email.player@gmail.com"
                      className="flex-1 px-3 py-1.5 text-xs bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
                    />
                    <button
                      type="submit"
                      className="pixel-btn bg-[#c2410c] text-white text-xs font-bold py-1.5 px-3 cursor-pointer"
                    >
                      Tambahkan ke Guild
                    </button>
                  </form>
                )}

                {guild.isOwner && guild.invitedEmails.length > 0 && (
                  <div className="text-[11px] text-[#7c5840]">
                    Menunggu bergabung saat login:{' '}
                    <span className="font-mono-tabular font-semibold text-[#3b2314]">
                      {guild.invitedEmails.join(', ')}
                    </span>
                  </div>
                )}

                {/* Member Roster */}
                {guild.members.length === 0 ? (
                  <p className="text-xs text-[#7c5840] py-2">
                    Belum ada member di guild ini. Bagikan kode{' '}
                    <strong className="font-mono-tabular">{guild.code}</strong> atau tambahkan email
                    player di atas.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {guild.members.map((m) => (
                      <div
                        key={m.userId}
                        className="bg-[#fffaf5] border-2 border-[#fed7aa] rounded-[6px] p-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PixelSprite config={m.avatarConfig} size={38} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  m.isOnline ? 'bg-[#16a34a]' : 'bg-[#d6d3d1]'
                                }`}
                                title={m.isOnline ? 'Online' : 'Offline'}
                              />
                              <span className="font-bold text-sm text-[#2a180d] truncate">
                                {m.name}
                              </span>
                            </div>
                            <div className="text-[11px] font-mono-tabular text-[#7c5840] truncate">
                              JLPT {m.jlptLevel} · {m.totalPoints.toLocaleString('id-ID')} pts ·
                              Akurasi {m.accuracyPct}% · {m.streak}d streak
                            </div>
                            {guild.isOwner && (
                              <div className="text-[10px] font-mono-tabular text-[#9a7b64] truncate">
                                {m.email}
                              </div>
                            )}
                          </div>
                        </div>

                        {guild.isOwner && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMember(guild.id, m.userId)}
                            aria-label={`Keluarkan ${m.name}`}
                            className="text-[11px] font-bold text-[#dc2626] hover:underline shrink-0 cursor-pointer"
                          >
                            Keluarkan
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
