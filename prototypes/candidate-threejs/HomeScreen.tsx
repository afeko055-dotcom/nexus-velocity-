import { AtSign, Bot, Coins, Crown, Globe, LogIn, LogOut, Play, Trophy } from 'lucide-react';
import { SportId } from './types';

interface HomeScreenProps {
  open: boolean;
  username: string | null;
  userEmail: string | null;
  coins: number;
  onSelectSport: (sport: SportId) => void;
  onOpenBoardGames: () => void;
  onOpenMultiplayer: () => void;
  onOpenTournaments: () => void;
  onOpenSignIn: () => void;
  onSignOut: () => void;
  onEditUsername: () => void;
  onOpenCoach: () => void;
}

interface GameTile {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  emoji: string;
  bgClass: string;
  borderClass: string;
  action: 'sport' | 'board' | 'multiplayer' | 'tournaments';
  sportId?: SportId;
}

const GAME_TILES: GameTile[] = [
  {
    id: 'soccer',
    title: 'Football',
    subtitle: "11v11 • 90' DLS-Style Clock",
    badge: 'POPULAR',
    emoji: '⚽',
    bgClass: 'bg-emerald-500 hover:bg-emerald-400',
    borderClass: 'border-emerald-200',
    action: 'sport',
    sportId: 'soccer',
  },
  {
    id: 'tennis',
    title: 'Tennis',
    subtitle: 'Singles, Doubles & Serves',
    badge: 'PRO',
    emoji: '🎾',
    bgClass: 'bg-lime-500 hover:bg-lime-400',
    borderClass: 'border-lime-200',
    action: 'sport',
    sportId: 'tennis',
  },
  {
    id: 'basketball',
    title: 'Basketball',
    subtitle: '5v5 Court & 3-Point Contests',
    badge: 'HOT',
    emoji: '🏀',
    bgClass: 'bg-orange-500 hover:bg-orange-400',
    borderClass: 'border-orange-200',
    action: 'sport',
    sportId: 'basketball',
  },
  {
    id: 'table_tennis',
    title: 'Table Tennis',
    subtitle: 'ITTF Rules • Spin & Paddles',
    badge: 'NEW',
    emoji: '🏓',
    bgClass: 'bg-sky-500 hover:bg-sky-400',
    borderClass: 'border-sky-200',
    action: 'sport',
    sportId: 'table_tennis',
  },
  {
    id: 'badminton',
    title: 'Badminton',
    subtitle: 'Fast Rallies & Overhead Smash',
    badge: 'ARCADE',
    emoji: '🏸',
    bgClass: 'bg-cyan-500 hover:bg-cyan-400',
    borderClass: 'border-cyan-200',
    action: 'sport',
    sportId: 'badminton',
  },
  {
    id: 'volleyball',
    title: 'Volleyball',
    subtitle: 'Bump, Set, Spike & Block',
    badge: 'TEAM',
    emoji: '🏐',
    bgClass: 'bg-amber-500 hover:bg-amber-400',
    borderClass: 'border-amber-200',
    action: 'sport',
    sportId: 'volleyball',
  },
  {
    id: 'golf',
    title: 'Golf',
    subtitle: 'Range, Clubs & Precision Putt',
    badge: 'SKILL',
    emoji: '⛳',
    bgClass: 'bg-teal-500 hover:bg-teal-400',
    borderClass: 'border-teal-200',
    action: 'sport',
    sportId: 'golf',
  },
  {
    id: 'squash',
    title: 'Squash',
    subtitle: 'Glass Court High-Speed Rallies',
    badge: 'FAST',
    emoji: '🎯',
    bgClass: 'bg-indigo-500 hover:bg-indigo-400',
    borderClass: 'border-indigo-200',
    action: 'sport',
    sportId: 'squash',
  },
  {
    id: 'board',
    title: 'Board Games',
    subtitle: 'Chess, Draughts, Ludo & Snakes',
    badge: 'CLASSIC',
    emoji: '🎲',
    bgClass: 'bg-rose-500 hover:bg-rose-400',
    borderClass: 'border-rose-200',
    action: 'board',
  },
  {
    id: 'multiplayer',
    title: 'Online Multiplayer',
    subtitle: 'Sign in with Google or Apple',
    badge: 'LIVE',
    emoji: '🌐',
    bgClass: 'bg-violet-600 hover:bg-violet-500',
    borderClass: 'border-violet-200',
    action: 'multiplayer',
  },
];

export function HomeScreen({
  open,
  username,
  userEmail,
  coins,
  onSelectSport,
  onOpenBoardGames,
  onOpenMultiplayer,
  onOpenTournaments,
  onOpenSignIn,
  onSignOut,
  onEditUsername,
  onOpenCoach,
}: HomeScreenProps) {
  if (!open) return null;

  const handleTileClick = (tile: GameTile) => {
    if (tile.action === 'sport' && tile.sportId) {
      onSelectSport(tile.sportId);
    } else if (tile.action === 'board') {
      onOpenBoardGames();
    } else if (tile.action === 'multiplayer') {
      onOpenMultiplayer();
    } else {
      onOpenTournaments();
    }
  };

  return (
    <div
      data-testid="home-screen"
      data-ui-control="true"
      className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-gradient-to-b from-sky-500 via-sky-400 to-emerald-500 text-slate-950"
    >
      {/* Top Console Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b-4 border-white/40 bg-slate-950/90 px-4 py-3 text-white shadow-lg">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-slate-950 shadow">
            <Crown className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <h1 className="text-sm sm:text-base font-black tracking-tight uppercase">Ultimate Multi-Sports World</h1>
            <p className="text-[10px] font-semibold text-sky-300">Pick your game • Solo or Online</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-amber-400/50 bg-slate-900 px-2.5 py-1 text-xs font-black text-amber-300">
            <Coins className="h-3.5 w-3.5" />
            <span>{coins}</span>
          </div>

          <button
            type="button"
            data-testid="home-username-btn"
            onClick={onEditUsername}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
              username
                ? 'border-emerald-400/50 bg-emerald-950/80 text-emerald-200 hover:bg-emerald-900'
                : 'border-amber-400 bg-amber-400 text-slate-950 hover:bg-amber-300'
            }`}
          >
            <AtSign className="h-3.5 w-3.5" />
            <span>{username ?? 'Choose Username'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCoach}
            className="flex items-center gap-1 rounded-lg border border-sky-400 bg-sky-500 px-2.5 py-1 text-xs font-black text-slate-950 hover:bg-sky-400 cursor-pointer"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Coach AI</span>
          </button>

          {!userEmail ? (
            <button
              type="button"
              data-testid="home-signin-btn"
              onClick={onOpenSignIn}
              className="flex items-center gap-1.5 rounded-lg border-2 border-white bg-white px-3 py-1 text-xs font-black text-slate-950 shadow hover:bg-slate-100 cursor-pointer"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="flex items-center gap-1 rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1 text-xs font-bold text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Game Selection Grid */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-5">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white drop-shadow">
              Choose Your Game
            </h2>
            <p className="text-xs sm:text-sm font-bold text-slate-900">
              Tap any sport card below to jump straight into the arena{username ? `, ${username}` : ''}!
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenTournaments}
            className="flex items-center gap-1.5 rounded-xl border-2 border-amber-200 bg-slate-950 px-3.5 py-2 text-xs font-black text-amber-300 shadow-lg hover:bg-slate-900 cursor-pointer"
          >
            <Trophy className="h-4 w-4" />
            <span>Tournaments</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {GAME_TILES.map((tile) => (
            <button
              key={tile.id}
              type="button"
              data-testid={`home-tile-${tile.id}`}
              onClick={() => handleTileClick(tile)}
              className={`group flex flex-col justify-between rounded-2xl border-4 p-3.5 text-left text-white shadow-xl transition active:scale-95 cursor-pointer ${tile.bgClass} ${tile.borderClass}`}
            >
              <div className="flex items-start justify-between">
                <span className="text-3xl sm:text-4xl drop-shadow">{tile.emoji}</span>
                <span className="rounded-md bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-black tracking-wider text-white">
                  {tile.badge}
                </span>
              </div>

              <div className="mt-4">
                <div className="text-base sm:text-lg font-black leading-tight drop-shadow">{tile.title}</div>
                <div className="mt-0.5 text-[10px] sm:text-[11px] font-bold text-white/90">{tile.subtitle}</div>
              </div>

              <div className="mt-3 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-slate-950">
                {tile.action === 'multiplayer' ? (
                  <>
                    <Globe className="h-3.5 w-3.5" />
                    <span>{userEmail ? 'Play Online' : 'Sign In Required'}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Play Now</span>
                  </>
                )}
              </div>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
