import { useState, type FormEvent } from 'react';
import { ArrowRight, Check, LogOut, Sparkles } from 'lucide-react';
import { CHARACTER_PRESETS } from '../shared/gameRules.ts';
import type { JlptLevel, PixelAvatarConfig, UserProfile } from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface OnboardingSetupProps {
  user: UserProfile;
  onCompleted: (user: UserProfile) => void;
  onLogout: () => void;
}

const JLPT_OPTIONS: Array<{ level: JlptLevel; desc: string }> = [
  { level: 'N5', desc: 'Pemula' },
  { level: 'N4', desc: 'Dasar' },
  { level: 'N3', desc: 'Menengah' },
  { level: 'N2', desc: 'Lanjutan' },
  { level: 'N1', desc: 'Mahir' },
];

export function OnboardingSetup({ user, onCompleted, onLogout }: OnboardingSetupProps) {
  const [name, setName] = useState(user.name || '');
  const [jlptLevel, setJlptLevel] = useState<JlptLevel>(user.jlptLevel || 'N5');
  const [avatarConfig, setAvatarConfig] = useState<PixelAvatarConfig>(
    user.avatarConfig || CHARACTER_PRESETS[0].defaultAvatar
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSelectArchetype(presetId: (typeof CHARACTER_PRESETS)[number]['id']) {
    const preset = CHARACTER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setAvatarConfig({
      ...preset.defaultAvatar,
      characterName: name.trim().slice(0, 16) || preset.defaultAvatar.characterName,
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Masukkan nama tampilan kamu terlebih dahulu.');
      return;
    }

    setSaving(true);
    try {
      const res = await api.completeOnboarding({
        name: cleanName,
        jlptLevel,
        avatarConfig: {
          ...avatarConfig,
          characterName: cleanName.slice(0, 16),
        },
      });
      onCompleted(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil awal.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen relative z-10 flex flex-col">
      <header className="bg-white/95 border-b-2 border-[#3b2314]">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-[4px] border-2 border-[#3b2314] bg-[#ffedd5] flex items-center justify-center font-jp font-black text-lg text-[#ea580c]">
              漢
            </span>
            <span className="font-display font-extrabold text-base tracking-tight text-[#2a180d]">
              MATSUI KANJI
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono-tabular text-[#7c5840] hidden sm:inline">
              {user.email}
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="pixel-btn bg-white text-[#dc2626] px-2.5 py-1.5 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-4xl pixel-card p-6 sm:p-8 space-y-6 bg-white/95"
        >
          <div className="border-b-2 border-dashed border-[#fed7aa] pb-4">
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#ea580c]">
              Pengaturan Akun Baru · {user.role === 'teacher' ? 'Game Master' : 'Player'}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#2a180d] mt-1">
              Siapkan Profil Arena Kamu
            </h1>
            <p className="text-sm text-[#7c5840] mt-1">
              Isi nama tampilan, pilih level JLPT sesuai kemampuanmu, dan pilih karakter RPG
              sebelum masuk ke Battle Lobby.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Name + JLPT Level + Live Preview */}
            <div className="lg:col-span-5 space-y-5">
              <div>
                <label
                  htmlFor="onboarding-name"
                  className="block text-xs font-bold text-[#3b2314] mb-1.5"
                >
                  1. Nama Tampilan
                </label>
                <input
                  id="onboarding-name"
                  type="text"
                  maxLength={32}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Akira Pratama"
                  className="w-full px-3 py-2.5 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
                />
              </div>

              <div>
                <span className="block text-xs font-bold text-[#3b2314] mb-1.5">
                  2. Pilih Level JLPT
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {JLPT_OPTIONS.map((opt) => {
                    const active = jlptLevel === opt.level;
                    return (
                      <button
                        key={opt.level}
                        type="button"
                        onClick={() => setJlptLevel(opt.level)}
                        className={`py-2 px-1 rounded-[6px] border-2 text-center cursor-pointer ${
                          active
                            ? 'bg-[#ea580c] border-[#3b2314] text-white'
                            : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                        }`}
                      >
                        <div className="font-mono-tabular text-sm font-extrabold">{opt.level}</div>
                        <div
                          className={`text-[10px] font-semibold ${
                            active ? 'text-[#ffedd5]' : 'text-[#7c5840]'
                          }`}
                        >
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-[#7c5840] mt-1.5">
                  Leaderboard global akan disesuaikan dengan level JLPT pilihanmu dan bisa diubah
                  nanti di menu Karakter RPG.
                </p>
              </div>

              {/* Preview Card */}
              <div className="pixel-card-soft p-5 flex flex-col items-center justify-center bg-gradient-to-b from-[#fff7ed] to-[#ffedd5]">
                <PixelSprite config={avatarConfig} size={96} />
                <div className="mt-2.5 font-display text-lg font-extrabold text-[#2a180d]">
                  {name.trim() || 'Nama Kamu'}
                </div>
                <div className="text-xs font-semibold text-[#7c5840]">
                  JLPT {jlptLevel} · {avatarConfig.title}
                </div>
              </div>
            </div>

            {/* Right: RPG Character Picker */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#ea580c]" />
                <span className="text-xs font-bold text-[#3b2314]">
                  3. Pilih Karakter RPG (Universal & Unisex)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CHARACTER_PRESETS.map((preset) => {
                  const active = avatarConfig.archetypeId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectArchetype(preset.id)}
                      className={`p-2.5 rounded-[6px] border-2 text-left flex items-center gap-2.5 cursor-pointer ${
                        active
                          ? 'bg-[#ffedd5] border-[#ea580c]'
                          : 'bg-white border-[#fed7aa] hover:border-[#3b2314]'
                      }`}
                    >
                      <PixelSprite config={preset.defaultAvatar} size={42} />
                      <div className="min-w-0">
                        <div className="font-bold text-xs text-[#2a180d] flex items-center gap-1">
                          <span className="truncate">{preset.label}</span>
                          {active && <Check className="w-3.5 h-3.5 text-[#ea580c] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[#7c5840] line-clamp-2 mt-0.5">
                          {preset.tagline}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 text-xs font-semibold bg-[#fee2e2] border-2 border-[#dc2626] text-[#991b1b] rounded-[6px]"
            >
              {error}
            </div>
          )}

          <div className="flex justify-end pt-2 border-t-2 border-dashed border-[#fed7aa]">
            <button
              type="submit"
              disabled={saving}
              data-testid="onboarding-submit-btn"
              className="pixel-btn bg-[#c2410c] text-white font-display font-bold text-sm py-3 px-6 flex items-center gap-2 cursor-pointer"
            >
              <span>{saving ? 'Menyimpan...' : 'Masuk ke Battle Lobby'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
