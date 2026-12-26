import {
  ref,
  get,
  set,
  update,
  remove,
  push,
  onValue,
  off,
  runTransaction,
} from "firebase/database";

import { db } from "./firebase";

export const SUPER_ADMIN_USER_ID = "306623582";

// =====================================================
// TYPES
// =====================================================

export interface UserProfile {
  uid: string;
  userId: string;
  name: string;
  email: string;
  avatar: string;
  coins: number;
  level: number;
  xp: number;
  vip: boolean;
  online: boolean;
  lastSeen: number;
  createdAt: number;

  isBanned?: boolean;
  banUntil?: number | null;
  banReason?: string;
  bannedBy?: string;

  deviceBanned?: boolean;
  shadowBanned?: boolean;

  globalRole?: "official" | "user";
  isSuperAdmin?: boolean;

  followers?: number;
  following?: number;
  friends?: number;
  roomsJoined?: number;
  messagesSent?: number;
  giftsGiven?: number;
  totalEarnings?: number;

  customBadges?: Record<
    string,
    {
      id: string;
      name: string;
      icon: string;
      imageUrl?: string;
    }
  >;
}

export interface RechargeRequest {
  id: string;
  uid: string;
  userName: string;
  userAvatar: string;
  userId: string;
  transactionId: string;
  packageId: string;
  inrPaid: number;
  coinsRequested: number;
  totalCoins: number;
  status: "pending" | "approved" | "rejected";
  createdAt: number;
  processedAt?: number;
  processedBy?: string;
  rejectReason?: string;
}

export interface Room {
  id: string;
  name: string;
  topic: string;
  host: string;
  hostId: string;
  listeners: number;
  isLive: boolean;
  createdAt: number;
  category: string;
  coverEmoji?: string;
  isPrivate?: boolean;
  announcement?: string;
  isOfficial?: boolean;
}

export interface CreateOfficialRoomData {
  name: string;
  topic?: string;
  category?: string;
  coverEmoji?: string;
}

export interface GlobalAlert {
  id: string;
  message: string;
  type: "info" | "warning" | "success" | "error";
  createdAt: number;
  active: boolean;
}

export interface RewardGift {
  id: string;
  emoji: string;
  name: string;
  cost: number;
  enabled?: boolean;
  url?: string;
}

export interface RewardStoreItem {
  id: string;
  name: string;
  icon: string;
  category: "frame" | "entry" | "theme";
  price: number;
  preview: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  imageUrl?: string;
}

export type RewardKind =
  | "diamonds"
  | "gift"
  | "store_item"
  | "image";

export interface RewardPayload {
  kind: RewardKind;
  title: string;
  description?: string;
  amount?: number;
  emoji?: string;
  imageUrl?: string;
  itemId?: string;
  itemCategory?: string;
  rarity?: string;
}

// =====================================================
// HELPER: REMOVE UNDEFINED VALUES
// Firebase Realtime Database does not accept undefined.
// =====================================================

function cleanUndefined(value: any): any {
  if (Array.isArray(value)) {
    return value.map(cleanUndefined);
  }

  if (value && typeof value === "object") {
    const result: Record<string, any> = {};

    Object.entries(value).forEach(([key, val]) => {
      if (val !== undefined) {
        result[key] = cleanUndefined(val);
      }
    });

    return result;
  }

  return value;
}

// =====================================================
// USERS
// =====================================================

export async function getAllUsers(): Promise<UserProfile[]> {
  try {
    const snap = await get(ref(db, "users"));

    if (!snap.exists()) return [];

    const val = snap.val() as Record<string, UserProfile>;

    return Object.entries(val)
      .map(([uid, user]) => ({
        ...user,
        uid,
      }))
      .sort(
        (a, b) =>
          (b.createdAt || 0) - (a.createdAt || 0)
      );
  } catch (error: any) {
    console.error("Error fetching users:", error);

    if (error.message?.includes("permission_denied")) {
      throw new Error(
        "Permission denied: Check Firebase security rules."
      );
    }

    throw error;
  }
}

export async function searchUsers(
  query: string
): Promise<UserProfile[]> {
  const all = await getAllUsers();
  const q = query.trim().toLowerCase();

  if (!q) return all;

  return all.filter((u) =>
    [
      u.name,
      u.email,
      u.userId,
      u.uid,
    ].some((value) =>
      String(value || "").toLowerCase().includes(q)
    )
  );
}

export async function getUser(
  uid: string
): Promise<UserProfile | null> {
  try {
    const snap = await get(ref(db, `users/${uid}`));

    return snap.exists()
      ? { ...snap.val(), uid }
      : null;
  } catch (error) {
    console.error("Error fetching user:", error);
    throw error;
  }
}

// =====================================================
// REWARD GIFTS
// =====================================================

export const FALLBACK_REWARD_GIFTS: RewardGift[] = [
  { id: "rose", emoji: "🌹", name: "Rose", cost: 10 },
  { id: "heart", emoji: "❤️", name: "Heart", cost: 20 },
  { id: "star", emoji: "⭐", name: "Star", cost: 50 },
  { id: "crown", emoji: "👑", name: "Crown", cost: 100 },
  { id: "diamond", emoji: "💎", name: "Diamond", cost: 200 },
  { id: "rocket", emoji: "🚀", name: "Rocket", cost: 500 },
];

export const REWARD_STORE_ITEMS: RewardStoreItem[] = [
  {
    id: "frame_golden_crown",
    name: "Golden Crown",
    icon: "👑",
    category: "frame",
    price: 1000,
    preview: "conic-gradient(from 0deg, #FFD700, #FFA500, #FF8C00, #FFD700)",
    rarity: "legendary",
  },
  {
    id: "frame_neon_glow",
    name: "Neon Glow",
    icon: "💡",
    category: "frame",
    price: 1000,
    preview: "conic-gradient(from 0deg, #00ff88, #00ffff, #8a2be2, #00ff88)",
    rarity: "epic",
  },
  {
    id: "frame_fire",
    name: "Inferno Blaze",
    icon: "🔥",
    category: "frame",
    price: 1000,
    preview: "conic-gradient(from 0deg, #ff4500, #ff8c00, #ff0000, #ff4500)",
    rarity: "epic",
  },
  {
    id: "frame_ice_crystal",
    name: "Ice Crystal",
    icon: "❄️",
    category: "frame",
    price: 1000,
    preview: "conic-gradient(from 0deg, #00bfff, #e0f7fa, #4fc3f7, #00bfff)",
    rarity: "rare",
  },
  {
    id: "frame_galaxy",
    name: "Galaxy Vortex",
    icon: "🌌",
    category: "frame",
    price: 1000,
    preview: "conic-gradient(from 0deg, #6a0dad, #1e90ff, #ff00ff, #6a0dad)",
    rarity: "legendary",
  },
  {
    id: "entry_lightning",
    name: "Lightning Strike",
    icon: "⚡",
    category: "entry",
    price: 300,
    preview: "linear-gradient(135deg, #FFD700, #FF6B35)",
    rarity: "common",
  },
  {
    id: "entry_stars",
    name: "Starfall",
    icon: "⭐",
    category: "entry",
    price: 600,
    preview: "linear-gradient(135deg, #6C5CE7, #A29BFE)",
    rarity: "rare",
  },
  {
    id: "entry_phoenix",
    name: "Phoenix Rise",
    icon: "🦅",
    category: "entry",
    price: 1000,
    preview: "linear-gradient(135deg, #FF6B35, #FF1744)",
    rarity: "epic",
  },
  {
    id: "entry_galaxy",
    name: "Galaxy Portal",
    icon: "🌀",
    category: "entry",
    price: 1800,
    preview: "linear-gradient(135deg, #0D47A1, #6C5CE7, #E040FB)",
    rarity: "legendary",
  },
  {
    id: "theme_midnight",
    name: "Midnight Blue",
    icon: "🌙",
    category: "theme",
    price: 400,
    preview: "linear-gradient(180deg, #0D1B2A, #1B2838)",
    rarity: "common",
  },
  {
    id: "theme_sakura",
    name: "Sakura Garden",
    icon: "🌸",
    category: "theme",
    price: 700,
    preview: "linear-gradient(180deg, #2D1B38, #1A0F2E)",
    rarity: "rare",
  },
  {
    id: "theme_aurora",
    name: "Aurora Borealis",
    icon: "🌌",
    category: "theme",
    price: 2500,
    preview: "linear-gradient(180deg, #0A2E1A, #1A0F2E, #0D1B4A)",
    rarity: "legendary",
  },
];

export async function getRewardGifts(): Promise<RewardGift[]> {
  const snap = await get(ref(db, "appConfig/gifts"));

  if (!snap.exists()) return FALLBACK_REWARD_GIFTS;

  const gifts = Object.values(
    snap.val() as Record<string, RewardGift>
  )
    .filter((gift) => gift.enabled !== false)
    .sort((a, b) => a.cost - b.cost);

  return gifts.length ? gifts : FALLBACK_REWARD_GIFTS;
}

// =====================================================
// REWARD ASSISTANT
// =====================================================

export async function sendRewardToUser(
  uid: string,
  adminName: string,
  payload: RewardPayload
): Promise<string> {
  const user = await getUser(uid);

  if (!user) {
    throw new Error("User not found");
  }

  if (
    payload.kind === "diamonds" &&
    (!payload.amount ||
      payload.amount < 1 ||
      payload.amount > 100000000)
  ) {
    throw new Error("Enter a valid diamond amount");
  }

  if (
    payload.kind === "image" &&
    !payload.imageUrl
  ) {
    throw new Error("Upload a PNG reward image");
  }

  const rewardId =
    `reward_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 8)}`;

  const now = Date.now();

  const conversationId = `reward_assistant_${uid}`;

  const rewardRecord = cleanUndefined({
    id: rewardId,
    recipientUid: uid,
    ...payload,
    sentBy: adminName || "Galaxy Admin",
    createdAt: now,
    status: "delivered",
  });

  // Add diamonds safely
  if (payload.kind === "diamonds") {
    await runTransaction(
      ref(db, `users/${uid}/coins`),
      (current) =>
        (current ?? 0) + (payload.amount || 0)
    );
  }

  const updates: Record<string, any> = {};

  // Store inventory
  if (
    payload.kind === "store_item" &&
    payload.itemId
  ) {
    updates[
      `users/${uid}/inventory/${payload.itemId}`
    ] = {
      itemId: payload.itemId,
      purchasedAt: now,
      equipped: false,
      grantedBy: "reward_assistant",
    };
  }

  const txId = `tx_${rewardId}`;

  updates[
    `users/${uid}/rewardRecords/${rewardId}`
  ] = rewardRecord;

  updates[
    `users/${uid}/transactions/${txId}`
  ] = {
    id: txId,
    type: "gift_received",
    amount: payload.amount || 0,
    description: `Reward Assistant: ${payload.title}`,
    timestamp: now,
  };

  updates[
    `notifications/${uid}/reward_${rewardId}`
  ] = {
    id: `reward_${rewardId}`,
    type: "gift",
    title: "Reward received",
    body:
      payload.kind === "diamonds"
        ? `You received ${payload.amount} diamonds`
        : `You received ${payload.title}`,
    icon: payload.emoji || "🎁",
    read: false,
    timestamp: now,
    data: {
      rewardId,
      conversationId,
    },
  };

  updates[`adminRewardHistory/${rewardId}`] =
    rewardRecord;

  // Reward assistant conversation
  const conversationSnap = await get(
    ref(db, `conversations/${conversationId}`)
  );

  if (!conversationSnap.exists()) {
    updates[`conversations/${conversationId}`] = {
      id: conversationId,
      participants: [
        uid,
        "system_reward_assistant",
      ],
      participantNames: [
        user.name || "User",
        "Reward Assistant",
      ],
      participantAvatars: [
        user.avatar || "",
        "🎁",
      ],
      participantIsSystem: {
        "0": false,
        "1": true,
      },
      lastMessage: payload.title,
      lastMessageType: "reward",
      lastTime: now,
      unread: {
        [uid]: 1,
        system_reward_assistant: 0,
      },
      createdAt: now,
    };
  } else {
    const current = conversationSnap.val() || {};

    updates[
      `conversations/${conversationId}/unread/${uid}`
    ] = (current.unread?.[uid] || 0) + 1;

    updates[
      `conversations/${conversationId}/lastMessage`
    ] = payload.title;

    updates[
      `conversations/${conversationId}/lastMessageType`
    ] = "reward";

    updates[
      `conversations/${conversationId}/lastTime`
    ] = now;
  }

  updates[
    `userConvs/${uid}/${conversationId}`
  ] = true;

  // Create assistant message
  const messageKey = push(
    ref(db, `messages/${conversationId}`)
  ).key;

  if (!messageKey) {
    throw new Error("Could not create reward message");
  }

  updates[
    `messages/${conversationId}/${messageKey}`
  ] = cleanUndefined({
    id: messageKey,
    senderId: "system_reward_assistant",
    senderName: "Reward Assistant",
    senderDP: "🎁",
    text: payload.title,
    timestamp: now,
    type: "reward",
    status: "delivered",
    reward: {
      rewardId,
      rewardType: payload.kind,
      title: payload.title,
      description: payload.description,
      amount: payload.amount,
      emoji: payload.emoji,
      imageUrl: payload.imageUrl,
      itemId: payload.itemId,
      itemCategory: payload.itemCategory,
      rarity: payload.rarity,
    },
  });

  // Final safety check before Firebase update
  await update(ref(db), cleanUndefined(updates));

  return rewardId;
}

// =====================================================
// COINS
// =====================================================

export async function setUserCoins(
  uid: string,
  coins: number
): Promise<void> {
  if (!Number.isFinite(coins) || coins < 0) {
    throw new Error("Invalid coin amount");
  }

  await update(ref(db, `users/${uid}`), {
    coins,
  });
}

export async function addCoins(
  uid: string,
  amount: number
): Promise<void> {
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error("Invalid coin amount");
  }

  const coinsRef = ref(db, `users/${uid}/coins`);

  await runTransaction(coinsRef, (current: number | null) => {
    return (current ?? 0) + amount;
  });
}

// =====================================================
// USER MODERATION
// =====================================================

export async function banUser(
  uid: string,
  adminUid: string,
  reason: string,
  durationHours?: number
): Promise<void> {
  const banUntil = durationHours
    ? Date.now() + durationHours * 3600 * 1000
    : null;

  await update(ref(db, `users/${uid}`), {
    isBanned: true,
    banUntil,
    banReason: reason,
    bannedBy: adminUid,
  });
}

export async function unbanUser(
  uid: string
): Promise<void> {
  await update(ref(db, `users/${uid}`), {
    isBanned: false,
    banUntil: null,
    banReason: null,
    bannedBy: null,
  });
}

export async function shadowBanUser(
  uid: string,
  enabled: boolean
): Promise<void> {
  await update(ref(db, `users/${uid}`), {
    shadowBanned: enabled,
  });
}

export async function deviceBanUser(
  uid: string,
  enabled: boolean
): Promise<void> {
  await update(ref(db, `users/${uid}`), {
    deviceBanned: enabled,
  });
}

export async function setOfficialRole(
  uid: string,
  isOfficial: boolean
): Promise<void> {
  await update(ref(db, `users/${uid}`), {
    globalRole: isOfficial ? "official" : "user",
  });
}

// =====================================================
// CUSTOM BADGES
// =====================================================

export async function setCustomBadge(
  uid: string,
  badge: {
    id: string;
    name: string;
    icon: string;
    imageUrl?: string;
  }
): Promise<void> {
  await set(
    ref(db, `users/${uid}/customBadges/${badge.id}`),
    cleanUndefined(badge)
  );
}

export async function removeCustomBadge(
  uid: string,
  badgeId: string
): Promise<void> {
  await remove(
    ref(db, `users/${uid}/customBadges/${badgeId}`)
  );
}

// =====================================================
// RECHARGE REQUESTS
// =====================================================

export function subscribeRechargeRequests(
  cb: (requests: RechargeRequest[]) => void
): () => void {
  const r = ref(db, "rechargeRequests");

  const listener = onValue(r, (snap) => {
    if (!snap.exists()) {
      cb([]);
      return;
    }

    const val = snap.val() as Record<
      string,
      Omit<RechargeRequest, "id">
    >;

    const list = Object.entries(val)
      .map(([id, data]) => ({
        ...data,
        id,
      }))
      .sort(
        (a, b) => b.createdAt - a.createdAt
      );

    cb(list);
  });

  return () => off(r, "value", listener);
}

export async function approveRechargeRequest(
  requestId: string,
  adminUid: string,
  request: RechargeRequest
): Promise<void> {
  if (request.status !== "pending") {
    throw new Error("Recharge request is not pending");
  }

  await update(
    ref(db, `rechargeRequests/${requestId}`),
    {
      status: "approved",
      processedAt: Date.now(),
      processedBy: adminUid,
    }
  );

  await addCoins(request.uid, request.totalCoins);

  const id = `tx_${Date.now()}_admin`;

  await set(
    ref(db, `users/${request.uid}/transactions/${id}`),
    {
      id,
      type: "recharge",
      amount: request.totalCoins,
      description:
        `UPI Recharge ₹${request.inrPaid} → ${request.totalCoins} coins (Txn: ${request.transactionId})`,
      timestamp: Date.now(),
    }
  );
}

export async function rejectRechargeRequest(
  requestId: string,
  adminUid: string,
  reason: string
): Promise<void> {
  await update(
    ref(db, `rechargeRequests/${requestId}`),
    {
      status: "rejected",
      processedAt: Date.now(),
      processedBy: adminUid,
      rejectReason: reason || "Not approved",
    }
  );
}

// =====================================================
// ROOMS
// =====================================================

export function subscribeRooms(
  cb: (rooms: Room[]) => void
): () => void {
  const roomsRef = ref(db, "rooms");

  const listener = onValue(roomsRef, (snap) => {
    if (!snap.exists()) {
      cb([]);
      return;
    }

    const val = snap.val() as Record<string, any>;

    const rooms: Room[] = Object.entries(val).map(
      ([id, room]) => ({
        ...room,
        id,
      })
    );

    rooms.sort(
      (a, b) =>
        (b.createdAt || 0) - (a.createdAt || 0)
    );

    cb(rooms);
  });

  return () => off(roomsRef, "value", listener);
}

// =====================================================
// CREATE OFFICIAL ROOM WITH UNIQUE 5-DIGIT ID
// =====================================================

export async function createOfficialRoom(
  data: CreateOfficialRoomData
): Promise<string> {
  const name = data.name.trim();

  if (!name) {
    throw new Error("Room name is required");
  }

  let roomId = "";
  let attempts = 0;

  while (attempts < 100) {
    const candidate = String(
      Math.floor(10000 + Math.random() * 90000)
    );

    const existing = await get(
      ref(db, `rooms/${candidate}`)
    );

    if (!existing.exists()) {
      roomId = candidate;
      break;
    }

    attempts++;
  }

  if (!roomId) {
    throw new Error("Could not generate a unique Room ID");
  }

  const now = Date.now();

  const roomData: Room = {
    id: roomId,
    name,
    topic: data.topic?.trim() || "Official Nimo Chat Room",
    host: "Galaxy Admin",
    hostId: SUPER_ADMIN_USER_ID,
    listeners: 0,
    isLive: false,
    createdAt: now,
    category: data.category?.trim() || "Official",
    coverEmoji: data.coverEmoji || "🌌",
    isPrivate: false,
    isOfficial: true,
  };

  const updates: Record<string, any> = {};

  updates[`rooms/${roomId}`] = roomData;

  updates[`appConfig/officialRooms/${roomId}`] = {
    roomId,
    name,
    addedAt: now,
    createdBy: SUPER_ADMIN_USER_ID,
  };

  updates[`users/${SUPER_ADMIN_USER_ID}/hasRoom`] = true;
  updates[`users/${SUPER_ADMIN_USER_ID}/myRoomId`] = roomId;

  await update(ref(db), updates);

  return roomId;
}

// =====================================================
// DELETE ROOM
// =====================================================

export async function deleteRoom(
  roomId: string
): Promise<void> {
  if (!roomId) {
    throw new Error("Room ID is required");
  }

  const roomSnap = await get(
    ref(db, `rooms/${roomId}`)
  );

  if (!roomSnap.exists()) {
    throw new Error("Room not found");
  }

  const room = roomSnap.val();

  const updates: Record<string, null> = {
    [`rooms/${roomId}`]: null,
    [`roomMessages/${roomId}`]: null,
    [`appConfig/officialRooms/${roomId}`]: null,
  };

  if (room.hostId) {
    const userSnap = await get(
      ref(db, `users/${room.hostId}`)
    );

    if (
      userSnap.exists() &&
      userSnap.val()?.myRoomId === roomId
    ) {
      updates[`users/${room.hostId}/hasRoom`] = null;
      updates[`users/${room.hostId}/myRoomId`] = null;
    }
  }

  await update(ref(db), updates);
}

// =====================================================
// WIPE EMPTY ROOMS
// Official rooms are protected.
// =====================================================

export async function wipeDummyRooms(): Promise<number> {
  const snap = await get(ref(db, "rooms"));

  if (!snap.exists()) return 0;

  const val = snap.val();

  let count = 0;

  const batch: Record<string, null> = {};

  for (const id of Object.keys(val)) {
    const room = val[id];

    const listeners = room.listeners || 0;

    if (listeners === 0 && !room.isOfficial) {
      batch[`rooms/${id}`] = null;
      batch[`roomMessages/${id}`] = null;
      count++;
    }
  }

  if (Object.keys(batch).length > 0) {
    await update(ref(db), batch);
  }

  return count;
}

// =====================================================
// OFFICIAL ROOM ON / OFF
// =====================================================

export async function setOfficialRoom(
  roomId: string,
  isOfficial: boolean
): Promise<void> {
  if (!roomId) {
    throw new Error("Room ID is required");
  }

  await update(ref(db, `rooms/${roomId}`), {
    isOfficial,
  });

  if (isOfficial) {
    await set(
      ref(db, `appConfig/officialRooms/${roomId}`),
      {
        roomId,
        addedAt: Date.now(),
      }
    );
  } else {
    await remove(
      ref(db, `appConfig/officialRooms/${roomId}`)
    );
  }
}

// =====================================================
// MAINTENANCE MODE
// =====================================================

export async function setMaintenanceMode(
  enabled: boolean,
  message?: string
): Promise<void> {
  await set(ref(db, "appConfig/maintenance"), {
    enabled,
    message:
      message ||
      "App is under maintenance. Please try again later.",
    updatedAt: Date.now(),
  });
}

export function subscribeMaintenanceMode(
  cb: (
    data: {
      enabled: boolean;
      message: string;
    } | null
  ) => void
): () => void {
  const r = ref(db, "appConfig/maintenance");

  const listener = onValue(r, (snap) => {
    if (!snap.exists()) {
      cb(null);
      return;
    }

    cb(snap.val());
  });

  return () => off(r, "value", listener);
}

// =====================================================
// AUTO ENTRY ROOM
// =====================================================

export async function setAutoEntryRoom(
  roomId: string | null
): Promise<void> {
  await set(ref(db, "appConfig/autoEntryRoom"), roomId);
}

export async function getAutoEntryRoom(): Promise<string | null> {
  const snap = await get(ref(db, "appConfig/autoEntryRoom"));

  return snap.exists() ? snap.val() : null;
}

// =====================================================
// GLOBAL ALERTS
// =====================================================

export async function sendGlobalAlert(
  message: string,
  type: GlobalAlert["type"]
): Promise<void> {
  const id = `alert_${Date.now()}`;

  await set(
    ref(db, `appConfig/globalAlerts/${id}`),
    {
      id,
      message,
      type,
      createdAt: Date.now(),
      active: true,
    }
  );
}

export function subscribeGlobalAlerts(
  cb: (alerts: GlobalAlert[]) => void
): () => void {
  const r = ref(db, "appConfig/globalAlerts");

  const listener = onValue(r, (snap) => {
    if (!snap.exists()) {
      cb([]);
      return;
    }

    const val = snap.val() as Record<string, GlobalAlert>;

    const list = Object.values(val).sort(
      (a, b) => b.createdAt - a.createdAt
    );

    cb(list);
  });

  return () => off(r, "value", listener);
}

export async function deleteGlobalAlert(
  alertId: string
): Promise<void> {
  await remove(
    ref(db, `appConfig/globalAlerts/${alertId}`)
  );
}

export async function toggleGlobalAlert(
  alertId: string,
  active: boolean
): Promise<void> {
  await update(
    ref(db, `appConfig/globalAlerts/${alertId}`),
    { active }
  );
}

// =====================================================
// ADMIN STATS
// =====================================================

export async function getAdminStats(): Promise<{
  totalUsers: number;
  onlineUsers: number;
  totalRooms: number;
  liveRooms: number;
  pendingRecharges: number;
  totalRecharges: number;
}> {
  const [
    usersSnap,
    roomsSnap,
    rechargesSnap,
  ] = await Promise.all([
    get(ref(db, "users")),
    get(ref(db, "rooms")),
    get(ref(db, "rechargeRequests")),
  ]);

  let totalUsers = 0;
  let onlineUsers = 0;

  if (usersSnap.exists()) {
    const users = Object.values(
      usersSnap.val() as Record<string, UserProfile>
    );

    totalUsers = users.length;

    onlineUsers = users.filter(
      (u) => u.online
    ).length;
  }

  let totalRooms = 0;
  let liveRooms = 0;

  if (roomsSnap.exists()) {
    const rooms = Object.values(
      roomsSnap.val() as Record<string, Room>
    );

    totalRooms = rooms.length;

    liveRooms = rooms.filter(
      (r) => r.isLive
    ).length;
  }

  let pendingRecharges = 0;
  let totalRecharges = 0;

  if (rechargesSnap.exists()) {
    const recharges = Object.values(
      rechargesSnap.val() as Record<string, RechargeRequest>
    );

    totalRecharges = recharges.length;

    pendingRecharges = recharges.filter(
      (r) => r.status === "pending"
    ).length;
  }

  return {
    totalUsers,
    onlineUsers,
    totalRooms,
    liveRooms,
    pendingRecharges,
    totalRecharges,
  };
}
