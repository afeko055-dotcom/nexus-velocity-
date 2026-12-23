import React, { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Coins,
  Eye,
  Flag,
  Gamepad2,
  Globe,
  MessageSquare,
  Plus,
  Send,
  Shield,
  ShoppingBag,
  Sliders,
  Trophy,
  User,
  Users,
  VolumeX,
  X,
} from 'lucide-react';
import { BoardGamesHub } from './boardGames/BoardGamesHub';
import {
  createInviteCode,
  CustomMatchConfig,
  PLATFORM_UTILITY_STORE,
  SPORT_MODES,
  VETERANS_DIVISIONS,
} from './sportModes';
import { AI_OPPONENT_NAMES, PlayerCareerData } from './sportsCatalog';
import type { DifficultyLevel, GraphicsQuality, SportId, TimeOfDayPreset } from './types';

export type HubTab =
  | 'sports'
  | 'boardgames'
  | 'tournaments'
  | 'spectate'
  | 'custom'
  | 'social'
  | 'store'
  | 'profile';

type TournamentFormat =
  | 'knockout'
  | 'double_elimination'
  | 'round_robin'
  | 'league'
  | 'group_knockout'
  | 'custom';

interface LocalFixture {
  id: string;
  round: string;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  winner: string | null;
}

interface LocalTournament {
  id: string;
  title: string;
  sport: SportId;
  format: TournamentFormat;
  teams: string[];
  fixtures: LocalFixture[];
  champion: string | null;
  createdAt: number;
}

interface SocialFriend {
  id: string;
  handle: string;
  rating: number;
  status: 'Online' | 'In Match' | 'Away';
  muted?: boolean;
  blocked?: boolean;
}

interface ChatMessage {
  id: string;
  channel: string;
  sender: string;
  text: string;
  time: string;
  system?: boolean;
}

const TOURNAMENT_KEY = 'umsw_local_tournaments_v1';
const CUSTOM_KEY = 'umsw_custom_lobbies_v1';
const UTIL_OWNED_KEY = 'umsw_owned_utilities_v1';
const SOCIAL_KEY = 'umsw_social_state_v1';

const SPORT_CARDS: { id: SportId; label: string; badge: string; desc: string }[] = [
  { id: 'soccer', label: 'Football', badge: '11v11 / Pens / FK', desc: 'Full pitch, penalties, free kicks, training & cups.' },
  { id: 'basketball', label: 'Basketball', badge: '5v5 / 3PT / 3v3', desc: 'Full court, 3-pt contest, free throws, 1v1 & 3v3.' },
  { id: 'tennis', label: 'Tennis', badge: 'Singles / Doubles / Vet', desc: 'Serving rules, tie-breaks, mixed doubles & veterans.' },
  { id: 'squash', label: 'Squash', badge: '1v1 / 2v2', desc: 'Glass court, red tin/out lines, boasts, drops & lets.' },
  { id: 'table_tennis', label: 'Table Tennis', badge: 'ITTF 11-pt', desc: 'Own-side serve bounce, lets, 2-pt rotation, spin & deuce.' },
  { id: 'badminton', label: 'Badminton', badge: '21-pt', desc: 'Shuttle drag physics, smashes, drops & clears.' },
  { id: 'volleyball', label: 'Volleyball', badge: '2v2', desc: '3-touch rallies, spikes, blocks, digs & rotation.' },
  { id: 'golf', label: 'Golf', badge: 'Course', desc: 'Club loft, wind compensation & precision putting.' },
];

const PROFANITY_LIST = ['badword', 'idiot', 'cheat', 'scam', 'stupid', 'hate'];

function sanitizeChat(text: string): { clean: string; flagged: boolean } {
  let clean = text;
  let flagged = false;
  for (const w of PROFANITY_LIST) {
    const re = new RegExp(`\\b${w}\\b`, 'gi');
    if (re.test(clean)) {
      flagged = true;
      clean = clean.replace(re, '****');
    }
  }
  return { clean, flagged };
}

function buildFixturesForTournament(format: TournamentFormat, teams: string[]): LocalFixture[] {
  const fixtures: LocalFixture[] = [];
  if (format === 'round_robin' || format === 'league' || format === 'group_knockout') {
    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        fixtures.push({
          id: `rr-${i}-${j}`,
          round: format === 'group_knockout' ? 'Group Stage' : 'Matchday',
          home: teams[i],
          away: teams[j],
          homeScore: null,
          awayScore: null,
          winner: null,
        });
      }
    }
    if (format === 'group_knockout' && teams.length >= 2) {
      fixtures.push({
        id: 'ko-final',
        round: 'Grand Final',
        home: 'TBD (1st)',
        away: 'TBD (2nd)',
        homeScore: null,
        awayScore: null,
        winner: null,
      });
    }
  } else {
    // Knockout / Double Elim / Custom opening round
    const count = Math.floor(teams.length / 2);
    for (let i = 0; i < count; i++) {
      fixtures.push({
        id: `r1-${i}`,
        round: count === 4 ? 'Quarter-Final' : count === 2 ? 'Semi-Final' : 'Round 1',
        home: teams[i * 2],
        away: teams[i * 2 + 1],
        homeScore: null,
        awayScore: null,
        winner: null,
      });
    }
    if (count === 4) {
      fixtures.push({ id: 'sf-0', round: 'Semi-Final', home: 'TBD', away: 'TBD', homeScore: null, awayScore: null, winner: null });
      fixtures.push({ id: 'sf-1', round: 'Semi-Final', home: 'TBD', away: 'TBD', homeScore: null, awayScore: null, winner: null });
    }
    if (format === 'double_elimination') {
      fixtures.push({ id: 'lb-0', round: 'Lower Bracket', home: 'TBD (L1)', away: 'TBD (L2)', homeScore: null, awayScore: null, winner: null });
    }
    fixtures.push({ id: 'final', round: 'Final', home: 'TBD', away: 'TBD', homeScore: null, awayScore: null, winner: null });
  }
  return fixtures;
}

function advanceBracket(t: LocalTournament): LocalTournament {
  const fixtures = t.fixtures.map((f) => ({ ...f }));
  let champion = t.champion;

  if (t.format === 'group_knockout') {
    const groupDone = fixtures.filter((f) => f.round === 'Group Stage').every((f) => f.winner);
    const fin = fixtures.find((f) => f.id === 'ko-final');
    if (groupDone && fin && fin.home.startsWith('TBD')) {
      const pts = new Map<string, number>();
      t.teams.forEach((tm) => pts.set(tm, 0));
      for (const f of fixtures) {
        if (f.round === 'Group Stage' && f.winner) {
          pts.set(f.winner, (pts.get(f.winner) ?? 0) + 3);
        }
      }
      const ranked = [...pts.entries()].sort((a, b) => b[1] - a[1]);
      fin.home = ranked[0]?.[0] ?? t.teams[0];
      fin.away = ranked[1]?.[0] ?? t.teams[1];
    }
    if (fin?.winner) champion = fin.winner;
    return { ...t, fixtures, champion };
  }

  if (t.format === 'round_robin' || t.format === 'league') {
    if (fixtures.every((f) => f.winner)) {
      const pts = new Map<string, number>();
      t.teams.forEach((tm) => pts.set(tm, 0));
      for (const f of fixtures) {
        if (f.winner) pts.set(f.winner, (pts.get(f.winner) ?? 0) + 3);
      }
      champion = [...pts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    }
    return { ...t, fixtures, champion };
  }

  // Knockout / Double Elimination
  const r1 = fixtures.filter((f) => f.id.startsWith('r1-'));
  const sf0 = fixtures.find((f) => f.id === 'sf-0');
  const sf1 = fixtures.find((f) => f.id === 'sf-1');
  const fin = fixtures.find((f) => f.id === 'final');
  const lb0 = fixtures.find((f) => f.id === 'lb-0');

  if (sf0 && r1[0]?.winner && r1[1]?.winner) {
    sf0.home = r1[0].winner;
    sf0.away = r1[1].winner;
  }
  if (sf1 && r1[2]?.winner && r1[3]?.winner) {
    sf1.home = r1[2].winner;
    sf1.away = r1[3].winner;
  }
  if (lb0 && r1[0]?.winner && r1[1]?.winner) {
    lb0.home = r1[0].winner === r1[0].home ? r1[0].away : r1[0].home;
    lb0.away = r1[1].winner === r1[1].home ? r1[1].away : r1[1].home;
  }
  if (fin) {
    if (sf0 && sf1) {
      if (sf0.winner) fin.home = sf0.winner;
      if (sf1.winner) fin.away = sf1.winner;
    } else if (r1.length >= 2) {
      if (r1[0]?.winner) fin.home = r1[0].winner;
      if (r1[1]?.winner) fin.away = r1[1].winner;
    }
    if (fin.winner) champion = fin.winner;
  }

  return { ...t, fixtures, champion };
}

function makeSeededTournaments(playerName: string): LocalTournament[] {
  const teams1 = [playerName || 'You', 'Marcus Vance', 'Elena Rostova', 'Kenji Takahashi'];
  const teams2 = [playerName || 'You', 'Luka Petrov', 'Sofia Mendes', 'Devon Cole'];
  return [
    {
      id: 'tourney-seed-1',
      title: 'Champions Premier Cup',
      sport: 'soccer',
      format: 'knockout',
      teams: teams1,
      fixtures: buildFixturesForTournament('knockout', teams1),
      champion: null,
      createdAt: Date.now() - 86400000,
    },
    {
      id: 'tourney-seed-2',
      title: 'Grand Slam Masters',
      sport: 'tennis',
      format: 'round_robin',
      teams: teams2,
      fixtures: buildFixturesForTournament('round_robin', teams2),
      champion: null,
      createdAt: Date.now() - 43200000,
    },
  ];
}

export interface PlatformHubModalProps {
  open: boolean;
  initialTab: HubTab;
  activeSport: SportId;
  profile: PlayerCareerData;
  difficulty: DifficultyLevel;
  graphicsQuality: GraphicsQuality;
  timeOfDay: TimeOfDayPreset;
  onClose: () => void;
  onChangeDifficulty: (d: DifficultyLevel) => void;
  onChangeGraphicsQuality: (q: GraphicsQuality) => void;
  onChangeTimeOfDay: (t: TimeOfDayPreset) => void;
  onLaunchSportMode: (
    sport: SportId,
    modeId: string,
    config?: { targetScore?: number; durationSec?: number; division?: string; opponentName?: string },
  ) => void;
  onSpendCoins: (amount: number, reason: string) => boolean;
  onRewardCoins: (amount: number) => void;
  onOpenDrawer: (drawer: 'store' | 'studio' | 'tournaments' | 'multiplayer' | 'settings') => void;
  onlineRoomCount: number;
  userSignedIn: boolean;
}

export const PlatformHubModal: React.FC<PlatformHubModalProps> = ({
  open,
  initialTab,
  activeSport,
  profile,
  difficulty,
  graphicsQuality,
  timeOfDay,
  onClose,
  onChangeDifficulty,
  onChangeGraphicsQuality,
  onChangeTimeOfDay,
  onLaunchSportMode,
  onSpendCoins,
  onRewardCoins,
  onOpenDrawer,
  onlineRoomCount,
  userSignedIn,
}) => {
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [selectedSport, setSelectedSport] = useState<SportId | null>(null);
  const [selectedMode, setSelectedMode] = useState<string>('');
  const [selectedDivision, setSelectedDivision] = useState<string>(VETERANS_DIVISIONS[0]);
  const [selectedOpponent, setSelectedOpponent] = useState<string>(AI_OPPONENT_NAMES.soccer[0]);
  const [customTarget, setCustomTarget] = useState<number>(11);
  const [customDuration, setCustomDuration] = useState<number>(75);

  // Tournaments state
  const [tournaments, setTournaments] = useState<LocalTournament[]>(() => {
    try {
      const raw = localStorage.getItem(TOURNAMENT_KEY);
      if (raw) return JSON.parse(raw) as LocalTournament[];
    } catch {}
    return makeSeededTournaments(profile.displayName);
  });
  const [activeTourneyId, setActiveTourneyId] = useState<string>('');
  const [newTTitle, setNewTTitle] = useState('');
  const [newTSport, setNewTSport] = useState<SportId>('tennis');
  const [newTFormat, setNewTFormat] = useState<TournamentFormat>('knockout');

  // Spectate state
  const [spectateCam, setSpectateCam] = useState<'Broadcast' | 'Sideline' | 'Endline' | 'Overhead'>('Broadcast');
  const [spectateMatchId, setSpectateMatchId] = useState<string>('demo-1');

  // Custom Games state
  const [customLobbies, setCustomLobbies] = useState<CustomMatchConfig[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_KEY);
      if (raw) return JSON.parse(raw) as CustomMatchConfig[];
    } catch {}
    return [];
  });
  const [cTitle, setCTitle] = useState('Friday Friendly Cup');
  const [cSport, setCSport] = useState<SportId>('soccer');
  const [cMode, setCMode] = useState<string>('full_match');
  const [cParticipants, setCParticipants] = useState<number>(2);
  const [cAccess, setCAccess] = useState<'public' | 'private'>('private');
  const [cTheme, setCTheme] = useState<'golden' | 'day' | 'night'>('golden');

  // Store utilities state
  const [ownedUtilities, setOwnedUtilities] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(UTIL_OWNED_KEY);
      if (raw) return JSON.parse(raw) as string[];
    } catch {}
    return [];
  });
  const [storeNotice, setStoreNotice] = useState<string | null>(null);

  // Social state
  const [friends, setFriends] = useState<SocialFriend[]>(() => {
    try {
      const raw = localStorage.getItem(SOCIAL_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.friends)) return parsed.friends;
      }
    } catch {}
    return [
      { id: 'f1', handle: 'Ariana_V', rating: 1340, status: 'Online' },
      { id: 'f2', handle: 'Kenji_Ace', rating: 1412, status: 'In Match' },
      { id: 'f3', handle: 'Marcus_GK', rating: 1295, status: 'Away' },
    ];
  });
  const [chatChannel, setChatChannel] = useState<'Global' | 'Team' | 'Group' | 'Tournament' | 'Private'>('Global');
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'm1', channel: 'Global', sender: 'System', text: 'Welcome to Player Chat. Keep messages respectful and never share private contact info.', time: 'Now', system: true },
    { id: 'm2', channel: 'Tournament', sender: 'Ariana_V', text: 'Anyone ready for the Champions Cup semi-finals?', time: '2m ago' },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [lastMsgAt, setLastMsgAt] = useState(0);
  const [chatNotice, setChatNotice] = useState<string | null>(null);
  const [safeChatOnly, setSafeChatOnly] = useState(true);
  const [allowInvites, setAllowInvites] = useState(true);
  const [addFriendInput, setAddFriendInput] = useState('');
  const [notifications, setNotifications] = useState<string[]>([
    'Local Tournament bracket ready for Champions Premier Cup.',
    'Daily tip: Use Q to switch athletes in team sports.',
  ]);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    try {
      localStorage.setItem(TOURNAMENT_KEY, JSON.stringify(tournaments));
    } catch {}
  }, [tournaments]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_KEY, JSON.stringify(customLobbies));
    } catch {}
  }, [customLobbies]);

  useEffect(() => {
    try {
      localStorage.setItem(UTIL_OWNED_KEY, JSON.stringify(ownedUtilities));
    } catch {}
  }, [ownedUtilities]);

  useEffect(() => {
    try {
      localStorage.setItem(SOCIAL_KEY, JSON.stringify({ friends }));
    } catch {}
  }, [friends]);

  const activeTourney = useMemo(
    () => tournaments.find((t) => t.id === activeTourneyId) ?? tournaments[0] ?? null,
    [activeTourneyId, tournaments],
  );

  const standings = useMemo(() => {
    if (!activeTourney) return [];
    const map = new Map<string, { team: string; p: number; w: number; l: number; pts: number }>();
    activeTourney.teams.forEach((tm) => map.set(tm, { team: tm, p: 0, w: 0, l: 0, pts: 0 }));
    for (const f of activeTourney.fixtures) {
      if (!f.winner || f.home.startsWith('TBD') || f.away.startsWith('TBD')) continue;
      const h = map.get(f.home);
      const a = map.get(f.away);
      if (h) {
        h.p += 1;
        if (f.winner === f.home) { h.w += 1; h.pts += 3; } else h.l += 1;
      }
      if (a) {
        a.p += 1;
        if (f.winner === f.away) { a.w += 1; a.pts += 3; } else a.l += 1;
      }
    }
    return [...map.values()].sort((a, b) => b.pts - a.pts || b.w - a.w);
  }, [activeTourney]);

  if (!open) return null;

  const openSportModes = (sp: SportId) => {
    setSelectedSport(sp);
    setSelectedMode(SPORT_MODES[sp][0].id);
    setSelectedOpponent(AI_OPPONENT_NAMES[sp][0]);
  };

  const handleLaunchMode = () => {
    if (!selectedSport) return;
    onLaunchSportMode(selectedSport, selectedMode || SPORT_MODES[selectedSport][0].id, {
      division: selectedMode === 'veterans' ? selectedDivision : undefined,
      targetScore: customTarget,
      durationSec: customDuration,
      opponentName: selectedOpponent,
    });
    setSelectedSport(null);
    onClose();
  };

  const handleCreateTournament = () => {
    const title = newTTitle.trim() || `${newTSport.toUpperCase()} Championship`;
    const opps = AI_OPPONENT_NAMES[newTSport].slice(0, 3);
    const teams = [profile.displayName || 'You', ...opps];
    const t: LocalTournament = {
      id: `t-${Date.now()}`,
      title,
      sport: newTSport,
      format: newTFormat,
      teams,
      fixtures: buildFixturesForTournament(newTFormat, teams),
      champion: null,
      createdAt: Date.now(),
    };
    setTournaments((prev) => [t, ...prev]);
    setActiveTourneyId(t.id);
    setNewTTitle('');
  };

  const handleSimFixture = (fixtureId: string) => {
    if (!activeTourney) return;
    const updatedFixtures = activeTourney.fixtures.map((f) => {
      if (f.id !== fixtureId || f.winner || f.home.startsWith('TBD') || f.away.startsWith('TBD')) return f;
      const hs = 1 + Math.floor(Math.random() * 4);
      let as = 1 + Math.floor(Math.random() * 4);
      if (hs === as) as += Math.random() > 0.5 ? 1 : -1;
      if (as < 0) as = 0;
      const winner = hs > as ? f.home : f.away;
      return { ...f, homeScore: hs, awayScore: as, winner };
    });
    const next = advanceBracket({ ...activeTourney, fixtures: updatedFixtures });
    setTournaments((prev) => prev.map((t) => (t.id === next.id ? next : t)));
    if (next.champion && !activeTourney.champion) {
      setNotifications((prev) => [`Champion crowned in ${next.title}: ${next.champion}!`, ...prev].slice(0, 8));
      if (next.champion === (profile.displayName || 'You')) onRewardCoins(120);
    }
  };

  const handleCreateCustom = () => {
    const lobby: CustomMatchConfig = {
      id: `cm-${Date.now()}`,
      title: cTitle.trim() || 'Custom Match',
      sport: cSport,
      modeId: cMode,
      participants: cParticipants,
      difficulty,
      durationSec: customDuration,
      targetScore: customTarget,
      stadiumTheme: cTheme,
      access: cAccess,
      inviteCode: createInviteCode(),
      division: cMode === 'veterans' ? selectedDivision : undefined,
    };
    setCustomLobbies((prev) => [lobby, ...prev]);
    setNotifications((prev) => [`Created custom lobby "${lobby.title}" (Code: ${lobby.inviteCode})`, ...prev].slice(0, 8));
  };

  const handleBuyUtility = (itemId: string, price: number, name: string) => {
    if (ownedUtilities.includes(itemId)) {
      setStoreNotice(`${name} is already owned.`);
      return;
    }
    const ok = onSpendCoins(price, name);
    if (!ok) {
      setStoreNotice('Not enough virtual coins. Play matches, tournaments, or board games to earn more.');
      return;
    }
    setOwnedUtilities((prev) => [...prev, itemId]);
    setStoreNotice(`Purchased ${name} with virtual coins!`);
  };

  const handleSendChat = () => {
    const trimmed = chatInput.trim();
    if (!trimmed) return;
    const now = Date.now();
    if (now - lastMsgAt < 2500) {
      setChatNotice('Cooldown active — wait 2.5s between messages to prevent spam.');
      return;
    }
    const { clean, flagged } = sanitizeChat(trimmed);
    if (safeChatOnly && flagged) {
      setChatNotice('Message filtered for safe, respectful chat.');
    } else {
      setChatNotice(null);
    }
    setMessages((prev) => [
      ...prev,
      {
        id: `m-${now}`,
        channel: chatChannel,
        sender: profile.displayName || 'Athlete',
        text: safeChatOnly ? clean : trimmed,
        time: 'Just now',
      },
    ].slice(-40));
    setChatInput('');
    setLastMsgAt(now);
  };

  const handleAddFriend = () => {
    const h = addFriendInput.trim();
    if (!h) return;
    setFriends((prev) => [
      ...prev,
      { id: `f-${Date.now()}`, handle: h.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 18) || 'Player', rating: 1200, status: 'Online' },
    ]);
    setAddFriendInput('');
    setNotifications((prev) => [`Friend request sent to ${h}.`, ...prev].slice(0, 8));
  };

  const NAV: { id: HubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'sports', label: 'Sports', icon: Gamepad2 },
    { id: 'boardgames', label: 'Board Games', icon: Trophy },
    { id: 'tournaments', label: 'Tournaments', icon: Trophy },
    { id: 'spectate', label: 'Spectate', icon: Eye },
    { id: 'custom', label: 'Custom Games', icon: Sliders },
    { id: 'social', label: 'Social', icon: MessageSquare },
    { id: 'store', label: 'Store', icon: ShoppingBag },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const activeModeDef = selectedSport
    ? SPORT_MODES[selectedSport].find((m) => m.id === selectedMode) ?? SPORT_MODES[selectedSport][0]
    : null;

  return (
    <div
      data-ui-control="true"
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-2 sm:p-4"
    >
      <div className="flex flex-col w-full max-w-6xl max-h-[94vh] rounded-2xl border border-slate-600/80 bg-slate-950 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <div className="text-sm sm:text-base font-black tracking-wide text-white uppercase">
              Ultimate Multi-Sports <span className="text-amber-400">Hub</span>
            </div>
            <span className="hidden sm:inline rounded bg-slate-800 px-2 py-0.5 text-[10px] font-mono text-slate-300">
              Match Paused
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-1 text-xs font-bold text-amber-300">
              <Coins className="h-3.5 w-3.5" />
              <span>{profile.coins}</span>
            </div>
            <button
              type="button"
              onClick={() => { onClose(); onOpenDrawer('multiplayer'); }}
              className="hidden sm:flex items-center gap-1 rounded-lg border border-cyan-500/50 bg-cyan-950/50 px-2.5 py-1 text-[11px] font-bold text-cyan-200 hover:bg-cyan-900/60 cursor-pointer"
            >
              <Globe className="h-3.5 w-3.5" />
              Online ({onlineRoomCount})
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-1 text-xs font-black text-slate-950 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Resume
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800 bg-slate-900/70 px-3 py-2">
          {NAV.map((n) => {
            const Icon = n.icon;
            const active = tab === n.id;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => { setTab(n.id); if (n.id !== 'sports') setSelectedSport(null); }}
                className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  active ? 'bg-amber-400 text-slate-950' : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {n.label}
              </button>
            );
          })}
        </div>

        {/* Main Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* SPORTS + DEDICATED MODE SELECTION */}
          {tab === 'sports' && !selectedSport && (
            <div className="space-y-3">
              <div className="text-xs text-slate-400">
                Select a discipline to open its dedicated <strong className="text-white">Game Modes</strong> screen before entering the arena.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {SPORT_CARDS.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => openSportModes(sp.id)}
                    className={`text-left rounded-xl border p-4 transition-colors cursor-pointer ${
                      activeSport === sp.id
                        ? 'bg-emerald-950/35 border-emerald-400'
                        : 'bg-slate-900 border-slate-700 hover:border-amber-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-black text-white">{sp.label}</span>
                      <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-amber-300">{sp.badge}</span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{sp.desc}</p>
                    <div className="mt-3 text-[11px] font-bold text-sky-300">
                      {SPORT_MODES[sp.id].length} Game Modes →
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'sports' && selectedSport && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-amber-300 font-bold">Mode Selection</div>
                  <h2 className="text-xl font-black text-white capitalize">
                    {selectedSport === 'soccer' ? 'Football' : selectedSport}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSport(null)}
                  className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  ← All Sports
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {SPORT_MODES[selectedSport].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMode(m.id)}
                    className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                      selectedMode === m.id
                        ? 'bg-sky-950/60 border-sky-400 shadow'
                        : 'bg-slate-900 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-sm font-black text-white">{m.label}</span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">{m.badge}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-300 leading-snug">{m.desc}</p>
                    {m.supportsSwitch && (
                      <div className="mt-1.5 text-[10px] font-semibold text-emerald-300">Player Switch: Q</div>
                    )}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 rounded-xl border border-slate-700 bg-slate-900 p-4 text-xs">
                <label className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Opponent</span>
                  <select
                    value={selectedOpponent}
                    onChange={(e) => setSelectedOpponent(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                  >
                    {AI_OPPONENT_NAMES[selectedSport].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">AI Difficulty</span>
                  <select
                    value={difficulty}
                    onChange={(e) => onChangeDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="amateur">Amateur</option>
                    <option value="professional">Professional</option>
                    <option value="worldClass">World Class</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Graphics</span>
                  <select
                    value={graphicsQuality}
                    onChange={(e) => onChangeGraphicsQuality(e.target.value as GraphicsQuality)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="ultra">Ultra</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[10px] uppercase font-bold text-slate-400">Stadium Time</span>
                  <select
                    value={timeOfDay}
                    onChange={(e) => onChangeTimeOfDay(e.target.value as TimeOfDayPreset)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                  >
                    <option value="golden">Golden Hour</option>
                    <option value="day">Daylight</option>
                    <option value="night">Night Lights</option>
                  </select>
                </label>

                {activeModeDef?.configurableDivision && (
                  <label className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-amber-300">Veterans Age Division</span>
                    <select
                      value={selectedDivision}
                      onChange={(e) => setSelectedDivision(e.target.value)}
                      className="w-full rounded-lg border border-amber-500/50 bg-slate-950 px-2.5 py-2 text-white"
                    >
                      {VETERANS_DIVISIONS.map((div) => (
                        <option key={div} value={div}>{div}</option>
                      ))}
                    </select>
                  </label>
                )}

                {selectedMode === 'custom' && (
                  <>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Target Score</span>
                      <input
                        type="number"
                        min={5}
                        max={50}
                        value={customTarget}
                        onChange={(e) => setCustomTarget(Number(e.target.value) || 11)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-[10px] uppercase font-bold text-slate-400">Half / Quarter (sec)</span>
                      <input
                        type="number"
                        min={20}
                        max={300}
                        value={customDuration}
                        onChange={(e) => setCustomDuration(Number(e.target.value) || 75)}
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                      />
                    </label>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-400">
                  Selected: <strong className="text-white">{activeModeDef?.label}</strong>
                  {selectedMode === 'veterans' ? ` • ${selectedDivision}` : ''}
                </div>
                <button
                  type="button"
                  onClick={handleLaunchMode}
                  className="rounded-xl bg-emerald-400 hover:bg-emerald-300 px-6 py-2.5 text-sm font-black text-slate-950 cursor-pointer"
                >
                  Start Match
                </button>
              </div>
            </div>
          )}

          {/* BOARD GAMES */}
          {tab === 'boardgames' && (
            <BoardGamesHub onRewardCoins={onRewardCoins} />
          )}

          {/* TOURNAMENTS */}
          {tab === 'tournaments' && (
            <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4">
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-700 bg-slate-900 p-3 space-y-2">
                  <div className="text-xs font-black uppercase tracking-wider text-amber-300">Create Tournament</div>
                  <input
                    value={newTTitle}
                    onChange={(e) => setNewTTitle(e.target.value)}
                    placeholder="Tournament title"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                  <select
                    value={newTSport}
                    onChange={(e) => setNewTSport(e.target.value as SportId)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  >
                    {SPORT_CARDS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  <select
                    value={newTFormat}
                    onChange={(e) => setNewTFormat(e.target.value as TournamentFormat)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="knockout">Knockout Bracket</option>
                    <option value="double_elimination">Double Elimination</option>
                    <option value="round_robin">Round Robin</option>
                    <option value="league">League Table</option>
                    <option value="group_knockout">Group + Knockout</option>
                    <option value="custom">Custom Format</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleCreateTournament}
                    className="w-full flex items-center justify-center gap-1 rounded-lg bg-amber-400 hover:bg-amber-300 py-2 text-xs font-black text-slate-950 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Create Bracket
                  </button>
                  <button
                    type="button"
                    onClick={() => { onClose(); onOpenDrawer('tournaments'); }}
                    className="w-full rounded-lg border border-slate-600 bg-slate-950 py-1.5 text-[11px] font-bold text-sky-300 hover:bg-slate-800 cursor-pointer"
                  >
                    Open Cloud Tournaments (Firebase)
                  </button>
                </div>

                <div className="space-y-1.5">
                  {tournaments.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTourneyId(t.id)}
                      className={`w-full text-left rounded-xl border p-2.5 cursor-pointer ${
                        activeTourney?.id === t.id ? 'border-amber-400 bg-slate-800' : 'border-slate-700 bg-slate-900'
                      }`}
                    >
                      <div className="text-xs font-black text-white">{t.title}</div>
                      <div className="text-[10px] text-slate-400 uppercase mt-0.5">
                        {t.sport} · {t.format.replace(/_/g, ' ')}
                      </div>
                      {t.champion && <div className="text-[10px] text-emerald-300 font-bold mt-1">Champion: {t.champion}</div>}
                    </button>
                  ))}
                </div>
              </div>

              {activeTourney && (
                <div className="space-y-3">
                  <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-lg font-black text-white">{activeTourney.title}</div>
                        <div className="text-xs text-slate-400 capitalize">
                          {activeTourney.sport} • {activeTourney.format.replace(/_/g, ' ')} • Local Bracket
                        </div>
                      </div>
                      {activeTourney.champion && (
                        <div className="rounded-lg border border-emerald-400/50 bg-emerald-950/60 px-3 py-1.5 text-xs font-black text-emerald-200">
                          Champion: {activeTourney.champion}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Fixtures &amp; Bracket Progression</div>
                      {activeTourney.fixtures.map((f) => {
                        const ready = !f.home.startsWith('TBD') && !f.away.startsWith('TBD');
                        return (
                          <div key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs">
                            <span className="text-[10px] font-bold uppercase text-amber-300 w-28">{f.round}</span>
                            <span className="flex-1 font-bold text-white">
                              {f.home} <span className="text-slate-500">vs</span> {f.away}
                            </span>
                            {f.winner ? (
                              <span className="font-mono font-bold text-emerald-300">
                                {f.homeScore} - {f.awayScore} ({f.winner})
                              </span>
                            ) : ready ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleSimFixture(f.id)}
                                  className="rounded bg-sky-600 hover:bg-sky-500 px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                                >
                                  Simulate
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onLaunchSportMode(activeTourney.sport, 'tournament', { opponentName: f.away });
                                    onClose();
                                  }}
                                  className="rounded bg-emerald-500 hover:bg-emerald-400 px-2.5 py-1 text-[11px] font-black text-slate-950 cursor-pointer"
                                >
                                  Play
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-500">Awaiting winners</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-700 bg-slate-900 p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Standings</div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left">
                        <thead className="text-[10px] uppercase text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="py-1.5">Participant</th>
                            <th className="py-1.5 text-center">P</th>
                            <th className="py-1.5 text-center">W</th>
                            <th className="py-1.5 text-center">L</th>
                            <th className="py-1.5 text-right">Pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {standings.map((row) => (
                            <tr key={row.team}>
                              <td className="py-1.5 font-bold text-white">{row.team}</td>
                              <td className="py-1.5 text-center text-slate-300">{row.p}</td>
                              <td className="py-1.5 text-center text-emerald-300">{row.w}</td>
                              <td className="py-1.5 text-center text-rose-300">{row.l}</td>
                              <td className="py-1.5 text-right font-black text-amber-300">{row.pts}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SPECTATE MODE */}
          {tab === 'spectate' && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-xs text-amber-200">
                Transparency notice: Featured matches below are <strong>Local AI Demo Replays / Bracket Previews</strong>, not live online users. Join authenticated rooms under Online for real player sessions.
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-4">
                <div className="space-y-2">
                  {[
                    { id: 'demo-1', title: 'Premier Cup SF — AI Showcase', sport: 'Football', score: '2 - 1 (67\')', stats: 'Possession 54% / 46% · Shots 9 / 6' },
                    { id: 'demo-2', title: 'Masters Court Final — Replay', sport: 'Tennis', score: '6-4, 4-3', stats: 'Aces 7 / 4 · Winners 19 / 14' },
                    { id: 'demo-3', title: 'Arena Hoops Classic — Replay', sport: 'Basketball', score: '78 - 74 (Q4)', stats: '3PT 41% / 37% · Rebounds 32 / 29' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSpectateMatchId(m.id)}
                      className={`w-full text-left rounded-xl border p-3 cursor-pointer ${
                        spectateMatchId === m.id ? 'border-sky-400 bg-slate-800' : 'border-slate-700 bg-slate-900'
                      }`}
                    >
                      <div className="text-[10px] font-bold uppercase text-amber-300">{m.sport} · Demo Feed</div>
                      <div className="text-xs font-black text-white mt-0.5">{m.title}</div>
                      <div className="text-sm font-mono font-bold text-emerald-300 mt-1">{m.score}</div>
                    </button>
                  ))}
                </div>
                <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold uppercase text-sky-300">Non-Interfering Spectator View</div>
                      <div className="text-lg font-black text-white">Camera: {spectateCam}</div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(['Broadcast', 'Sideline', 'Endline', 'Overhead'] as const).map((cam) => (
                        <button
                          key={cam}
                          type="button"
                          onClick={() => setSpectateCam(cam)}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            spectateCam === cam ? 'bg-sky-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                          }`}
                        >
                          {cam}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-700 bg-slate-950 h-44 flex flex-col items-center justify-center text-center p-4">
                    <div className="text-xs uppercase tracking-widest text-slate-400">Spectator Ticker</div>
                    <div className="text-2xl font-mono font-black text-white mt-1">
                      {spectateMatchId === 'demo-1' ? 'HOME 2 — 1 AWAY' : spectateMatchId === 'demo-2' ? 'PLAYER A 6-4, 4-3' : 'BLUE 78 — 74 RED'}
                    </div>
                    <div className="text-xs text-slate-300 mt-2">
                      {spectateMatchId === 'demo-1'
                        ? 'Possession 54% / 46% · Shots 9 / 6 · Corners 4 / 2'
                        : spectateMatchId === 'demo-2'
                          ? 'Aces 7 / 4 · Double Faults 1 / 2 · Winners 19 / 14'
                          : '3PT 41% / 37% · Assists 18 / 15 · Steals 7 / 5'}
                    </div>
                    <div className="mt-3 text-[10px] text-amber-300 font-semibold">
                      Spectator controls locked — watching without affecting match physics.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { onClose(); onOpenDrawer('multiplayer'); }}
                    className="rounded-lg bg-cyan-600 hover:bg-cyan-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Browse Authenticated Online Rooms ({onlineRoomCount})
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* CUSTOM GAMES */}
          {tab === 'custom' && (
            <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-4">
              <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-2.5 text-xs">
                <div className="text-sm font-black text-white">Create Custom Match Lobby</div>
                <input
                  value={cTitle}
                  onChange={(e) => setCTitle(e.target.value)}
                  placeholder="Lobby name"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={cSport}
                    onChange={(e) => {
                      const sp = e.target.value as SportId;
                      setCSport(sp);
                      setCMode(SPORT_MODES[sp][0].id);
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white"
                  >
                    {SPORT_CARDS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                  <select
                    value={cMode}
                    onChange={(e) => setCMode(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white"
                  >
                    {SPORT_MODES[cSport].map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Players</span>
                    <input type="number" min={2} max={22} value={cParticipants} onChange={(e) => setCParticipants(Number(e.target.value) || 2)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Target</span>
                    <input type="number" min={5} max={99} value={customTarget} onChange={(e) => setCustomTarget(Number(e.target.value) || 11)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400">Sec/Period</span>
                    <input type="number" min={20} max={300} value={customDuration} onChange={(e) => setCustomDuration(Number(e.target.value) || 75)} className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-white" />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select value={cTheme} onChange={(e) => setCTheme(e.target.value as 'golden' | 'day' | 'night')} className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white">
                    <option value="golden">Golden Hour</option>
                    <option value="day">Daylight</option>
                    <option value="night">Night Lights</option>
                  </select>
                  <select value={cAccess} onChange={(e) => setCAccess(e.target.value as 'public' | 'private')} className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-2 text-white">
                    <option value="private">Private (Code)</option>
                    <option value="public">Public Lobby</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleCreateCustom}
                  className="w-full rounded-lg bg-amber-400 hover:bg-amber-300 py-2 font-black text-slate-950 cursor-pointer"
                >
                  Save Custom Lobby
                </button>
              </div>

              <div className="space-y-2.5">
                {customLobbies.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
                    No saved custom lobbies yet. Configure a match on the left to generate a private invite code and launch directly.
                  </div>
                ) : (
                  customLobbies.map((l) => (
                    <div key={l.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-black text-white text-sm">{l.title}</div>
                        <div className="text-slate-400 capitalize">
                          {l.sport} · {l.modeId.replace(/_/g, ' ')} · {l.participants} players · {l.stadiumTheme} · {l.access}
                        </div>
                        <div className="font-mono text-amber-300 text-[11px] mt-0.5">Invite Code: {l.inviteCode}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeTimeOfDay(l.stadiumTheme);
                          onLaunchSportMode(l.sport, l.modeId, {
                            targetScore: l.targetScore,
                            durationSec: l.durationSec,
                            division: l.division,
                          });
                          onClose();
                        }}
                        className="rounded-lg bg-emerald-400 hover:bg-emerald-300 px-4 py-2 font-black text-slate-950 cursor-pointer"
                      >
                        Launch Match
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* SOCIAL & MODERATED CHAT */}
          {tab === 'social' && (
            <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-4">
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-700 bg-slate-900 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-sky-300" /> Friends</span>
                    <span className="text-[10px] text-slate-400">No PII Shown</span>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={addFriendInput}
                      onChange={(e) => setAddFriendInput(e.target.value)}
                      placeholder="Add handle..."
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                    />
                    <button type="button" onClick={handleAddFriend} className="rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-bold text-white cursor-pointer">
                      Add
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {friends.map((f) => (
                      <div key={f.id} className="rounded-lg bg-slate-950 border border-slate-800 px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-bold text-white">
                            {f.handle} {f.blocked && <span className="text-rose-400 text-[10px]">(Blocked)</span>}
                          </div>
                          <div className="text-[10px] text-slate-400">{f.status} · ELO {f.rating}</div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            title="Mute"
                            onClick={() => setFriends((prev) => prev.map((x) => (x.id === f.id ? { ...x, muted: !x.muted } : x)))}
                            className={`p-1 rounded cursor-pointer ${f.muted ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
                          >
                            <VolumeX className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title="Block"
                            onClick={() => setFriends((prev) => prev.map((x) => (x.id === f.id ? { ...x, blocked: !x.blocked } : x)))}
                            className={`p-1 rounded cursor-pointer ${f.blocked ? 'bg-rose-500 text-white' : 'bg-slate-800 text-slate-300'}`}
                          >
                            <Ban className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title="Report"
                            onClick={() => setNotifications((prev) => [`Report logged for ${f.handle} (local moderation demo).`, ...prev].slice(0, 8))}
                            className="p-1 rounded bg-slate-800 text-slate-300 hover:text-amber-300 cursor-pointer"
                          >
                            <Flag className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-900 p-3 space-y-2 text-xs">
                  <div className="font-black text-white flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-emerald-300" /> Safety &amp; Privacy
                  </div>
                  <label className="flex items-center justify-between text-slate-300">
                    <span>Profanity Filter (Age-Safe)</span>
                    <input type="checkbox" checked={safeChatOnly} onChange={(e) => setSafeChatOnly(e.target.checked)} />
                  </label>
                  <label className="flex items-center justify-between text-slate-300">
                    <span>Allow Match Invites</span>
                    <input type="checkbox" checked={allowInvites} onChange={(e) => setAllowInvites(e.target.checked)} />
                  </label>
                  <div className="pt-1 border-t border-slate-800 text-[10px] text-slate-400">
                    Private emails &amp; account credentials are never shared in public lobbies or profiles.
                  </div>
                </div>
              </div>

              <div className="flex flex-col rounded-xl border border-slate-700 bg-slate-900 overflow-hidden">
                <div className="flex flex-wrap items-center gap-1 border-b border-slate-800 p-2">
                  {(['Global', 'Team', 'Group', 'Tournament', 'Private'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChatChannel(ch)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        chatChannel === ch ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {ch}
                    </button>
                  ))}
                </div>
                <div className="flex-1 p-3 space-y-2 max-h-64 overflow-y-auto text-xs">
                  {messages.filter((m) => m.channel === chatChannel).length === 0 ? (
                    <div className="text-slate-500">No messages in {chatChannel} chat yet.</div>
                  ) : (
                    messages
                      .filter((m) => m.channel === chatChannel)
                      .map((m) => (
                        <div key={m.id} className="rounded-lg bg-slate-950 border border-slate-800 px-3 py-2">
                          <div className="flex justify-between text-[10px]">
                            <span className={`font-bold ${m.system ? 'text-amber-300' : 'text-sky-300'}`}>{m.sender}</span>
                            <span className="text-slate-500">{m.time}</span>
                          </div>
                          <div className="text-slate-200 mt-0.5">{m.text}</div>
                        </div>
                      ))
                  )}
                </div>
                {chatNotice && <div className="px-3 py-1 bg-amber-950/60 text-[11px] text-amber-200">{chatNotice}</div>}
                <div className="flex gap-2 border-t border-slate-800 p-2">
                  <input
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                    placeholder={`Message ${chatChannel}...`}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={handleSendChat}
                    className="flex items-center gap-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-3 py-2 text-xs font-black text-slate-950 cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" /> Send
                  </button>
                </div>
                <div className="border-t border-slate-800 p-2 bg-slate-950/70">
                  <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Notifications</div>
                  <div className="space-y-0.5 text-[11px] text-slate-300">
                    {notifications.slice(0, 3).map((n, i) => <div key={i}>• {n}</div>)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* EXPANDED VIRTUAL STORE & UTILITIES */}
          {tab === 'store' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5">
                <div className="text-xs text-slate-300">
                  Virtual coins only — earned by playing sports, board games &amp; cups. <strong>No real-money gambling or wagering.</strong>
                </div>
                <button
                  type="button"
                  onClick={() => { onClose(); onOpenDrawer('store'); }}
                  className="rounded-lg border border-amber-400/60 bg-slate-950 px-3 py-1.5 text-xs font-bold text-amber-300 cursor-pointer"
                >
                  Open 3D Gear &amp; Apparel Store
                </button>
              </div>
              {storeNotice && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
                  {storeNotice}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {PLATFORM_UTILITY_STORE.map((item) => {
                  const owned = ownedUtilities.includes(item.id);
                  return (
                    <div key={item.id} className="rounded-xl border border-slate-700 bg-slate-900 p-3 flex flex-col justify-between gap-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="h-3.5 w-3.5 rounded-full border border-white/40" style={{ backgroundColor: item.color }} />
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">{item.tag}</span>
                        </div>
                        <div className="text-sm font-black text-white mt-2">{item.name}</div>
                        <p className="text-[11px] text-slate-400 mt-1">{item.description}</p>
                      </div>
                      <button
                        type="button"
                        disabled={owned}
                        onClick={() => handleBuyUtility(item.id, item.price, item.name)}
                        className={`w-full rounded-lg py-2 text-xs font-black cursor-pointer ${
                          owned ? 'bg-emerald-900/50 text-emerald-200 cursor-default' : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                        }`}
                      >
                        {owned ? 'Owned' : `Buy · ${item.price} Coins`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* PROFILE */}
          {tab === 'profile' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 space-y-2 md:col-span-2">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs uppercase text-amber-300 font-bold">Athlete Profile</div>
                    <div className="text-2xl font-black text-white">{profile.displayName}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Account Sync</div>
                    <div className="text-xs font-bold text-emerald-300">{userSignedIn ? 'Cloud Connected' : 'Guest (Local Save)'}</div>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-center">
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400 uppercase">Level</div>
                    <div className="text-lg font-black text-white">{profile.level}</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400 uppercase">Rating</div>
                    <div className="text-lg font-black text-sky-300">{profile.rating}</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400 uppercase">Record</div>
                    <div className="text-lg font-black text-emerald-300">{profile.wins}W-{profile.losses}L</div>
                  </div>
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-2">
                    <div className="text-[10px] text-slate-400 uppercase">Coins</div>
                    <div className="text-lg font-black text-amber-300">{profile.coins}</div>
                  </div>
                </div>
                <div className="text-xs text-slate-400 pt-2">
                  Owned Store Utilities: <strong className="text-white">{ownedUtilities.length}</strong> / {PLATFORM_UTILITY_STORE.length}
                </div>
              </div>

              <div className="rounded-xl border border-slate-700 bg-slate-900 p-4 flex flex-col gap-2">
                <div className="text-xs font-black uppercase text-slate-300 mb-1">Quick Actions</div>
                <button type="button" onClick={() => { onClose(); onOpenDrawer('studio'); }} className="rounded-lg bg-sky-600 hover:bg-sky-500 py-2 text-xs font-bold text-white cursor-pointer">
                  Open Athlete Studio
                </button>
                <button type="button" onClick={() => { onClose(); onOpenDrawer('multiplayer'); }} className="rounded-lg bg-cyan-600 hover:bg-cyan-500 py-2 text-xs font-bold text-white cursor-pointer">
                  Online Multiplayer Rooms
                </button>
                <button type="button" onClick={() => { onClose(); onOpenDrawer('settings'); }} className="rounded-lg bg-slate-800 hover:bg-slate-700 py-2 text-xs font-bold text-slate-200 cursor-pointer">
                  Match &amp; Graphics Settings
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
