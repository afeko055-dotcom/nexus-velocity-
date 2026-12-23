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
  runTransaction,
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
  const validUsername =
    typeof profile.username === 'string' && validateUsernameFormat(profile.username).valid
      ? validateUsernameFormat(profile.username).clean
      : undefined;
  const safeDisplayName = (profile.displayName || '').trim().slice(0, 32) || 'Pro Athlete';
  const safeNationality = (profile.nationality || '').trim().slice(0, 3).toUpperCase();
  return {
    ownerId: profile.ownerId,
    ...(validUsername ? { username: validUsername } : {}),
    displayName: safeDisplayName,
    nationality: safeNationality.length >= 2 ? safeNationality : 'USA',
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

const inFlightProfileLoads = new Map<string, Promise<PlayerCareerData>>();

export function loadOrCreatePlayerProfile(
  uid: string,
  fallbackName: string,
): Promise<PlayerCareerData> {
  const existingPromise = inFlightProfileLoads.get(uid);
  if (existingPromise) return existingPromise;

  const task = (async (): Promise<PlayerCareerData> => {
    const path = `playerProfiles/${uid}`;
    const ref = doc(db, 'playerProfiles', uid);
    const lbRef = doc(db, 'leaderboard', uid);

    let existingSnap;
    try {
      existingSnap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }

    if (existingSnap.exists()) {
      const data = existingSnap.data() as PlayerCareerData;
      return {
        ...createDefaultProfile(uid, data.displayName || fallbackName),
        ...data,
        ownerId: uid,
      };
    }

    const safeFallback = (fallbackName || '').trim().slice(0, 32) || 'Pro Athlete';
    const fresh = createDefaultProfile(uid, safeFallback);
    const clean = clampProfilePayload(fresh);

    try {
      return await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (snap.exists()) {
          const data = snap.data() as PlayerCareerData;
          return {
            ...createDefaultProfile(uid, data.displayName || safeFallback),
            ...data,
            ownerId: uid,
          };
        }
        const lbSnap = await tx.get(lbRef);
        tx.set(ref, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (!lbSnap.exists()) {
          tx.set(lbRef, {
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
        }
        return fresh;
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  })().finally(() => {
    inFlightProfileLoads.delete(uid);
  });

  inFlightProfileLoads.set(uid, task);
  return task;
}

export async function savePlayerProfile(profile: PlayerCareerData): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || uid !== profile.ownerId) return;
  const path = `playerProfiles/${uid}`;
  try {
    const clean = clampProfilePayload(profile);
    await updateDoc(doc(db, 'playerProfiles', uid), {
      ...(clean.username ? { username: clean.username } : {}),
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

const LOCAL_USERNAMES_KEY = 'umsw_taken_usernames_v1';
const LOCAL_ACCOUNT_USERNAMES_KEY = 'umsw_account_usernames_v1';

export function getSavedAccountUsername(uid: string): string | null {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNT_USERNAMES_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    const val = map[uid];
    return typeof val === 'string' && validateUsernameFormat(val).valid ? val.trim() : null;
  } catch {
    return null;
  }
}

export function saveAccountUsernameLocal(uid: string, username: string): void {
  if (!uid) return;
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNT_USERNAMES_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    map[uid] = username.trim();
    localStorage.setItem(LOCAL_ACCOUNT_USERNAMES_KEY, JSON.stringify(map));
  } catch {}
}

export async function saveUsernameToAccountProfile(uid: string, username: string): Promise<void> {
  const check = validateUsernameFormat(username);
  if (!uid || !check.valid) return;
  saveAccountUsernameLocal(uid, check.clean);
  if (auth.currentUser?.uid !== uid) return;
  try {
    await updateDoc(doc(db, 'playerProfiles', uid), {
      username: check.clean,
      displayName: check.clean,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Keep per-account local backup intact when cloud sync fails temporarily
  }
  try {
    await updateDoc(doc(db, 'leaderboard', uid), {
      displayName: check.clean,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Leaderboard doc may not exist yet for a brand-new account; profile save will create it
  }
}

export function normalizeUsernameKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsernameFormat(raw: string): { valid: boolean; error?: string; clean: string; key: string } {
  const clean = raw.trim();
  const key = normalizeUsernameKey(clean);
  if (clean.length < 3) {
    return { valid: false, error: 'Username must be at least 3 characters long.', clean, key };
  }
  if (clean.length > 20) {
    return { valid: false, error: 'Username must be 20 characters or fewer.', clean, key };
  }
  if (!/^[a-zA-Z0-9_]+$/.test(clean)) {
    return { valid: false, error: 'Use only letters, numbers, and underscores (_).', clean, key };
  }
  return { valid: true, clean, key };
}

function readLocalTakenUsernames(): Record<string, string> {
  try {
    const raw = localStorage.getItem(LOCAL_USERNAMES_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function writeLocalTakenUsernames(map: Record<string, string>): void {
  try {
    localStorage.setItem(LOCAL_USERNAMES_KEY, JSON.stringify(map));
  } catch {}
}

export async function claimUniqueUsername(
  rawUsername: string,
  currentUsername: string | null,
  ownerToken: string,
): Promise<{ ok: true; username: string } | { ok: false; error: string }> {
  const check = validateUsernameFormat(rawUsername);
  if (!check.valid) return { ok: false, error: check.error || 'Invalid username.' };

  const oldKey = currentUsername ? normalizeUsernameKey(currentUsername) : null;

  // Check local reservation registry first (instant offline protection too)
  const localMap = readLocalTakenUsernames();
  if (localMap[check.key] && localMap[check.key] !== ownerToken) {
    return {
      ok: false,
      error: `The username "${check.clean}" is already used. Please choose a different name.`,
    };
  }

  const uid = auth.currentUser?.uid;
  if (uid) {
    const targetRef = doc(db, 'usernames', check.key);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(targetRef);
        if (snap.exists() && snap.data()?.ownerId !== uid) {
          throw new Error('USERNAME_TAKEN');
        }
        if (oldKey && oldKey !== check.key) {
          const oldRef = doc(db, 'usernames', oldKey);
          const oldSnap = await tx.get(oldRef);
          if (oldSnap.exists() && oldSnap.data()?.ownerId === uid) {
            tx.delete(oldRef);
          }
        }
        if (!snap.exists()) {
          tx.set(targetRef, {
            ownerId: uid,
            username: check.clean,
            createdAt: serverTimestamp(),
          });
        }
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'USERNAME_TAKEN') {
        return {
          ok: false,
          error: `The username "${check.clean}" is already used. Please choose a different name.`,
        };
      }
      // If unverified or offline, check read-only doc existence as fallback
      try {
        const snap = await getDoc(targetRef);
        if (snap.exists() && snap.data()?.ownerId !== uid) {
          return {
            ok: false,
            error: `The username "${check.clean}" is already used. Please choose a different name.`,
          };
        }
      } catch {
        // Proceed with local uniqueness check when cloud read is unavailable
      }
    }
  } else {
    // Even guests can check global Firestore availability if online (read-only lookup)
    try {
      const snap = await getDoc(doc(db, 'usernames', check.key));
      if (snap.exists() && snap.data()?.ownerId !== ownerToken) {
        return {
          ok: false,
          error: `The username "${check.clean}" is already used. Please choose a different name.`,
        };
      }
    } catch {
      // Offline / rule fallback uses local uniqueness check above
    }
  }

  // Commit in local registry & release old local name if owned by same user
  if (oldKey && oldKey !== check.key && localMap[oldKey] === ownerToken) {
    delete localMap[oldKey];
  }
  localMap[check.key] = ownerToken;
  writeLocalTakenUsernames(localMap);
  if (uid) {
    saveAccountUsernameLocal(uid, check.clean);
  }

  return { ok: true, username: check.clean };
}

