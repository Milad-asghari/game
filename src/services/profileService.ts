import { signInWithPopup, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  ALL_CATALOG_ITEM_IDS,
  DEFAULT_EQUIPPED_LOADOUT,
  STARTER_UNLOCKED_ITEMS,
} from '../game/rpgCatalog';
import type { EquippedLoadout, OperatorProfile } from '../game/types';

export const SECRET_UNLOCK_CODE = '1394';

export async function signInWithGoogleAccount() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutAccount() {
  return signOut(auth);
}

export async function fetchOperatorProfile(uid: string): Promise<OperatorProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as OperatorProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function createOperatorProfile(
  uid: string,
  rawCallsign: string,
  secretCodeInput: string,
): Promise<OperatorProfile> {
  const sanitizedCallsign = rawCallsign.replace(/[^a-zA-Z0-9_\- ]/g, '').trim().slice(0, 24);
  const callsign = sanitizedCallsign.length >= 2 ? sanitizedCallsign : 'Commander';
  const unlockedBySecret = secretCodeInput.trim() === SECRET_UNLOCK_CODE;

  const unlockedItems = unlockedBySecret
    ? [...ALL_CATALOG_ITEM_IDS]
    : [...STARTER_UNLOCKED_ITEMS];

  const profileData: OperatorProfile = {
    uid,
    callsign,
    wins: 0,
    level: 1,
    xp: 0,
    totalKills: 0,
    totalHeadshots: 0,
    bestStreak: 0,
    allUnlocked: unlockedBySecret,
    signUpCodeAsked: true,
    level2CodeAsked: false,
    unlockedItems,
    equipped: { ...DEFAULT_EQUIPPED_LOADOUT },
  };

  const path = `users/${uid}`;
  try {
    await setDoc(doc(db, 'users', uid), {
      ...profileData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profileData;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function resolveLevel2SecretCode(
  profile: OperatorProfile,
  secretCodeInput: string,
): Promise<OperatorProfile> {
  const unlockedBySecret = secretCodeInput.trim() === SECRET_UNLOCK_CODE;
  const nextAllUnlocked = profile.allUnlocked || unlockedBySecret;
  const nextItems = nextAllUnlocked
    ? [...ALL_CATALOG_ITEM_IDS]
    : [...profile.unlockedItems];

  const path = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      allUnlocked: nextAllUnlocked,
      level2CodeAsked: true,
      unlockedItems: nextItems,
      updatedAt: serverTimestamp(),
    });
    return {
      ...profile,
      allUnlocked: nextAllUnlocked,
      level2CodeAsked: true,
      unlockedItems: nextItems,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function unlockAndEquipArmoryItem(
  profile: OperatorProfile,
  itemId: string,
  costXp: number,
  equipPatch: Partial<EquippedLoadout>,
): Promise<OperatorProfile> {
  const alreadyOwned = profile.allUnlocked || profile.unlockedItems.includes(itemId);
  if (!alreadyOwned && profile.xp < costXp) {
    throw new Error('Insufficient XP to unlock this item.');
  }

  const nextXp = alreadyOwned ? profile.xp : profile.xp - costXp;
  const nextItems = alreadyOwned
    ? profile.unlockedItems
    : [...profile.unlockedItems, itemId];
  const nextEquipped: EquippedLoadout = {
    ...profile.equipped,
    ...equipPatch,
  };

  const path = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      xp: nextXp,
      unlockedItems: nextItems,
      equipped: nextEquipped,
      updatedAt: serverTimestamp(),
    });
    return {
      ...profile,
      xp: nextXp,
      unlockedItems: nextItems,
      equipped: nextEquipped,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function recordMatchProgression(
  profile: OperatorProfile,
  won: boolean,
  kills: number,
  headshots: number,
  bestStreak: number,
): Promise<{ updated: OperatorProfile; levelsGained: number; xpEarned: number }> {
  const nextWins = profile.wins + (won ? 1 : 0);
  // Every 10 wins = 1 level up, each level up provides 10 XP
  const computedLevel = Math.floor(nextWins / 10) + 1;
  const nextLevel = Math.max(profile.level, computedLevel);
  const levelsGained = Math.max(0, nextLevel - profile.level);
  const xpEarned = levelsGained * 10;
  const nextXp = profile.xp + xpEarned;

  const nextTotalKills = profile.totalKills + Math.max(0, kills);
  const nextTotalHeadshots = profile.totalHeadshots + Math.max(0, headshots);
  const nextBestStreak = Math.max(profile.bestStreak, bestStreak);

  const path = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      wins: nextWins,
      level: nextLevel,
      xp: nextXp,
      totalKills: nextTotalKills,
      totalHeadshots: nextTotalHeadshots,
      bestStreak: nextBestStreak,
      updatedAt: serverTimestamp(),
    });
    return {
      updated: {
        ...profile,
        wins: nextWins,
        level: nextLevel,
        xp: nextXp,
        totalKills: nextTotalKills,
        totalHeadshots: nextTotalHeadshots,
        bestStreak: nextBestStreak,
      },
      levelsGained,
      xpEarned,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
