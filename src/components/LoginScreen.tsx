import { useState, type FormEvent } from 'react';
import { Send, ShieldCheck, Sparkles, Swords } from 'lucide-react';
import { CHARACTER_PRESETS } from '../shared/gameRules.ts';
import type { UserRole } from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface LoginScreenProps {
  onLogin: (payload: {
    email: string;
    roleRequest: UserRole;
    teacherCode?: string;
  }) => Promise<void>;
  inviteCode?: string | null;
  guildInviteCode?: string | null;
}

export function LoginScreen({ onLogin, inviteCode, guildInviteCode }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [roleRequest, setRoleRequest] = useState<UserRole>('student');
  const [teacherCode, setTeacherCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [requestingCode, setRequestingCode] = useState(false);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleRequestVerification() {
    setError(null);
    setRequestNotice(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email Google kamu terlebih dahulu untuk mengajukan akses Game Master.');
      return;
    }
    setRequestingCode(true);
    try {
      const res = await api.requestGameMaster({ email: email.trim() });
      setRequestNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim permintaan verifikasi.');
    } finally {
      setRequestingCode(false);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email Google yang valid.');
      return;
    }
    setLoading(true);
    try {
      await onLogin({
        email: email.trim(),
        roleRequest,
        teacherCode: roleRequest === 'teacher' ? teacherCode.trim() : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke arena.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10 relative z-10">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left showcase */}
        <section className="lg:col-span-6 pixel-card p-6 sm:p-8 flex flex-col justify-between bg-[#ffffff]/95">
          <div>
            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-[6px] border-2 border-[#3b2314] bg-[#ffedd5] flex items-center justify-center font-jp text-2xl font-black text-[#ea580c] shrink-0">
                漢
              </div>
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#2a180d]">
                  MATSUI KANJI BATTLE
                </h1>
                <p className="text-xs font-medium text-[#7c5840]">
                  Arena Battle Hafalan Kanji JLPT N5–N1 · Real-Time · Bebas Iklan
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#3b2314] leading-relaxed mb-5">
              Adu cepat baca & arti kanji bersama sesama player secara real-time. Skor murni
              berdasarkan ketepatan dan kecepatan menjawab—tanpa poin ganda, tanpa iklan.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              <div className="pixel-card-soft p-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#2a180d]">
                  <Swords className="w-4 h-4 text-[#ea580c]" />
                  <span>Battle Real-Time</span>
                </div>
                <p className="text-xs text-[#7c5840] mt-1">
                  Room publik di lobby atau room privat dengan kode & tautan bagikan.
                </p>
              </div>
              <div className="pixel-card-soft p-3">
                <div className="flex items-center gap-2 text-sm font-bold text-[#2a180d]">
                  <Sparkles className="w-4 h-4 text-[#c2410c]" />
                  <span>Karakter Pixel RPG</span>
                </div>
                <p className="text-xs text-[#7c5840] mt-1">
                  Pilih archetype universal & unisex atau custom karakter sendiri.
                </p>
              </div>
              <div className="pixel-card-soft p-3">
                <div className="text-sm font-bold text-[#2a180d]">Guild & Kelas</div>
                <p className="text-xs text-[#7c5840] mt-1">
                  Gabung guild lewat kode untuk belajar & pantau progres satu kelas.
                </p>
              </div>
              <div className="pixel-card-soft p-3">
                <div className="text-sm font-bold text-[#2a180d]">Streak & Leaderboard</div>
                <p className="text-xs text-[#7c5840] mt-1">
                  Jaga streak harian, raih rating MMR, dan pantau peringkat JLPT global.
                </p>
              </div>
            </div>
          </div>

          <div className="border-t-2 border-dashed border-[#fed7aa] pt-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              {CHARACTER_PRESETS.slice(0, 4).map((p) => (
                <PixelSprite key={p.id} config={p.defaultAvatar} size={46} />
              ))}
            </div>
            <span className="text-xs font-mono-tabular text-[#7c5840] text-right">
              N5 · N4 · N3 · N2 · N1
            </span>
          </div>
        </section>

        {/* Right login form */}
        <section className="lg:col-span-6 pixel-card p-6 sm:p-8 flex flex-col justify-between">
          <div>
            {inviteCode && (
              <div className="mb-4 p-3 rounded-[6px] border-2 border-[#ea580c] bg-[#ffedd5] text-sm text-[#9a3412]">
                Kamu diundang ke room battle <strong className="font-mono-tabular">{inviteCode}</strong>.
                Masuk terlebih dahulu untuk langsung bergabung.
              </div>
            )}
            {guildInviteCode && (
              <div className="mb-4 p-3 rounded-[6px] border-2 border-[#ea580c] bg-[#ffedd5] text-sm text-[#9a3412]">
                Kamu diundang ke Guild <strong className="font-mono-tabular">{guildInviteCode}</strong>.
                Masuk dengan email Google kamu untuk langsung bergabung.
              </div>
            )}

            <h2 className="font-display text-xl font-bold text-[#2a180d]">
              Masuk dengan Email Google
            </h2>
            <p className="text-sm text-[#7c5840] mt-1 mb-5">
              Cukup masukkan email Google kamu. Pengguna baru akan memilih nama, level JLPT, dan
              karakter RPG setelah masuk—riwayat tersimpan otomatis per email.
            </p>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-bold text-[#3b2314] mb-1">
                  Email Google
                </label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@gmail.com"
                  className="w-full px-3 py-2.5 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-[#3b2314] mb-1.5">Peran Akun</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRoleRequest('student');
                      setError(null);
                      setRequestNotice(null);
                    }}
                    className={`py-2 px-3 text-sm font-semibold rounded-[6px] border-2 transition-colors cursor-pointer ${
                      roleRequest === 'student'
                        ? 'bg-[#ffedd5] border-[#ea580c] text-[#9a3412]'
                        : 'bg-white border-[#fed7aa] text-[#7c5840] hover:border-[#3b2314]'
                    }`}
                  >
                    Player
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRoleRequest('teacher');
                      setError(null);
                    }}
                    className={`py-2 px-3 text-sm font-semibold rounded-[6px] border-2 transition-colors cursor-pointer ${
                      roleRequest === 'teacher'
                        ? 'bg-[#fef3c7] border-[#d97706] text-[#92400e]'
                        : 'bg-white border-[#fed7aa] text-[#7c5840] hover:border-[#3b2314]'
                    }`}
                  >
                    Game Master
                  </button>
                </div>
              </div>

              {roleRequest === 'teacher' && (
                <div className="pixel-card-soft p-3.5 space-y-2.5">
                  <div>
                    <label
                      htmlFor="teacher-code"
                      className="block text-xs font-bold text-[#3b2314] mb-1"
                    >
                      Kode Verifikasi Game Master
                    </label>
                    <input
                      id="teacher-code"
                      type="text"
                      value={teacherCode}
                      onChange={(e) => setTeacherCode(e.target.value.toUpperCase())}
                      placeholder="Kosongkan jika sudah di-ACC / Grand GM"
                      className="w-full px-3 py-2 text-sm font-mono-tabular uppercase bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#7c5840]">
                      Game Master baru? Ajukan kode verifikasi ke Grand Game Master.
                    </span>
                    <button
                      type="button"
                      disabled={requestingCode}
                      onClick={handleRequestVerification}
                      className="pixel-btn bg-white text-[#c2410c] text-xs font-bold py-1.5 px-3 flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{requestingCode ? 'Mengirim...' : 'Ajukan Verifikasi'}</span>
                    </button>
                  </div>
                </div>
              )}

              {requestNotice && (
                <div className="p-2.5 text-xs font-medium bg-[#dcfce7] border-2 border-[#16a34a] text-[#166534] rounded-[6px]">
                  {requestNotice}
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-2.5 text-xs font-medium bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[6px]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full pixel-btn bg-[#c2410c] text-white font-display font-bold py-3 px-4 text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{loading ? 'Memproses...' : 'Masuk ke Arena Kanji'}</span>
              </button>
            </form>
          </div>
        </section>
      </div>
    </div>
  );
}
