import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createDefaultProfile,
  PlayerCareerData,
  STORE_CATALOG,
} from '../../prototypes/candidate-threejs/sportsCatalog';
import { SportId } from '../../prototypes/candidate-threejs/types';
import { auth, db } from './config';
import { handleFirestoreError, OperationType } from './errors';

export interface InventoryRecord {
  itemId: string;
  selectedColor: string;
}

export interface MatchResultRecord {
  id: string;
  sport: SportId;
  mode: 'ai' | 'ranked' | 'casual' | 'tournament' | 'online';
  opponentName: string;
  playerScore: string;
  opponentScore: string;
  won: boolean;
  xpEarned: number;
  coinsEarned: number;
}

export interface LeaderboardRecord {
  ownerId: string;
  displayName: string;
  nationality: string;
  preferredSport: SportId;
  level: number;
  rating: number;
  wins: number;
  losses: number;
}

export interface TournamentRecord {
  id: string;
  title: string;
  sport: SportId;
  format: 'elimination' | 'round_robin';
  tier: 'local' | 'national' | 'international' | 'championship' | 'private';
  creatorId: string;
  creatorName: string;
  maxPlayers: number;
  entryFee: number;
  prizeCoins: number;
  status: 'open' | 'active' | 'completed';
  entryCount: number;
}

export interface TournamentEntryRecord {
  ownerId: string;
  displayName: string;
  nationality: string;
  rating: number;
  wins: number;
  eliminated: boolean;
}

export interface MultiplayerRoomRecord {
  id: string;
  roomCode: string;
  sport: SportId;
  mode: 'casual' | 'ranked' | 'private';
  isPublic: boolean;
  hostId: string;
  hostName: string;
  guestId?: string;
  guestName?: string;
  status: 'waiting' | 'playing' | 'finished';
  hostScore: number;
  guestScore: number;
  turn: 'host' | 'guest';
  winnerId?: string;
  lastAction?: string;
  actionSeq: number;
}

function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || 'item';
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function clampProfilePayload(profile: PlayerCareerData) {
  return {
    ownerId: profile.ownerId,
    displayName: (profile.displayName || 'Pro Athlete').trim().slice(0, 32),
    nationality: (profile.nationality || 'USA').trim().slice(0, 3).toUpperCase(),
    dominantHand: profile.dominantHand === 'left' ? 'left' : 'right',
    preferredSport: profile.preferredSport,
    playingPosition: (profile.playingPosition || 'All-Rounder').slice(0, 24),
    coins: Math.max(0, Math.min(1000000, Math.round(profile.coins))),
    xp: Math.max(0, Math.min(10000000, Math.round(profile.xp))),
    level: Math.max(1, Math.min(200, Math.round(profile.level))),
    rating: Math.max(100, Math.min(5000, Math.round(profile.rating))),
    wins: Math.max(0, Math.round(profile.wins)),
    losses: Math.max(0, Math.round(profile.losses)),
    appearance: profile.appearance,
    equipped: profile.equipped,
    sportStats: profile.sportStats,
    savedPresets: (profile.savedPresets || []).slice(0, 5),
  };
}

export async function loadOrCreatePlayerProfile(
  uid: string,
  fallbackName: string,
): Promise<PlayerCareerData> {
  const path = `playerProfiles/${uid}`;
  try {
    const ref = doc(db, 'playerProfiles', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as PlayerCareerData;
      return {
        ...createDefaultProfile(uid, data.displayName || fallbackName),
        ...data,
        ownerId: uid,
      };
    }
    const fresh = createDefaultProfile(uid, fallbackName.slice(0, 32) || 'Pro Athlete');
    const clean = clampProfilePayload(fresh);
    await setDoc(ref, {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Also publish non-PII leaderboard record
    await setDoc(doc(db, 'leaderboard', uid), {
      ownerId: uid,
      displayName: clean.displayName,
      nationality: clean.nationality,
      preferredSport: clean.preferredSport,
      level: clean.level,
      rating: clean.rating,
      wins: clean.wins,
      losses: clean.losses,
      updatedAt: serverTimestamp(),
    });
    return fresh;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function savePlayerProfile(profile: PlayerCareerData): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== profile.ownerId) return;
  const path = `playerProfiles/${uid}`;
  try {
    const clean = clampProfilePayload(profile);
    await updateDoc(doc(db, 'playerProfiles', uid), {
      displayName: clean.displayName,
      nationality: clean.nationality,
      dominantHand: clean.dominantHand,
      preferredSport: clean.preferredSport,
      playingPosition: clean.playingPosition,
      coins: clean.coins,
      xp: clean.xp,
      level: clean.level,
      rating: clean.rating,
      wins: clean.wins,
      losses: clean.losses,
      appearance: clean.appearance,
      equipped: clean.equipped,
      sportStats: clean.sportStats,
      savedPresets: clean.savedPresets,
      updatedAt: serverTimestamp(),
    });
    await setDoc(
      doc(db, 'leaderboard', uid),
      {
        ownerId: uid,
        displayName: clean.displayName,
        nationality: clean.nationality,
        preferredSport: clean.preferredSport,
        level: clean.level,
        rating: clean.rating,
        wins: clean.wins,
        losses: clean.losses,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadPlayerInventory(uid: string): Promise<InventoryRecord[]> {
  const path = `playerInventory/${uid}/items`;
  try {
    const q = query(collection(db, 'playerInventory', uid, 'items'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return { itemId: String(data.itemId || d.id), selectedColor: String(data.selectedColor || '#ffffff') };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function purchaseInventoryItem(
  profile: PlayerCareerData,
  itemId: string,
  selectedColor: string,
): Promise<PlayerCareerData> {
  const uid = auth.currentUser?.uid;
  const item = STORE_CATALOG.find((i) => i.id === itemId);
  if (!uid || !item) throw new Error('Invalid store purchase.');
  if (profile.coins < item.price) throw new Error('Not enough coins.');

  const safeItemId = sanitizeId(itemId);
  const nextCoins = profile.coins - item.price;
  const path = `playerInventory/${uid}/items/${safeItemId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'playerInventory', uid, 'items', safeItemId), {
      ownerId: uid,
      itemId: safeItemId,
      selectedColor: selectedColor.slice(0, 16),
      purchasedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'playerProfiles', uid), {
      coins: nextCoins,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { ...profile, coins: nextCoins };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function recordMatchResult(
  profile: PlayerCareerData,
  entry: Omit<MatchResultRecord, 'id'>,
): Promise<PlayerCareerData> {
  const uid = auth.currentUser?.uid;
  const updatedStats = { ...profile.sportStats };
  const prev = updatedStats[entry.sport] ?? { matches: 0, wins: 0, bestScore: 0, pointsScored: 0 };
  const numericScore = parseInt(entry.playerScore, 10) || 0;
  updatedStats[entry.sport] = {
    matches: prev.matches + 1,
    wins: prev.wins + (entry.won ? 1 : 0),
    bestScore: Math.max(prev.bestScore, numericScore),
    pointsScored: prev.pointsScored + Math.max(0, numericScore),
  };

  const nextXp = profile.xp + entry.xpEarned;
  const nextLevel = Math.min(200, Math.floor(nextXp / 250) + 1);
  const nextRating = Math.max(100, Math.min(5000, profile.rating + (entry.won ? 18 : -8)));
  const nextProfile: PlayerCareerData = {
    ...profile,
    xp: nextXp,
    level: nextLevel,
    rating: nextRating,
    coins: profile.coins + entry.coinsEarned,
    wins: profile.wins + (entry.won ? 1 : 0),
    losses: profile.losses + (entry.won ? 0 : 1),
    sportStats: updatedStats,
  };

  if (!uid) return nextProfile;
  const path = 'matchResults';
  try {
    await addDoc(collection(db, 'matchResults'), {
      ownerId: uid,
      sport: entry.sport,
      mode: entry.mode,
      opponentName: entry.opponentName.slice(0, 40),
      playerScore: entry.playerScore.slice(0, 24),
      opponentScore: entry.opponentScore.slice(0, 24),
      won: entry.won,
      xpEarned: entry.xpEarned,
      coinsEarned: entry.coinsEarned,
      createdAt: serverTimestamp(),
    });
    await savePlayerProfile(nextProfile);
    return nextProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadMatchHistory(uid: string): Promise<MatchResultRecord[]> {
  const path = 'matchResults';
  try {
    const q = query(
      collection(db, 'matchResults'),
      where('ownerId', '==', uid),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        sport: data.sport as SportId,
        mode: data.mode,
        opponentName: String(data.opponentName),
        playerScore: String(data.playerScore),
        opponentScore: String(data.opponentScore),
        won: Boolean(data.won),
        xpEarned: Number(data.xpEarned || 0),
        coinsEarned: Number(data.coinsEarned || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadLeaderboard(): Promise<LeaderboardRecord[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('rating', '>=', 100),
      orderBy('rating', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ownerId: String(data.ownerId || d.id),
        displayName: String(data.displayName || 'Athlete'),
        nationality: String(data.nationality || 'USA'),
        preferredSport: (data.preferredSport || 'tennis') as SportId,
        level: Number(data.level || 1),
        rating: Number(data.rating || 1000),
        wins: Number(data.wins || 0),
        losses: Number(data.losses || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function loadTournaments(): Promise<TournamentRecord[]> {
  const path = 'tournaments';
  try {
    const q = query(
      collection(db, 'tournaments'),
      where('tier', 'in', ['local', 'national', 'international', 'championship']),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title),
        sport: data.sport as SportId,
        format: data.format,
        tier: data.tier,
        creatorId: String(data.creatorId),
        creatorName: String(data.creatorName),
        maxPlayers: Number(data.maxPlayers || 8),
        entryFee: Number(data.entryFee || 0),
        prizeCoins: Number(data.prizeCoins || 500),
        status: data.status,
        entryCount: Number(data.entryCount || 0),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTournament(
  profile: PlayerCareerData,
  input: {
    title: string;
    sport: SportId;
    format: 'elimination' | 'round_robin';
    tier: 'local' | 'national' | 'international' | 'championship' | 'private';
    maxPlayers: number;
    entryFee: number;
    prizeCoins: number;
  },
): Promise<TournamentRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in with Google to create tournaments.');
  const path = 'tournaments';
  try {
    const ref = doc(collection(db, 'tournaments'));
    const clean = {
      title: input.title.trim().slice(0, 48),
      sport: input.sport,
      format: input.format,
      tier: input.tier,
      creatorId: uid,
      creatorName: profile.displayName.slice(0, 32),
      maxPlayers: Math.max(2, Math.min(64, input.maxPlayers)),
      entryFee: Math.max(0, Math.min(10000, input.entryFee)),
      prizeCoins: Math.max(0, Math.min(100000, input.prizeCoins)),
      status: 'open' as const,
      entryCount: 0,
    };
    await setDoc(ref, {
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, ...clean };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function registerForTournament(
  profile: PlayerCareerData,
  tournament: TournamentRecord,
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in with Google to register.');
  const path = `tournaments/${tournament.id}/entries/${uid}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'tournaments', tournament.id, 'entries', uid), {
      ownerId: uid,
      displayName: profile.displayName.slice(0, 32),
      nationality: profile.nationality.slice(0, 3),
      rating: profile.rating,
      wins: 0,
      eliminated: false,
      joinedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'tournaments', tournament.id), {
      entryCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadTournamentEntries(tournamentId: string): Promise<TournamentEntryRecord[]> {
  const path = `tournaments/${tournamentId}/entries`;
  try {
    const q = query(collection(db, 'tournaments', tournamentId, 'entries'), limit(64));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        ownerId: String(data.ownerId || d.id),
        displayName: String(data.displayName),
        nationality: String(data.nationality),
        rating: Number(data.rating || 1000),
        wins: Number(data.wins || 0),
        eliminated: Boolean(data.eliminated),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMultiplayerRoom(
  profile: PlayerCareerData,
  sport: SportId,
  mode: 'casual' | 'ranked' | 'private',
): Promise<MultiplayerRoomRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in with Google to create online rooms.');
  const path = 'multiplayerRooms';
  try {
    const ref = doc(collection(db, 'multiplayerRooms'));
    const roomCode = generateRoomCode();
    const roomData = {
      roomCode,
      sport,
      mode,
      isPublic: mode !== 'private',
      hostId: uid,
      hostName: profile.displayName.slice(0, 32),
      status: 'waiting' as const,
      hostScore: 0,
      guestScore: 0,
      turn: 'host' as const,
      actionSeq: 0,
    };
    await setDoc(ref, {
      ...roomData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: ref.id, ...roomData };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listOpenMultiplayerRooms(): Promise<MultiplayerRoomRecord[]> {
  const path = 'multiplayerRooms';
  try {
    const q = query(
      collection(db, 'multiplayerRooms'),
      where('isPublic', '==', true),
      where('status', '==', 'waiting'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MultiplayerRoomRecord, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function joinRoomByCodeOrId(
  profile: PlayerCareerData,
  roomCodeOrId: string,
): Promise<MultiplayerRoomRecord> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in with Google to join online rooms.');
  const clean = roomCodeOrId.trim().toUpperCase();
  const path = 'multiplayerRooms';
  try {
    let targetDocId = '';
    let existingData: Omit<MultiplayerRoomRecord, 'id'> | null = null;

    if (clean.length === 6) {
      const q = query(
        collection(db, 'multiplayerRooms'),
        where('roomCode', '==', clean),
        where('status', '==', 'waiting'),
        limit(1),
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        targetDocId = snap.docs[0].id;
        existingData = snap.docs[0].data() as Omit<MultiplayerRoomRecord, 'id'>;
      }
    } else {
      const d = await getDoc(doc(db, 'multiplayerRooms', roomCodeOrId.trim()));
      if (d.exists()) {
        targetDocId = d.id;
        existingData = d.data() as Omit<MultiplayerRoomRecord, 'id'>;
      }
    }

    if (!targetDocId || !existingData) {
      throw new Error('Room not found or no longer waiting.');
    }
    if (existingData.hostId === uid) {
      return { id: targetDocId, ...existingData };
    }
    if (existingData.status !== 'waiting') {
      throw new Error('Room is already in progress.');
    }

    await updateDoc(doc(db, 'multiplayerRooms', targetDocId), {
      guestId: uid,
      guestName: profile.displayName.slice(0, 32),
      status: 'playing',
      updatedAt: serverTimestamp(),
    });
    return {
      id: targetDocId,
      ...existingData,
      guestId: uid,
      guestName: profile.displayName.slice(0, 32),
      status: 'playing',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pushRoomShotEvent(
  room: MultiplayerRoomRecord,
  patch: { hostScore: number; guestScore: number; turn: 'host' | 'guest'; lastAction: string },
): Promise<void> {
  const path = `multiplayerRooms/${room.id}`;
  try {
    await updateDoc(doc(db, 'multiplayerRooms', room.id), {
      hostScore: patch.hostScore,
      guestScore: patch.guestScore,
      turn: patch.turn,
      lastAction: patch.lastAction.slice(0, 120),
      actionSeq: room.actionSeq + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToRoom(
  roomId: string,
  onUpdate: (room: MultiplayerRoomRecord | null) => void,
): () => void {
  const path = `multiplayerRooms/${roomId}`;
  return onSnapshot(
    doc(db, 'multiplayerRooms', roomId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate({ id: snap.id, ...(snap.data() as Omit<MultiplayerRoomRecord, 'id'>) });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    },
  );
}
