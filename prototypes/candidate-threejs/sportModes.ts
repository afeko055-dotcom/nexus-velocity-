import { SportId } from './types';

export interface SportModeDef {
  id: string;
  label: string;
  badge: string;
  desc: string;
  teamSize?: string;
  supportsSwitch?: boolean;
  configurableDivision?: boolean;
}

export const SPORT_MODES: Record<SportId, SportModeDef[]> = {
  tennis: [
    { id: 'singles', label: 'Singles', badge: '1v1', desc: 'Classic singles with full serving, deuce, lets & tie-breaks.' },
    { id: 'doubles', label: 'Doubles', badge: '2v2', desc: 'Partner positioning, doubles alleys & teammate switching (Q).', supportsSwitch: true },
    { id: 'mixed_doubles', label: 'Mixed Doubles', badge: '2v2 Mix', desc: 'Mixed-gender doubles team pairings with full rotation.', supportsSwitch: true },
    { id: 'veterans', label: 'Veterans Cup', badge: 'Age Div', desc: 'Configurable age divisions (35+, 45+, 55+, 65+) with balanced pace.', configurableDivision: true },
    { id: 'exhibition', label: 'Exhibition', badge: 'Friendly', desc: 'Quick unranked showcase match on stadium centre court.' },
    { id: 'tournament', label: 'Tournament Match', badge: 'Cup', desc: 'Official bracket match awarding coins, XP & trophy progress.' },
    { id: 'custom', label: 'Custom Match', badge: 'Rules', desc: 'Configure target games, opponent, difficulty & stadium time.' },
    { id: 'training', label: 'Training Mode', badge: 'Drill', desc: 'Stress-free baseline rally & serve timing practice.' },
  ],
  soccer: [
    { id: 'full_match', label: 'Full 11v11 Match', badge: '11v11', desc: 'Complete pitch match: offside, fouls, cards, corners & 2 halves.', supportsSwitch: true },
    { id: 'penalty_shootout', label: 'Penalty Shootout', badge: 'Pens', desc: 'High-pressure 5-kick penalty duel: strike & goalkeeper saves.' },
    { id: 'free_kicks', label: 'Free Kicks', badge: 'Set Piece', desc: 'Bend shots over defensive walls from varied angles & ranges.' },
    { id: 'training', label: 'Training Pitch', badge: 'Drill', desc: 'Open practice for shooting, passing, curve & through balls.' },
    { id: 'exhibition', label: 'Exhibition Match', badge: 'Friendly', desc: 'Jump into a classic friendly 11v11 stadium clash.', supportsSwitch: true },
    { id: 'tournament', label: 'Tournament Match', badge: 'Cup', desc: 'Knockout or league fixture counting toward cup standings.', supportsSwitch: true },
    { id: 'custom', label: 'Custom Match', badge: 'Rules', desc: 'Customize half length, opponent, difficulty & stadium.', supportsSwitch: true },
  ],
  basketball: [
    { id: 'full_5v5', label: 'Full 5v5 Match', badge: '5v5', desc: 'Full court, 4 quarters, 24s shot clock, fouls & overtime.', supportsSwitch: true },
    { id: 'three_point_contest', label: '3-Point Contest', badge: '3-PT', desc: 'Timed perimeter shooting shootout across arc spots.' },
    { id: 'free_throw', label: 'Free-Throw Comp', badge: 'FT', desc: 'Pure rhythm challenge from the charity stripe.' },
    { id: 'one_v_one', label: 'One-on-One', badge: '1v1', desc: 'Half-court iso duel first to 11 with steals & blocks.' },
    { id: 'three_v_three', label: 'Three-on-Three', badge: '3v3', desc: 'Fast streetball 3v3 with teammate switching & spacing.', supportsSwitch: true },
    { id: 'training', label: 'Training Court', badge: 'Drill', desc: 'Practice jump-shot sweet spots, layups & dunks.' },
    { id: 'tournament', label: 'Tournament Match', badge: 'Cup', desc: 'Bracket match contributing to championship standings.', supportsSwitch: true },
    { id: 'custom', label: 'Custom Match', badge: 'Rules', desc: 'Customize quarter length, difficulty & target score.', supportsSwitch: true },
  ],
  squash: [
    { id: 'singles', label: 'Singles', badge: '1v1', desc: 'Enclosed glass court, red tin/out lines, boasts & lets.' },
    { id: 'doubles', label: 'Doubles', badge: '2v2', desc: 'Four-player tactical doubles with teammate switching (Q).', supportsSwitch: true },
    { id: 'exhibition', label: 'Exhibition', badge: 'Friendly', desc: 'Unranked competitive match first to 11 (win by 2).' },
    { id: 'tournament', label: 'Tournament Match', badge: 'Cup', desc: 'Championship bracket fixture earning points & coins.' },
    { id: 'training', label: 'Solo Ghosting / Drill', badge: 'Drill', desc: 'Practice tight drops, sidewall boasts & serve placement.' },
    { id: 'custom', label: 'Custom Match', badge: 'Rules', desc: 'Set custom point cap, difficulty & court lighting.' },
  ],
  badminton: [
    { id: 'singles', label: 'Singles', badge: '21-pt', desc: 'Official 21-pt rally scoring with feathered shuttle drag.' },
    { id: 'exhibition', label: 'Exhibition', badge: 'Friendly', desc: 'Quick friendly match against AI.' },
    { id: 'tournament', label: 'Tournament Match', badge: 'Cup', desc: 'Cup bracket match with rewards.' },
    { id: 'training', label: 'Training', badge: 'Drill', desc: 'Master smashes, clears, drops & tight net shots.' },
  ],
  volleyball: [
    { id: 'standard', label: '2v2 Match', badge: '25-pt', desc: 'Full 3-touch rallies, spikes, blocks, digs & rotation.' },
    { id: 'exhibition', label: 'Exhibition', badge: 'Friendly', desc: 'Friendly arena volleyball matchup.' },
    { id: 'tournament', label: 'Tournament Match', badge: 'Cup', desc: 'Official bracket match.' },
    { id: 'training', label: 'Training', badge: 'Drill', desc: 'Serve, dig, set & spike timing practice.' },
  ],
  golf: [
    { id: 'stroke_play', label: 'Stroke Play', badge: 'Par 3/4', desc: 'Club loft, wind physics & putting green precision.' },
    { id: 'training', label: 'Driving Range', badge: 'Drill', desc: 'Practice power swing & wind compensation.' },
  ],
  table_tennis: [
    { id: 'singles', label: 'Singles (ITTF)', badge: '11-pt Bo5', desc: 'Official rules: own-side serve bounce, lets, 2-pt rotation & deuce.' },
    { id: 'doubles', label: 'Doubles', badge: '2v2', desc: 'Fast rally format with alternating partner returns.' },
    { id: 'exhibition', label: 'Exhibition', badge: 'Friendly', desc: 'Quick friendly ping-pong match against AI.' },
    { id: 'tournament', label: 'Tournament Match', badge: 'Cup', desc: 'Bracket match awarding coins, XP & trophy progress.' },
    { id: 'custom', label: 'Custom Match', badge: 'Rules', desc: 'Configure custom point target, opponent & difficulty.' },
    { id: 'training', label: 'Training Table', badge: 'Drill', desc: 'Practice topspin drives, chops, smashes & short serves.' },
  ],
};

export const VETERANS_DIVISIONS = ['35+ Open', '45+ Masters', '55+ Classic', '65+ Legends'] as const;

export interface PlatformUtilityItem {
  id: string;
  name: string;
  category: 'equipment' | 'customisation' | 'utilities';
  price: number;
  description: string;
  tag: string;
  color: string;
}

export const PLATFORM_UTILITY_STORE: PlatformUtilityItem[] = [
  {
    id: 'sq_racket_pro',
    name: 'AeroGlass Squash 120g',
    category: 'equipment',
    price: 410,
    description: 'Featherweight teardrop squash frame built for snappy boasts & drops.',
    tag: 'Squash Equipment',
    color: '#06b6d4',
  },
  {
    id: 'prot_shin_carbon',
    name: 'CarbonShield Shin Guards',
    category: 'equipment',
    price: 190,
    description: 'Ergonomic contoured football protection shells.',
    tag: 'Protective Gear',
    color: '#1e293b',
  },
  {
    id: 'prot_knee_pads',
    name: 'ProFlex Court Pads',
    category: 'equipment',
    price: 160,
    description: 'Shock-absorbing knee & elbow sleeves for volleyball & basketball.',
    tag: 'Protective Gear',
    color: '#0f766e',
  },
  {
    id: 'util_ball_machine',
    name: 'Smart Rally Ball Feeder',
    category: 'utilities',
    price: 520,
    description: 'Training utility badge unlocking extra rhythm drill presets.',
    tag: 'Training Utility',
    color: '#f59e0b',
  },
  {
    id: 'util_stadium_gold',
    name: 'Golden Arena Lights Pack',
    category: 'utilities',
    price: 680,
    description: 'Cosmetic broadcast floodlight accent theme for your profile.',
    tag: 'Stadium Theme',
    color: '#eab308',
  },
  {
    id: 'util_court_navy',
    name: 'Championship Navy Court Theme',
    category: 'utilities',
    price: 450,
    description: 'Classic tournament deep-navy & crisp gold profile theme.',
    tag: 'Court Customisation',
    color: '#1e3a8a',
  },
  {
    id: 'cust_team_royal',
    name: 'Royal Champions Colorway',
    category: 'customisation',
    price: 260,
    description: 'Coordinated jersey, shorts & crest accent palette.',
    tag: 'Team Colours',
    color: '#7c3aed',
  },
  {
    id: 'cust_profile_emerald',
    name: 'Emerald Crown Profile Frame',
    category: 'customisation',
    price: 290,
    description: 'Distinguished emerald badge styling for your athlete card.',
    tag: 'Profile Theme',
    color: '#10b981',
  },
];

export interface CustomMatchConfig {
  id: string;
  title: string;
  sport: SportId;
  modeId: string;
  participants: number;
  difficulty: 'beginner' | 'amateur' | 'professional' | 'worldClass';
  durationSec: number;
  targetScore: number;
  stadiumTheme: 'golden' | 'day' | 'night';
  access: 'public' | 'private';
  inviteCode: string;
  division?: string;
}

export function createInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}
