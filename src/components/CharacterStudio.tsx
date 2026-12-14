import { useState } from 'react';
import { Check, Save, Sparkles } from 'lucide-react';
import {
  CHARACTER_PRESETS,
  HAIR_COLORS,
  OUTFIT_COLORS,
  SKIN_TONES,
  getEffectiveAttributes,
} from '../shared/gameRules.ts';
import type {
  AccessoryId,
  HairStyleId,
  JlptLevel,
  OutfitStyleId,
  PixelAvatarConfig,
  UserProfile,
} from '../shared/types.ts';
import { api } from '../utils/api.ts';
import { PixelSprite } from './PixelSprite.tsx';

interface CharacterStudioProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}

const JLPT_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1'];

const HAIR_OPTIONS: Array<{ id: HairStyleId; label: string }> = [
  { id: 'short_neat', label: 'Pendek Rapi' },
  { id: 'bob', label: 'Bob Klasik' },
  { id: 'spiky', label: 'Spiky Energik' },
  { id: 'wavy', label: 'Bergelombang' },
  { id: 'long', label: 'Panjang Terurai' },
  { id: 'bun', label: 'Cepol Praktis' },
  { id: 'ponytail', label: 'Kuncir Belakang' },
  { id: 'curly', label: 'Ikal Bervolume' },
  { id: 'hoodie', label: 'Hoodie Cozy' },
];

const OUTFIT_STYLE_OPTIONS: Array<{ id: OutfitStyleId; label: string }> = [
  { id: 'varsity', label: 'Jaket Varsity' },
  { id: 'hoodie', label: 'Hoodie Santai' },
  { id: 'blazer', label: 'Blazer Akademi' },
  { id: 'cloak', label: 'Jubah RPG' },
];

const ACCESSORY_OPTIONS: Array<{ id: AccessoryId; label: string }> = [
  { id: 'none', label: 'Polos' },
  { id: 'headphones', label: 'Headphone' },
  { id: 'beret', label: 'Topi Baret' },
  { id: 'cap', label: 'Topi Baseball' },
  { id: 'beanie', label: 'Kupluk Beanie' },
  { id: 'glasses', label: 'Kacamata' },
  { id: 'visor', label: 'Visor Siber' },
  { id: 'scarf', label: 'Syal Petualang' },
  { id: 'lightstick', label: 'Lightstick' },
  { id: 'headband', label: 'Ikat Kepala' },
];

export function CharacterStudio({ user, onUserUpdated }: CharacterStudioProps) {
  const [draft, setDraft] = useState<PixelAvatarConfig>(user.avatarConfig);
  const [saving, setSaving] = useState(false);
  const [savingLevel, setSavingLevel] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const effectiveAttrs = getEffectiveAttributes(draft, { focus: 0, reflex: 0, memory: 0 });

  function selectPreset(presetId: (typeof CHARACTER_PRESETS)[number]['id']) {
    const preset = CHARACTER_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setDraft({
      ...preset.defaultAvatar,
      characterName: draft.characterName || preset.defaultAvatar.characterName,
    });
    setStatusMsg(null);
  }

  async function handleSave() {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await api.updateAvatar(draft);
      if (res.user) {
        onUserUpdated(res.user);
        setStatusMsg('Karakter pixel berhasil disimpan!');
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan karakter.');
    } finally {
      setSaving(false);
    }
  }

  async function handleJlptChange(nextLevel: JlptLevel) {
    if (nextLevel === user.jlptLevel || savingLevel) return;
    setSavingLevel(true);
    setStatusMsg(null);
    try {
      const res = await api.updateJlptLevel(nextLevel);
      if (res.user) {
        onUserUpdated(res.user);
        setStatusMsg(`Level JLPT diperbarui ke ${nextLevel}!`);
      }
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengganti level JLPT.');
    } finally {
      setSavingLevel(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Live Sprite Preview, JLPT Level Setting & RPG Stats */}
      <section className="lg:col-span-5 pixel-card p-6 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#2a180d]">
              Karakter Pixel RPG
            </h2>
            <p className="text-xs text-[#7c5840]">
              JLPT {user.jlptLevel} · {draft.title}
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-extrabold px-2.5 py-1 rounded-[6px] border-2 border-[#3b2314] bg-[#ffedd5] text-[#c2410c]">
            JLPT {user.jlptLevel}
          </span>
        </div>

        {/* User-selectable JLPT Level */}
        <div className="bg-[#fffaf5] border-2 border-[#fed7aa] rounded-[6px] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#3b2314]">Pengaturan Level JLPT</span>
            <span className="text-[11px] text-[#7c5840]">Sesuai kemampuanmu</span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {JLPT_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                disabled={savingLevel}
                onClick={() => handleJlptChange(lvl)}
                className={`py-1.5 text-xs font-mono-tabular font-extrabold rounded-[6px] border-2 cursor-pointer ${
                  user.jlptLevel === lvl
                    ? 'bg-[#ea580c] border-[#3b2314] text-white'
                    : 'bg-white border-[#fed7aa] text-[#3b2314] hover:border-[#3b2314]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        {/* Live Pixel Showcase */}
        <div className="pixel-card-soft p-6 flex flex-col items-center justify-center bg-gradient-to-b from-[#fff7ed] to-[#ffedd5]">
          <PixelSprite config={draft} size={120} />
          <div className="mt-3 font-display text-lg font-extrabold text-[#2a180d]">
            {draft.characterName || user.name}
          </div>
          <div className="text-xs font-semibold text-[#7c5840]">{draft.title}</div>
        </div>

        {/* RPG Archetype Attributes */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#3b2314]">Karakteristik Archetype RPG</h3>
            <span className="font-mono-tabular text-xs font-bold text-[#c2410c]">
              Rating {user.rating} MMR
            </span>
          </div>

          {(
            [
              { key: 'focus', label: 'Fokus (Ketelitian)', val: effectiveAttrs.focus },
              { key: 'reflex', label: 'Refleks (Kecepatan)', val: effectiveAttrs.reflex },
              { key: 'memory', label: 'Memori (Retensi Kotoba)', val: effectiveAttrs.memory },
            ] as const
          ).map((stat) => (
            <div
              key={stat.key}
              className="bg-[#fffaf5] border-2 border-[#fed7aa] rounded-[6px] p-2.5 space-y-1.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#2a180d]">{stat.label}</span>
                <span className="font-mono-tabular text-xs font-extrabold text-[#ea580c]">
                  {stat.val} / 12
                </span>
              </div>
              <div className="h-2 bg-[#ffedd5] border border-[#3b2314] rounded-[2px] overflow-hidden">
                <div
                  className="h-full bg-[#ea580c]"
                  style={{ width: `${Math.min(100, Math.round((stat.val / 12) * 100))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Right: Universal Unisex Archetypes + Customizer */}
      <section className="lg:col-span-7 pixel-card p-6 space-y-6">
        <div>
          <h3 className="font-display text-lg font-extrabold text-[#2a180d] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#ea580c]" />
            <span>Pilih Archetype Universal & Unisex</span>
          </h3>
          <p className="text-xs text-[#7c5840] mt-0.5">
            10 gaya karakter universal & unisex siap pakai, atau rancang karakter bebas di bawah ini.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-3">
            {CHARACTER_PRESETS.map((preset) => {
              const active = draft.archetypeId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset.id)}
                  className={`p-3 rounded-[6px] border-2 text-left flex items-center gap-3 cursor-pointer ${
                    active
                      ? 'bg-[#ffedd5] border-[#ea580c]'
                      : 'bg-white border-[#fed7aa] hover:border-[#3b2314]'
                  }`}
                >
                  <PixelSprite config={preset.defaultAvatar} size={46} />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[#2a180d] flex items-center gap-1.5">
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

        {/* Custom Builder */}
        <div className="border-t-2 border-dashed border-[#fed7aa] pt-5 space-y-4">
          <h3 className="font-display text-base font-extrabold text-[#2a180d]">
            Kustomisasi Karakter Sendiri
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="char-name" className="block text-xs font-bold text-[#3b2314] mb-1">
                Nama Karakter
              </label>
              <input
                id="char-name"
                type="text"
                maxLength={16}
                value={draft.characterName}
                onChange={(e) =>
                  setDraft({ ...draft, archetypeId: 'custom', characterName: e.target.value })
                }
                className="w-full px-3 py-2 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
              />
            </div>
            <div>
              <label htmlFor="char-title" className="block text-xs font-bold text-[#3b2314] mb-1">
                Julukan / Persona
              </label>
              <input
                id="char-title"
                type="text"
                maxLength={24}
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, archetypeId: 'custom', title: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border-2 border-[#3b2314] rounded-[6px] focus:outline-none focus:border-[#ea580c]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <span className="block text-xs font-bold text-[#3b2314] mb-1.5">
                Gaya Rambut (Unisex)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {HAIR_OPTIONS.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, archetypeId: 'custom', hairStyle: h.id })}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-[6px] border-2 cursor-pointer ${
                      draft.hairStyle === h.id
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {h.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#3b2314] mb-1.5">Model Outfit</span>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {OUTFIT_STYLE_OPTIONS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, archetypeId: 'custom', outfitStyle: o.id })}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-[6px] border-2 cursor-pointer ${
                      (draft.outfitStyle ?? 'varsity') === o.id
                        ? 'bg-[#c2410c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>

              <span className="block text-xs font-bold text-[#3b2314] mb-1.5">
                Aksesori Universal
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ACCESSORY_OPTIONS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setDraft({ ...draft, archetypeId: 'custom', accessory: a.id })}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded-[6px] border-2 cursor-pointer ${
                      draft.accessory === a.id
                        ? 'bg-[#ea580c] border-[#3b2314] text-white'
                        : 'bg-white border-[#fed7aa] text-[#3b2314]'
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <span className="block text-xs font-bold text-[#3b2314] mb-1.5">Tone Kulit</span>
              <div className="flex flex-wrap gap-2">
                {SKIN_TONES.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Pilih tone kulit ${color}`}
                    onClick={() => setDraft({ ...draft, archetypeId: 'custom', skinTone: color })}
                    className={`w-7 h-7 rounded-[4px] border-2 cursor-pointer ${
                      draft.skinTone === color ? 'border-[#3b2314] scale-110' : 'border-[#fed7aa]'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#3b2314] mb-1.5">Warna Rambut</span>
              <div className="flex flex-wrap gap-2">
                {HAIR_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Pilih warna rambut ${color}`}
                    onClick={() => setDraft({ ...draft, archetypeId: 'custom', hairColor: color })}
                    className={`w-7 h-7 rounded-[4px] border-2 cursor-pointer ${
                      draft.hairColor === color ? 'border-[#3b2314] scale-110' : 'border-[#fed7aa]'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>

            <div>
              <span className="block text-xs font-bold text-[#3b2314] mb-1.5">Warna Outfit</span>
              <div className="flex flex-wrap gap-2">
                {OUTFIT_COLORS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Pilih warna outfit ${color}`}
                    onClick={() => setDraft({ ...draft, archetypeId: 'custom', outfitColor: color })}
                    className={`w-7 h-7 rounded-[4px] border-2 cursor-pointer ${
                      draft.outfitColor === color
                        ? 'border-[#3b2314] scale-110'
                        : 'border-[#fed7aa]'
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
          </div>

          {statusMsg && (
            <div className="p-2.5 text-xs font-semibold bg-[#ffedd5] border-2 border-[#ea580c] text-[#9a3412] rounded-[6px]">
              {statusMsg}
            </div>
          )}

          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="pixel-btn bg-[#c2410c] text-white font-display font-bold text-sm py-2.5 px-5 flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Karakter Pixel'}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
