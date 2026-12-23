import { DifficultyLevel, SportId } from './types';

export type { DifficultyLevel };

export type HairstyleId = 'short' | 'fade' | 'curly' | 'ponytail' | 'buzz' | 'long';

export interface AthleteAppearance {
  hairstyle: HairstyleId;
  skinHex: string;
  hairHex: string;
  jerseyColor: string;
  accentColor: string;
  shortsColor: string;
  shoeColor: string;
  jerseyNumber: string;
  heightScale: number;
  hasHeadband: boolean;
  hasWristbands: boolean;
  hasSunglasses: boolean;
  hasWatch: boolean;
  racketAccent: string;
  gloveColor: string;
}

export interface StoreItem {
  id: string;
  name: string;
  category: 'tennis' | 'soccer' | 'basketball' | 'badminton' | 'volleyball' | 'accessories';
  slot:
    | 'racket'
    | 'shoes'
    | 'jersey'
    | 'shorts'
    | 'headband'
    | 'wristbands'
    | 'gloves'
    | 'sunglasses'
    | 'watch'
    | 'bag'
    | 'grip';
  price: number;
  description: string;
  perk: string;
  colors: string[];
  accentTag: string;
}

export interface SavedOutfitPreset {
  id: string;
  name: string;
  appearance: AthleteAppearance;
}

export interface SportStatEntry {
  matches: number;
  wins: number;
  bestScore: number;
  pointsScored: number;
}

export interface PlayerCareerData {
  ownerId: string;
  username?: string;
  displayName: string;
  nationality: string;
  dominantHand: 'right' | 'left';
  preferredSport: SportId;
  playingPosition: string;
  coins: number;
  xp: number;
  level: number;
  rating: number;
  wins: number;
  losses: number;
  appearance: AthleteAppearance;
  equipped: Record<string, string>; // slot -> itemId
  sportStats: Record<SportId, SportStatEntry>;
  savedPresets: SavedOutfitPreset[];
}

export const NATIONALITIES = [
  'USA', 'GBR', 'FRA', 'ESP', 'BRA', 'GER', 'ITA', 'JPN', 'KOR', 'AUS', 'CAN', 'NGA', 'GHA', 'ARG', 'NED', 'POR', 'IND', 'CHN', 'SWE', 'JAM',
];

export const SKIN_TONES = ['#f2cbb0', '#e0ab84', '#cf9670', '#b87d56', '#945d3c', '#694028'];

export const HAIR_COLORS = ['#14100d', '#332218', '#5e3d24', '#8f6132', '#c8a35c', '#992b1d', '#d1d5db'];

export const DEFAULT_APPEARANCE: AthleteAppearance = {
  hairstyle: 'short',
  skinHex: '#cf9670',
  hairHex: '#1e1612',
  jerseyColor: '#f8fafc',
  accentColor: '#0284c7',
  shortsColor: '#0f172a',
  shoeColor: '#f1f5f9',
  jerseyNumber: '7',
  heightScale: 1.04,
  hasHeadband: true,
  hasWristbands: true,
  hasSunglasses: false,
  hasWatch: false,
  racketAccent: '#0284c7',
  gloveColor: '#facc15',
};

export function createEmptySportStats(): Record<SportId, SportStatEntry> {
  return {
    tennis: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
    soccer: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
    basketball: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
    badminton: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
    volleyball: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
    golf: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
    squash: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
    table_tennis: { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 },
  };
}

export function createDefaultProfile(ownerId = 'local_guest', displayName = 'Pro Athlete'): PlayerCareerData {
  return {
    ownerId,
    displayName,
    nationality: 'USA',
    dominantHand: 'right',
    preferredSport: 'tennis',
    playingPosition: 'All-Rounder',
    coins: 1200,
    xp: 0,
    level: 1,
    rating: 1000,
    wins: 0,
    losses: 0,
    appearance: { ...DEFAULT_APPEARANCE },
    equipped: {},
    sportStats: createEmptySportStats(),
    savedPresets: [],
  };
}

export const STORE_CATALOG: StoreItem[] = [
  // Tennis
  {
    id: 'tn_racket_carbon',
    name: 'Aero Carbon Pro 98',
    category: 'tennis',
    slot: 'racket',
    price: 450,
    description: 'Tour-weighted carbon racket built for crisp topspin and control.',
    perk: '+2% Control',
    colors: ['#0284c7', '#ef4444', '#facc15', '#10b981'],
    accentTag: 'Pro Tour',
  },
  {
    id: 'tn_racket_gold',
    name: 'Grand Slam Titanium',
    category: 'tennis',
    slot: 'racket',
    price: 850,
    description: 'Precision titanium hoop tuned for explosive flat serves.',
    perk: '+2% Serve Pop',
    colors: ['#f59e0b', '#0f172a', '#e2e8f0'],
    accentTag: 'Championship',
  },
  {
    id: 'tn_grip_tac',
    name: 'ProDry Overgrip Pack',
    category: 'tennis',
    slot: 'grip',
    price: 120,
    description: 'Moisture-wicking tour grip for reliable late-match swings.',
    perk: 'Cosmetic + Grip Feel',
    colors: ['#38bdf8', '#f8fafc', '#f43f5e'],
    accentTag: 'Essential',
  },
  {
    id: 'tn_outfit_slam',
    name: 'Centre Court Kit',
    category: 'tennis',
    slot: 'jersey',
    price: 380,
    description: 'Breathable grand-slam match jersey with tailored shoulder seams.',
    perk: 'Tour Aesthetic',
    colors: ['#f8fafc', '#0f172a', '#0369a1', '#dc2626'],
    accentTag: 'Kit',
  },
  {
    id: 'tn_shoes_clay',
    name: 'CourtSprint Pro',
    category: 'tennis',
    slot: 'shoes',
    price: 320,
    description: 'Herringbone outsole for balanced hard-court lateral slides.',
    perk: '+1% Agility',
    colors: ['#f8fafc', '#38bdf8', '#facc15'],
    accentTag: 'Footwear',
  },
  {
    id: 'tn_bag_tour',
    name: '12-Pack Tour Bag',
    category: 'tennis',
    slot: 'bag',
    price: 260,
    description: 'Thermo-lined racket bag carrying full match gear.',
    perk: 'Bag Badge',
    colors: ['#0f172a', '#dc2626', '#0284c7'],
    accentTag: 'Gear',
  },

  // Football (Soccer)
  {
    id: 'fb_boots_speed',
    name: 'Velocity FG Boots',
    category: 'soccer',
    slot: 'shoes',
    price: 420,
    description: 'Lightweight textured football boots built for curved strikes.',
    perk: '+1% Curve Feel',
    colors: ['#f43f5e', '#facc15', '#22c55e', '#f8fafc'],
    accentTag: 'Match Grade',
  },
  {
    id: 'fb_kit_striker',
    name: 'Apex Striker Kit',
    category: 'soccer',
    slot: 'jersey',
    price: 360,
    description: 'Sweat-wicking professional match jersey with woven crest.',
    perk: 'Match Aesthetic',
    colors: ['#0284c7', '#dc2626', '#16a34a', '#1e293b'],
    accentTag: 'Kit',
  },
  {
    id: 'fb_shorts_pro',
    name: 'Aero Match Shorts',
    category: 'soccer',
    slot: 'shorts',
    price: 180,
    description: 'Flexible split-hem shorts built for explosive sprints.',
    perk: 'Match Aesthetic',
    colors: ['#0f172a', '#f8fafc', '#1e3a8a'],
    accentTag: 'Apparel',
  },
  {
    id: 'fb_gloves_gk',
    name: 'WallKeeper Latex Gloves',
    category: 'soccer',
    slot: 'gloves',
    price: 310,
    description: 'High-tack goalkeeper latex palms for diving saves.',
    perk: 'GK Grip Look',
    colors: ['#facc15', '#22c55e', '#38bdf8', '#f43f5e'],
    accentTag: 'Goalkeeper',
  },

  // Basketball
  {
    id: 'bb_shoes_air',
    name: 'SkyRise High-Tops',
    category: 'basketball',
    slot: 'shoes',
    price: 480,
    description: 'High-ankle cushioned court shoes built for rebounds and layups.',
    perk: 'Pro Court Feel',
    colors: ['#facc15', '#dc2626', '#0ea5e9', '#111827'],
    accentTag: 'Signature',
  },
  {
    id: 'bb_jersey_city',
    name: 'Harbor Classic Jersey',
    category: 'basketball',
    slot: 'jersey',
    price: 340,
    description: 'Sleeveless mesh arena jersey with stitched athlete number.',
    perk: 'Arena Kit',
    colors: ['#facc15', '#7e22ce', '#dc2626', '#0284c7'],
    accentTag: 'Kit',
  },
  {
    id: 'bb_wrist_shooter',
    name: 'Shooter Compression Bands',
    category: 'basketball',
    slot: 'wristbands',
    price: 110,
    description: 'Knit wristbands worn by elite perimeter shooters.',
    perk: 'Visible Accessory',
    colors: ['#f8fafc', '#0f172a', '#facc15', '#ef4444'],
    accentTag: 'Accessory',
  },

  // Badminton
  {
    id: 'bd_racket_feather',
    name: 'NanoLight 78g Racket',
    category: 'badminton',
    slot: 'racket',
    price: 390,
    description: 'Ultra-light graphite frame for lightning net shots and smashes.',
    perk: '+2% Reflex Feel',
    colors: ['#10b981', '#0ea5e9', '#f43f5e'],
    accentTag: 'Featherlight',
  },
  {
    id: 'bd_shoes_grip',
    name: 'GumSole Indoor Court',
    category: 'badminton',
    slot: 'shoes',
    price: 290,
    description: 'Non-marking indoor sole engineered for sharp lunges.',
    perk: 'Indoor Grip',
    colors: ['#14b8a6', '#f8fafc', '#f59e0b'],
    accentTag: 'Indoor',
  },

  // Volleyball
  {
    id: 'vb_jersey_spiker',
    name: 'Coastline Spiker Top',
    category: 'volleyball',
    slot: 'jersey',
    price: 310,
    description: 'Flexible athletic jersey made for vertical jump attacks.',
    perk: 'Match Aesthetic',
    colors: ['#f97316', '#0284c7', '#10b981', '#f8fafc'],
    accentTag: 'Kit',
  },
  {
    id: 'vb_shoes_jump',
    name: 'AeroJump Court',
    category: 'volleyball',
    slot: 'shoes',
    price: 350,
    description: 'Dual-density forefoot cushioning for clean block landings.',
    perk: 'Landing Stability',
    colors: ['#f97316', '#e2e8f0', '#3b82f6'],
    accentTag: 'Footwear',
  },

  // Accessories
  {
    id: 'acc_headband_pro',
    name: 'Championship Headband',
    category: 'accessories',
    slot: 'headband',
    price: 150,
    description: 'Classic woven athletic headband worn across all courts.',
    perk: 'Visible Gear',
    colors: ['#0284c7', '#dc2626', '#facc15', '#f8fafc', '#10b981'],
    accentTag: 'Popular',
  },
  {
    id: 'acc_shades_chrono',
    name: 'Apex Polarized Shades',
    category: 'accessories',
    slot: 'sunglasses',
    price: 280,
    description: 'Sleek wrap-around sport sunglasses for sunlit outdoor stadiums.',
    perk: 'Visible Gear',
    colors: ['#0f172a', '#0284c7', '#f59e0b'],
    accentTag: 'Outdoor',
  },
  {
    id: 'acc_watch_pulse',
    name: 'ChronoPulse Sport Watch',
    category: 'accessories',
    slot: 'watch',
    price: 340,
    description: 'Minimal athlete wristwatch tracking match tempo and stamina.',
    perk: 'Visible Gear',
    colors: ['#38bdf8', '#facc15', '#f8fafc'],
    accentTag: 'Tech',
  },
];

export const AI_OPPONENT_NAMES: Record<SportId, string[]> = {
  tennis: ['Mateo Silva', 'Elena Kováč', 'Kenji Takahashi', 'Sora Lindqvist', 'Nadia Okafor'],
  soccer: ['Lucas Moreau', 'Diego Herrera', 'Tomasz Nowak', 'Amir Mansour', 'Sami Berg'],
  basketball: ['Marcus Brooks', 'Devon Hayes', 'Tariq Mensah', 'Leo Navarro', 'Andre Cole'],
  badminton: ['Wei Lin', 'Ananya Rao', 'Min-jun Park', 'Chloe Tan', 'Hafiz Noor'],
  volleyball: ['Sofia Conti', 'Bram Visser', 'Kaito Sato', 'Maya Alvarez', 'Lukas Weber'],
  golf: ['Arthur Reid', 'Hannah Scott', 'Jonas Holm', 'Priya Patel', 'Owen Grant'],
  squash: ['Zack Vance', 'Oliver King', 'Viktor Rask', 'Tariq Al-Mansoor', 'Liam Vance'],
  table_tennis: ['Lin Wei', 'Haruto Sato', 'Timo Becker', 'Sofia Chen', 'Yuki Tanaka'],
};

export function getSportLabel(id: SportId): string {
  switch (id) {
    case 'tennis':
      return 'Tennis';
    case 'soccer':
      return 'Football';
    case 'basketball':
      return 'Basketball';
    case 'badminton':
      return 'Badminton';
    case 'volleyball':
      return 'Volleyball';
    case 'golf':
      return 'Golf';
    case 'squash':
      return 'Squash';
    case 'table_tennis':
      return 'Table Tennis';
  }
}

export function applyEquippedItemToAppearance(
  appearance: AthleteAppearance,
  item: StoreItem,
  color: string,
): AthleteAppearance {
  const next = { ...appearance };
  switch (item.slot) {
    case 'jersey':
      next.jerseyColor = color;
      break;
    case 'shorts':
      next.shortsColor = color;
      break;
    case 'shoes':
      next.shoeColor = color;
      break;
    case 'racket':
    case 'grip':
      next.racketAccent = color;
      break;
    case 'gloves':
      next.gloveColor = color;
      break;
    case 'headband':
      next.hasHeadband = true;
      next.accentColor = color;
      break;
    case 'wristbands':
      next.hasWristbands = true;
      next.accentColor = color;
      break;
    case 'sunglasses':
      next.hasSunglasses = true;
      break;
    case 'watch':
      next.hasWatch = true;
      break;
    default:
      break;
  }
  return next;
}
