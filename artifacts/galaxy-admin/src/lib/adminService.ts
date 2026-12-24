import { ref, get, update } from "firebase/database";
import { db } from "@/lib/firebase";

/* ================================
   USER PROFILE TYPES
================================ */

export interface UserProfile {
  uid: string;
  userId?: string;
  name?: string;
  username?: string;
  email?: string;
  avatar?: string;

  age?: number;
  gender?: string;
  country?: string;
  bio?: string;

  coins?: number;
  receivedCoins?: number;
  spentCoins?: number;
  topUpCoins?: number;
  receivedGifts?: number;
  withdrawnCoins?: number;

  level?: number;
  xp?: number;
  vip?: boolean;

  followers?: number;
  following?: number;
  friends?: number;
  roomsJoined?: number;
  messagesSent?: number;
  giftsGiven?: number;
  totalEarnings?: number;

  online?: boolean;
  lastSeen?: number;
  createdAt?: number;
  updatedAt?: number;
  loginType?: string;

  isBanned?: boolean;
  banReason?: string;
  banUntil?: number;
  bannedAt?: number;
  bannedBy?: string;

  shadowBanned?: boolean;
  shadowBannedAt?: number;

  deviceBanned?: boolean;
  deviceBannedAt?: number;

  globalRole?: string;

  [key: string]: any;
}

export interface AdminUserProfileUpdate {
  name?: string;
  username?: string;
  userId?: string;
  email?: string;
  age?: number;
  gender?: string;
  country?: string;
  bio?: string;
  level?: number;
  xp?: number;
  coins?: number;
  avatar?: string;
}

/* ================================
   HELPER
================================ */

function cleanData(
  data: Record<string, any>
): Record<string, any> {
  const cleaned: Record<string, any> = {};

  Object.entries(data).forEach(([key, value]) => {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  });

  return cleaned;
}

/* ================================
   GET ALL USERS
================================ */

export async function getAllUsers(): Promise<UserProfile[]> {
  const snapshot = await get(ref(db, "users"));

  if (!snapshot.exists()) {
    return [];
  }

  const data = snapshot.val();

  return Object.entries(data).map(([uid, value]) => {
    const user = (value || {}) as Record<string, any>;

    return {
      ...user,
      uid,
    } as UserProfile;
  });
}

/* ================================
   SEARCH USERS
================================ */

export async function searchUsers(
  searchQuery: string
): Promise<UserProfile[]> {
  const query = searchQuery.trim().toLowerCase();

  if (!query) {
    return getAllUsers();
  }

  const users = await getAllUsers();

  return users.filter(user => {
    const searchableValues = [
      user.name,
      user.username,
      user.email,
      user.userId,
      user.uid,
      user.country,
    ];

    return searchableValues.some(value =>
      String(value || "").toLowerCase().includes(query)
    );
  });
}

/* ================================
   UPDATE USER PROFILE
================================ */

export async function updateUserProfile(
  uid: string,
  data: AdminUserProfileUpdate
): Promise<void> {
  if (!uid) {
    throw new Error("User UID is required");
  }

  const updates = cleanData({
    ...data,
    updatedAt: Date.now(),
  });

  await update(ref(db, `users/${uid}`), updates);
}

/* ================================
   UPDATE USER COINS
================================ */

export async function setUserCoins(
  uid: string,
  coins: number
): Promise<void> {
  if (!uid) {
    throw new Error("User UID is required");
  }

  if (!Number.isFinite(coins) || coins < 0) {
    throw new Error("Invalid coin amount");
  }

  await update(ref(db, `users/${uid}`), {
    coins,
    updatedAt: Date.now(),
  });
}

/* ================================
   BAN USER
================================ */

export async function banUser(
  uid: string,
  adminUid: string,
  reason: string,
  durationHours?: number
): Promise<void> {
  if (!uid) {
    throw new Error("User UID is required");
  }

  if (!reason.trim()) {
    throw new Error("Ban reason is required");
  }

  if (
    durationHours !== undefined &&
    (!Number.isFinite(durationHours) || durationHours <= 0)
  ) {
    throw new Error("Invalid ban duration");
  }

  const now = Date.now();

  const banUntil =
    durationHours !== undefined
      ? now + durationHours * 60 * 60 * 1000
      : null;

  await update(ref(db, `users/${uid}`), {
    isBanned: true,
    banReason: reason.trim(),
    banUntil,
    bannedAt: now,
    bannedBy: adminUid || "admin",
    updatedAt: now,
  });
}

/* ================================
   UNBAN USER
================================ */

export async function unbanUser(
  uid: string
): Promise<void> {
  if (!uid) {
    throw new Error("User UID is required");
  }

  await update(ref(db, `users/${uid}`), {
    isBanned: false,
    banReason: null,
    banUntil: null,
    bannedAt: null,
    bannedBy: null,
    updatedAt: Date.now(),
  });
}

/* ================================
   SHADOW BAN / REMOVE SHADOW BAN
================================ */

export async function shadowBanUser(
  uid: string,
  enabled: boolean
): Promise<void> {
  if (!uid) {
    throw new Error("User UID is required");
  }

  await update(ref(db, `users/${uid}`), {
    shadowBanned: enabled,
    shadowBannedAt: enabled ? Date.now() : null,
    updatedAt: Date.now(),
  });
}

/* ================================
   DEVICE BAN / REMOVE DEVICE BAN
================================ */

export async function deviceBanUser(
  uid: string,
  enabled: boolean
): Promise<void> {
  if (!uid) {
    throw new Error("User UID is required");
  }

  await update(ref(db, `users/${uid}`), {
    deviceBanned: enabled,
    deviceBannedAt: enabled ? Date.now() : null,
    updatedAt: Date.now(),
  });
}

/* ================================
   OFFICIAL ROLE
================================ */

export async function setOfficialRole(
  uid: string,
  enabled: boolean
): Promise<void> {
  if (!uid) {
    throw new Error("User UID is required");
  }

  await update(ref(db, `users/${uid}`), {
    globalRole: enabled ? "official" : "user",
    updatedAt: Date.now(),
  });
}
