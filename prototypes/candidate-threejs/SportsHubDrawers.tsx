import { useState } from 'react';
import {
  Check,
  Coins,
  Globe,
  LogIn,
  LogOut,
  Plus,
  ShoppingBag,
  Sliders,
  Trophy,
  User,
  X,
} from 'lucide-react';
import {
  applyEquippedItemToAppearance,
  getSportLabel,
  HAIR_COLORS,
  HairstyleId,
  NATIONALITIES,
  PlayerCareerData,
  SKIN_TONES,
  STORE_CATALOG,
  StoreItem,
} from './sportsCatalog';
import { DifficultyLevel, GraphicsQuality, SportId } from './types';
import {
  InventoryRecord,
  LeaderboardRecord,
  MatchResultRecord,
  MultiplayerRoomRecord,
  TournamentEntryRecord,
  TournamentRecord,
} from '../../src/firebase/service';

export type DrawerTab = 'store' | 'studio' | 'tournaments' | 'multiplayer' | 'settings' | null;

interface SportsHubDrawersProps {
  openTab: DrawerTab;
  onClose: () => void;
  activeSport: SportId;
  onSelectSport: (sport: SportId) => void;
  profile: PlayerCareerData;
  inventory: InventoryRecord[];
  userEmail: string | null;
  onSignIn: () => void;
  onSignInApple?: () => void;
  onSignOut: () => void;
  onUpdateProfile: (next: PlayerCareerData) => void;
  onPurchaseItem: (item: StoreItem, color: string) => Promise<void>;
  onEquipItem: (item: StoreItem, color: string) => void;
  tournaments: TournamentRecord[];
  tournamentEntries: Record<string, TournamentEntryRecord[]>;
  onRefreshTournaments: () => void;
  onCreateTournament: (data: {
    title: string;
    sport: SportId;
    format: 'elimination' | 'round_robin';
    tier: 'local' | 'national' | 'international' | 'championship' | 'private';
    maxPlayers: number;
    entryFee: number;
    prizeCoins: number;
  }) => Promise<void>;
  onRegisterTournament: (t: TournamentRecord) => Promise<void>;
  onLoadEntries: (tournamentId: string) => Promise<void>;
  openRooms: MultiplayerRoomRecord[];
  activeRoom: MultiplayerRoomRecord | null;
  leaderboard: LeaderboardRecord[];
  matchHistory: MatchResultRecord[];
  onRefreshOnline: () => void;
  onCreateRoom: (sport: SportId, mode: 'casual' | 'ranked' | 'private') => Promise<void>;
  onJoinRoom: (codeOrId: string) => Promise<void>;
  onSendRoomPoint: (deltaHost: number, deltaGuest: number, label: string) => Promise<void>;
  onLeaveRoom: () => void;
  difficulty: DifficultyLevel;
  onChangeDifficulty: (d: DifficultyLevel) => void;
  graphicsQuality: GraphicsQuality;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  fpsMode?: 'normal' | 'high' | 'max';
  onChangeFpsMode?: (mode: 'normal' | 'high' | 'max') => void;
  touchSensitivity: number;
  onChangeSensitivity: (val: number) => void;
  layoutPreset: 'standard' | 'compact' | 'lefty';
  onChangeLayoutPreset: (p: 'standard' | 'compact' | 'lefty') => void;
  busyMsg: string | null;
}

const STORE_CATS: Array<{ id: StoreItem['category'] | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'tennis', label: 'Tennis' },
  { id: 'soccer', label: 'Football' },
  { id: 'basketball', label: 'Basketball' },
  { id: 'badminton', label: 'Badminton' },
  { id: 'volleyball', label: 'Volleyball' },
  { id: 'accessories', label: 'Accessories' },
];

const HAIRSTYLES: HairstyleId[] = ['short', 'fade', 'curly', 'ponytail', 'buzz', 'long'];

export function SportsHubDrawers(props: SportsHubDrawersProps) {
  const { openTab, onClose, profile, inventory } = props;
  const [storeCat, setStoreCat] = useState<StoreItem['category'] | 'all'>('all');
  const [itemColorPick, setItemColorPick] = useState<Record<string, string>>({});
  const [tourneyTitle, setTourneyTitle] = useState('');
  const [tourneySport, setTourneySport] = useState<SportId>('tennis');
  const [tourneyFormat, setTourneyFormat] = useState<'elimination' | 'round_robin'>('elimination');
  const [roomCodeInput, setRoomCodeInput] = useState('');
  const [presetName, setPresetName] = useState('');
  const [onlineSubTab, setOnlineSubTab] = useState<'rooms' | 'leaderboard' | 'history'>('rooms');

  if (!openTab) return null;

  const ownedMap = new Map(inventory.map((i) => [i.itemId, i.selectedColor]));
  const filteredStore =
    storeCat === 'all' ? STORE_CATALOG : STORE_CATALOG.filter((i) => i.category === storeCat);

  const patchAppearance = (patch: Partial<PlayerCareerData['appearance']>) => {
    props.onUpdateProfile({
      ...profile,
      appearance: { ...profile.appearance, ...patch },
    });
  };

  return (
    <div
      data-ui-control="true"
      className="pointer-events-auto absolute inset-y-2 right-2 z-30 flex w-[min(420px,94vw)] flex-col overflow-hidden rounded-lg border border-slate-500/60 bg-slate-950/96 text-slate-100 shadow-2xl"
    >
      {/* Header */}
      <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3.5 py-2.5 bg-slate-900">
        <div className="flex items-center gap-2">
          {openTab === 'store' && <ShoppingBag className="h-4 w-4 text-amber-300" />}
          {openTab === 'studio' && <User className="h-4 w-4 text-sky-300" />}
          {openTab === 'tournaments' && <Trophy className="h-4 w-4 text-emerald-300" />}
          {openTab === 'multiplayer' && <Globe className="h-4 w-4 text-cyan-300" />}
          {openTab === 'settings' && <Sliders className="h-4 w-4 text-slate-300" />}
          <span className="text-xs font-bold uppercase tracking-wider text-white">
            {openTab === 'store' && 'Sports Equipment Store'}
            {openTab === 'studio' && 'Athlete Studio'}
            {openTab === 'tournaments' && 'Tournaments & Career'}
            {openTab === 'multiplayer' && 'Online Multiplayer'}
            {openTab === 'settings' && 'Controls & Settings'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded border border-amber-400/40 bg-amber-950/50 px-2 py-0.5 text-[11px] font-mono font-bold text-amber-300">
            <Coins className="h-3 w-3" />
            {profile.coins}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {props.busyMsg && (
        <div className="border-b border-sky-700/50 bg-sky-950/70 px-3 py-1.5 text-[11px] text-sky-200">
          {props.busyMsg}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 text-xs">
        {/* === STORE === */}
        {openTab === 'store' && (
          <>
            <div className="flex flex-wrap gap-1">
              {STORE_CATS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setStoreCat(c.id)}
                  className={`rounded px-2 py-1 text-[10px] font-semibold transition-colors ${
                    storeCat === c.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {filteredStore.map((item) => {
                const ownedColor = ownedMap.get(item.id);
                const selectedColor = itemColorPick[item.id] ?? ownedColor ?? item.colors[0];
                const isEquipped = profile.equipped[item.slot] === item.id;
                const canAfford = profile.coins >= item.price;

                return (
                  <div
                    key={item.id}
                    className="rounded-md border border-slate-800 bg-slate-900/90 p-2.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        <div
                          className="h-10 w-10 shrink-0 rounded-md border border-white/20 flex items-center justify-center font-mono text-[10px] font-black text-white shadow-inner"
                          style={{ backgroundColor: selectedColor }}
                        >
                          {item.slot.slice(0, 3).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-white">{item.name}</div>
                          <div className="text-[10px] text-slate-400">{item.description}</div>
                          <div className="mt-0.5 text-[10px] font-mono text-emerald-300">
                            {item.perk} · {item.accentTag}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-amber-300">
                        {item.price}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {item.colors.map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            title={hex}
                            onClick={() => setItemColorPick((p) => ({ ...p, [item.id]: hex }))}
                            className={`h-5 w-5 rounded-full border ${
                              selectedColor === hex ? 'border-white scale-110' : 'border-slate-600'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>

                      {ownedColor ? (
                        <button
                          type="button"
                          onClick={() => props.onEquipItem(item, selectedColor)}
                          className={`flex items-center gap-1 rounded px-2.5 py-1 text-[10px] font-bold ${
                            isEquipped
                              ? 'bg-emerald-500 text-slate-950'
                              : 'border border-sky-400/50 bg-sky-950/60 text-sky-200 hover:bg-sky-900'
                          }`}
                        >
                          {isEquipped && <Check className="h-3 w-3" />}
                          {isEquipped ? 'Equipped' : 'Equip'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => void props.onPurchaseItem(item, selectedColor)}
                          className={`rounded px-2.5 py-1 text-[10px] font-bold ${
                            canAfford
                              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                              : 'cursor-not-allowed bg-slate-800 text-slate-500'
                          }`}
                        >
                          {canAfford ? `Buy ${item.price}` : 'Low Coins'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* === ATHLETE STUDIO === */}
        {openTab === 'studio' && (
          <div className="space-y-3">
            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300">
                Identity & Discipline (Live on 3D Court)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Athlete Name</span>
                  <input
                    type="text"
                    maxLength={24}
                    value={profile.displayName}
                    onChange={(e) => props.onUpdateProfile({ ...profile, displayName: e.target.value })}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Nationality</span>
                  <select
                    value={profile.nationality}
                    onChange={(e) => props.onUpdateProfile({ ...profile, nationality: e.target.value })}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  >
                    {NATIONALITIES.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Dominant Hand</span>
                  <select
                    value={profile.dominantHand}
                    onChange={(e) =>
                      props.onUpdateProfile({ ...profile, dominantHand: e.target.value as 'right' | 'left' })
                    }
                    className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  >
                    <option value="right">Right</option>
                    <option value="left">Left</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] text-slate-400">Jersey Number</span>
                  <input
                    type="text"
                    maxLength={2}
                    value={profile.appearance.jerseyNumber}
                    onChange={(e) => patchAppearance({ jerseyNumber: e.target.value.replace(/\D/g, '').slice(0, 2) })}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">
                Appearance & Kit
              </div>
              <div>
                <div className="mb-1 text-[10px] text-slate-400">Hairstyle</div>
                <div className="flex flex-wrap gap-1">
                  {HAIRSTYLES.map((hs) => (
                    <button
                      key={hs}
                      type="button"
                      onClick={() => patchAppearance({ hairstyle: hs })}
                      className={`rounded px-2 py-1 text-[10px] capitalize ${
                        profile.appearance.hairstyle === hs
                          ? 'bg-sky-400 text-slate-950 font-bold'
                          : 'border border-slate-700 bg-slate-950 text-slate-300'
                      }`}
                    >
                      {hs}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] text-slate-400">Skin Tone</div>
                <div className="flex gap-1.5">
                  {SKIN_TONES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchAppearance({ skinHex: hex })}
                      className={`h-6 w-6 rounded-full border-2 ${
                        profile.appearance.skinHex === hex ? 'border-white' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 text-[10px] text-slate-400">Hair Color</div>
                <div className="flex gap-1.5">
                  {HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchAppearance({ hairHex: hex })}
                      className={`h-6 w-6 rounded-full border-2 ${
                        profile.appearance.hairHex === hex ? 'border-white' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1 text-[10px] text-slate-400">
                  <span>Jersey</span>
                  <input
                    type="color"
                    value={profile.appearance.jerseyColor}
                    onChange={(e) => patchAppearance({ jerseyColor: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-slate-950"
                  />
                </label>
                <label className="space-y-1 text-[10px] text-slate-400">
                  <span>Accent</span>
                  <input
                    type="color"
                    value={profile.appearance.accentColor}
                    onChange={(e) => patchAppearance({ accentColor: e.target.value, racketAccent: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-slate-950"
                  />
                </label>
                <label className="space-y-1 text-[10px] text-slate-400">
                  <span>Shorts</span>
                  <input
                    type="color"
                    value={profile.appearance.shortsColor}
                    onChange={(e) => patchAppearance({ shortsColor: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded border border-slate-700 bg-slate-950"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-[10px] text-slate-400">
                <span>Height Scale: {Math.round(profile.appearance.heightScale * 100)}%</span>
                <input
                  type="range"
                  min={0.92}
                  max={1.12}
                  step={0.01}
                  value={profile.appearance.heightScale}
                  onChange={(e) => patchAppearance({ heightScale: Number(e.target.value) })}
                  className="w-full"
                />
              </label>

              <div className="grid grid-cols-2 gap-1.5 pt-1">
                {[
                  { key: 'hasHeadband', label: 'Headband' },
                  { key: 'hasWristbands', label: 'Wristbands' },
                  { key: 'hasSunglasses', label: 'Sunglasses' },
                  { key: 'hasWatch', label: 'Sport Watch' },
                ].map((acc) => {
                  const k = acc.key as 'hasHeadband' | 'hasWristbands' | 'hasSunglasses' | 'hasWatch';
                  const active = profile.appearance[k];
                  return (
                    <button
                      key={acc.key}
                      type="button"
                      onClick={() => patchAppearance({ [k]: !active })}
                      className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                        active
                          ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {acc.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Saved Presets (bounded max 5) */}
            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-slate-300">
                Saved Outfit Presets ({profile.savedPresets.length}/5)
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={20}
                  placeholder="Preset name..."
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  className="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                />
                <button
                  type="button"
                  disabled={profile.savedPresets.length >= 5}
                  onClick={() => {
                    const name = presetName.trim() || `Kit ${profile.savedPresets.length + 1}`;
                    props.onUpdateProfile({
                      ...profile,
                      savedPresets: [
                        ...profile.savedPresets,
                        { id: `p_${Date.now()}`, name, appearance: { ...profile.appearance } },
                      ].slice(0, 5),
                    });
                    setPresetName('');
                  }}
                  className="rounded bg-sky-500 px-2.5 py-1 text-[10px] font-bold text-slate-950 disabled:opacity-40"
                >
                  Save
                </button>
              </div>
              <div className="flex flex-wrap gap-1">
                {profile.savedPresets.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => props.onUpdateProfile({ ...profile, appearance: { ...p.appearance } })}
                    className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-sky-200 hover:border-sky-400"
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* === TOURNAMENTS & CAREER === */}
        {openTab === 'tournaments' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 rounded-md border border-slate-800 bg-slate-900 p-2.5 text-center">
              <div>
                <div className="text-[10px] text-slate-400">Level</div>
                <div className="font-mono text-base font-black text-emerald-300">{profile.level}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">Rating</div>
                <div className="font-mono text-base font-black text-sky-300">{profile.rating}</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-400">W / L</div>
                <div className="font-mono text-base font-black text-amber-300">
                  {profile.wins}-{profile.losses}
                </div>
              </div>
            </div>

            {/* Per-sport career summary */}
            <div className="grid grid-cols-2 gap-1.5">
              {(['soccer', 'basketball', 'tennis', 'table_tennis', 'squash', 'badminton', 'volleyball', 'golf'] as SportId[]).map((s) => {
                const st = profile.sportStats[s] ?? { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 };
                return (
                  <div key={s} className="rounded border border-slate-800 bg-slate-900/75 px-2.5 py-1.5">
                    <div className="font-semibold text-white">{getSportLabel(s)}</div>
                    <div className="text-[10px] font-mono text-slate-400">
                      {st.matches}M · {st.wins}W · Best {st.bestScore}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Create Tournament */}
            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                  Create Tournament
                </span>
                <button
                  type="button"
                  onClick={props.onRefreshTournaments}
                  className="text-[10px] text-sky-300 underline"
                >
                  Refresh
                </button>
              </div>
              {!props.userEmail ? (
                <button
                  type="button"
                  onClick={props.onSignIn}
                  className="flex w-full items-center justify-center gap-1.5 rounded bg-sky-500 py-1.5 text-[11px] font-bold text-slate-950"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign in with Google to Create / Join
                </button>
              ) : (
                <>
                  <input
                    type="text"
                    maxLength={40}
                    placeholder="Tournament title (e.g. Summer Cup)"
                    value={tourneyTitle}
                    onChange={(e) => setTourneyTitle(e.target.value)}
                    className="w-full rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={tourneySport}
                      onChange={(e) => setTourneySport(e.target.value as SportId)}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                    >
                      <option value="soccer">Football</option>
                      <option value="basketball">Basketball</option>
                      <option value="tennis">Tennis</option>
                      <option value="squash">Squash</option>
                      <option value="table_tennis">Table Tennis</option>
                      <option value="badminton">Badminton</option>
                      <option value="volleyball">Volleyball</option>
                      <option value="golf">Golf</option>
                    </select>
                    <select
                      value={tourneyFormat}
                      onChange={(e) => setTourneyFormat(e.target.value as 'elimination' | 'round_robin')}
                      className="rounded border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                    >
                      <option value="elimination">Elimination</option>
                      <option value="round_robin">Round-Robin</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!tourneyTitle.trim()) return;
                      void props.onCreateTournament({
                        title: tourneyTitle.trim(),
                        sport: tourneySport,
                        format: tourneyFormat,
                        tier: 'national',
                        maxPlayers: 8,
                        entryFee: 0,
                        prizeCoins: 750,
                      });
                      setTourneyTitle('');
                    }}
                    className="flex w-full items-center justify-center gap-1 rounded bg-emerald-400 py-1.5 text-[11px] font-bold text-slate-950"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Host Tournament (750 Coin Prize)
                  </button>
                </>
              )}
            </div>

            {/* Active Tournament List */}
            <div className="space-y-2">
              {props.tournaments.length === 0 ? (
                <div className="rounded border border-slate-800 bg-slate-900/60 p-3 text-center text-[11px] text-slate-400">
                  No open tournaments yet. Create one above!
                </div>
              ) : (
                props.tournaments.map((t) => {
                  const entries = props.tournamentEntries[t.id] ?? [];
                  return (
                    <div key={t.id} className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-1.5">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="font-semibold text-white">{t.title}</div>
                          <div className="text-[10px] text-slate-400">
                            {getSportLabel(t.sport)} · {t.format.replace('_', ' ')} · {t.entryCount}/{t.maxPlayers} players
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-amber-300">+{t.prizeCoins}</span>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => void props.onRegisterTournament(t)}
                          className="rounded bg-sky-500 px-2.5 py-1 text-[10px] font-bold text-slate-950"
                        >
                          Enter
                        </button>
                        <button
                          type="button"
                          onClick={() => void props.onLoadEntries(t.id)}
                          className="rounded border border-slate-700 bg-slate-950 px-2.5 py-1 text-[10px] text-slate-300"
                        >
                          Bracket ({entries.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            props.onSelectSport(t.sport);
                            onClose();
                          }}
                          className="rounded border border-emerald-500/40 bg-emerald-950/40 px-2.5 py-1 text-[10px] text-emerald-200"
                        >
                          Play Court
                        </button>
                      </div>
                      {entries.length > 0 && (
                        <div className="border-t border-slate-800 pt-1.5 space-y-0.5 text-[10px] text-slate-300">
                          {entries.map((e) => (
                            <div key={e.ownerId} className="flex justify-between">
                              <span>{e.displayName} ({e.nationality})</span>
                              <span className="font-mono text-sky-300">{e.rating}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* === ONLINE MULTIPLAYER === */}
        {openTab === 'multiplayer' && (
          <div className="space-y-3">
            {!props.userEmail ? (
              <div className="rounded-md border border-sky-500/40 bg-sky-950/30 p-4 text-center space-y-2.5">
                <Globe className="mx-auto h-7 w-7 text-sky-300" />
                <div className="font-semibold text-white">Real Online Multiplayer</div>
                <p className="text-[11px] text-slate-300">
                  Sign in with your Google or Apple account to create or join live rooms with real players, sync match scores, and rank on the global leaderboard. AI is never presented as an online user.
                </p>
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={props.onSignIn}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-white px-4 py-1.5 text-xs font-bold text-slate-950"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Sign In with Google
                  </button>
                  {props.onSignInApple && (
                    <button
                      type="button"
                      onClick={props.onSignInApple}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-slate-500 bg-black px-4 py-1.5 text-xs font-bold text-white"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      Sign In with Apple
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="flex gap-1">
                  {(['rooms', 'leaderboard', 'history'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => {
                        setOnlineSubTab(tab);
                        props.onRefreshOnline();
                      }}
                      className={`flex-1 rounded py-1 text-[10px] font-bold uppercase ${
                        onlineSubTab === tab
                          ? 'bg-cyan-400 text-slate-950'
                          : 'border border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {onlineSubTab === 'rooms' && (
                  <div className="space-y-2.5">
                    {props.activeRoom ? (
                      <div className="rounded-md border border-emerald-400/50 bg-emerald-950/30 p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold text-emerald-300">
                            ROOM {props.activeRoom.roomCode} ({props.activeRoom.status.toUpperCase()})
                          </span>
                          <button
                            type="button"
                            onClick={props.onLeaveRoom}
                            className="text-[10px] text-rose-300 underline"
                          >
                            Leave
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-200">
                          Sport: <strong>{getSportLabel(props.activeRoom.sport)}</strong>
                        </div>
                        <div className="grid grid-cols-2 gap-2 rounded bg-slate-950/80 p-2 text-center font-mono">
                          <div>
                            <div className="text-[9px] text-slate-400">{props.activeRoom.hostName}</div>
                            <div className="text-lg font-black text-sky-300">{props.activeRoom.hostScore}</div>
                          </div>
                          <div>
                            <div className="text-[9px] text-slate-400">
                              {props.activeRoom.guestName ?? 'Waiting for player...'}
                            </div>
                            <div className="text-lg font-black text-amber-300">{props.activeRoom.guestScore}</div>
                          </div>
                        </div>
                        {props.activeRoom.lastAction && (
                          <div className="text-[10px] font-mono text-slate-300">
                            Last event: {props.activeRoom.lastAction}
                          </div>
                        )}
                        {props.activeRoom.status === 'playing' && (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => void props.onSendRoomPoint(1, 0, 'Point scored by host')}
                              className="flex-1 rounded bg-sky-500 py-1 text-[10px] font-bold text-slate-950"
                            >
                              +1 Host
                            </button>
                            <button
                              type="button"
                              onClick={() => void props.onSendRoomPoint(0, 1, 'Point scored by guest')}
                              className="flex-1 rounded bg-amber-400 py-1 text-[10px] font-bold text-slate-950"
                            >
                              +1 Guest
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => void props.onCreateRoom(props.activeSport, 'casual')}
                            className="rounded bg-cyan-400 py-1.5 text-[10px] font-bold text-slate-950"
                          >
                            Host Public Room
                          </button>
                          <button
                            type="button"
                            onClick={() => void props.onCreateRoom(props.activeSport, 'private')}
                            className="rounded border border-cyan-400/50 bg-slate-900 py-1.5 text-[10px] font-bold text-cyan-200"
                          >
                            Host Private Code
                          </button>
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            maxLength={6}
                            placeholder="Enter 6-char room code"
                            value={roomCodeInput}
                            onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                            className="flex-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (roomCodeInput.trim().length === 6) {
                                void props.onJoinRoom(roomCodeInput.trim());
                              }
                            }}
                            className="rounded bg-emerald-400 px-3 py-1 text-[10px] font-bold text-slate-950"
                          >
                            Join
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[10px] text-slate-400">
                            <span>Open Waiting Rooms ({props.openRooms.length})</span>
                            <button type="button" onClick={props.onRefreshOnline} className="text-sky-300 underline">
                              Refresh
                            </button>
                          </div>
                          {props.openRooms.length === 0 ? (
                            <div className="rounded border border-slate-800 bg-slate-900/60 p-3 text-center text-[10px] text-slate-400">
                              No other players waiting right now. Host a room and share its code!
                            </div>
                          ) : (
                            props.openRooms.map((r) => (
                              <div key={r.id} className="flex items-center justify-between rounded border border-slate-800 bg-slate-900 px-2.5 py-2">
                                <div>
                                  <div className="font-semibold text-white">{r.hostName}</div>
                                  <div className="text-[10px] font-mono text-slate-400">
                                    {getSportLabel(r.sport)} · {r.roomCode}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void props.onJoinRoom(r.id)}
                                  className="rounded bg-emerald-400 px-2.5 py-1 text-[10px] font-bold text-slate-950"
                                >
                                  Join
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {onlineSubTab === 'leaderboard' && (
                  <div className="space-y-1">
                    {props.leaderboard.length === 0 ? (
                      <div className="text-center text-slate-400 py-4">No ranked players yet.</div>
                    ) : (
                      props.leaderboard.map((row, idx) => (
                        <div key={row.ownerId} className="flex items-center justify-between rounded border border-slate-800 bg-slate-900 px-2.5 py-1.5">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-amber-300 w-5">#{idx + 1}</span>
                            <div>
                              <div className="font-semibold text-white">{row.displayName}</div>
                              <div className="text-[9px] text-slate-400">
                                {row.nationality} · Lv.{row.level} · {row.wins}W-{row.losses}L
                              </div>
                            </div>
                          </div>
                          <span className="font-mono text-xs font-bold text-sky-300">{row.rating}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {onlineSubTab === 'history' && (
                  <div className="space-y-1">
                    {props.matchHistory.length === 0 ? (
                      <div className="text-center text-slate-400 py-4">Play matches to build your history.</div>
                    ) : (
                      props.matchHistory.map((m) => (
                        <div key={m.id} className="flex items-center justify-between rounded border border-slate-800 bg-slate-900 px-2.5 py-1.5">
                          <div>
                            <div className="font-semibold text-white">
                              {getSportLabel(m.sport)} vs {m.opponentName}
                            </div>
                            <div className="text-[10px] font-mono text-slate-400">
                              {m.playerScore} - {m.opponentScore} · +{m.xpEarned} XP · +{m.coinsEarned}c
                            </div>
                          </div>
                          <span className={`font-mono text-[10px] font-bold ${m.won ? 'text-emerald-300' : 'text-rose-300'}`}>
                            {m.won ? 'WIN' : 'LOSS'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* === SETTINGS & CONTROLS === */}
        {openTab === 'settings' && (
          <div className="space-y-3">
            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">Account</div>
              {props.userEmail ? (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-200 truncate">{props.userEmail}</span>
                  <button
                    type="button"
                    onClick={props.onSignOut}
                    className="flex items-center gap-1 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] text-rose-300"
                  >
                    <LogOut className="h-3 w-3" />
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={props.onSignIn}
                  className="flex w-full items-center justify-center gap-1.5 rounded bg-sky-400 py-1.5 text-[11px] font-bold text-slate-950"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In with Google (Cloud Sync)
                </button>
              )}
            </div>

            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-sky-300">AI Difficulty</div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ['beginner', 'Beginner'],
                    ['amateur', 'Amateur'],
                    ['professional', 'Professional'],
                    ['worldClass', 'World Class'],
                  ] as Array<[DifficultyLevel, string]>
                ).map(([d, label]) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => props.onChangeDifficulty(d)}
                    className={`rounded py-1 text-[10px] font-bold uppercase ${
                      props.difficulty === d
                        ? 'bg-emerald-400 text-slate-950'
                        : 'border border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300">Graphics &amp; FPS (Free Fire Style)</div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    ['low', 'Smooth'],
                    ['medium', 'Standard'],
                    ['high', 'Ultra'],
                    ['ultra', 'Max'],
                  ] as Array<[GraphicsQuality, string]>
                ).map(([q, label]) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => props.onChangeGraphicsQuality(q)}
                    className={`rounded py-1 text-[10px] font-bold uppercase ${
                      props.graphicsQuality === q
                        ? 'bg-amber-400 text-slate-950'
                        : 'border border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {props.onChangeFpsMode && (
                <div className="space-y-1 pt-1">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">High FPS Mode</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        ['normal', 'Normal (30)'],
                        ['high', 'High (60)'],
                        ['max', 'Max / Uncapped'],
                      ] as Array<['normal' | 'high' | 'max', string]>
                    ).map(([m, label]) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => props.onChangeFpsMode?.(m)}
                        className={`rounded py-1 text-[10px] font-bold ${
                          (props.fpsMode ?? 'high') === m
                            ? 'bg-emerald-400 text-slate-950'
                            : 'border border-slate-700 bg-slate-950 text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-md border border-slate-800 bg-slate-900 p-2.5 space-y-2">
              <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-300">
                Touch Controls & Layout
              </div>
              <label className="block space-y-1 text-[10px] text-slate-400">
                <span>Joystick Sensitivity: {props.touchSensitivity.toFixed(1)}x</span>
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.1}
                  value={props.touchSensitivity}
                  onChange={(e) => props.onChangeSensitivity(Number(e.target.value))}
                  className="w-full"
                />
              </label>
              <div className="grid grid-cols-3 gap-1">
                {(['standard', 'compact', 'lefty'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => props.onChangeLayoutPreset(p)}
                    className={`rounded py-1 text-[10px] font-bold uppercase ${
                      props.layoutPreset === p
                        ? 'bg-amber-400 text-slate-950'
                        : 'border border-slate-700 bg-slate-950 text-slate-300'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
