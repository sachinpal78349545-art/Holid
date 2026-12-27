import { ref, set, get, update, push, onValue, off, remove } from "firebase/database";
import { db, uploadWithAppCheck } from "./firebase";

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName?: string;
  senderDP?: string;
  text: string;
  timestamp: number;
  type?: "text" | "image" | "emoji" | "voice" | "system" | "reward";
  imageUrl?: string;
  voiceUrl?: string;
  voiceDuration?: number;
  status?: "sent" | "delivered" | "seen";
  reactions?: Record<string, string>;
  replyTo?: { id: string; text: string; senderName: string };
  reward?: {
    rewardId: string;
    rewardType: "diamonds" | "gift" | "store_item" | "image";
    title: string;
    description?: string;
    amount?: number;
    emoji?: string;
    imageUrl?: string;
    itemId?: string;
    itemCategory?: string;
    rarity?: string;
  };
}

export interface Conversation {
  id: string;
  participants: string[];
  participantNames: string[];
  participantAvatars: string[];
  participantIsSystem?: Record<number, boolean>;
  lastMessage: string;
  lastMessageType?: ChatMessage["type"];
  lastTime: number;
  unread: Record<string, number>;
  typing?: Record<string, boolean>;
  lastSeen?: Record<string, number>;
}

const SYSTEM_BOT_UIDS = ["galaxy_official_system", "GALAXY_OFFICIAL"];

export function subscribeConversations(
  userId: string,
  cb: (convs: Conversation[]) => void,
  onError?: (error: Error) => void,
): () => void {
  if (!userId) {
    cb([]);
    return () => {};
  }

  const r = ref(db, `userConvs/${userId}`);
  let convUnsubs: (() => void)[] = [];
  let currentConvs: Conversation[] = [];
  const reportError = (error: unknown) => {
    onError?.(error instanceof Error ? error : new Error("Unable to load conversations"));
  };

  onValue(r, async snap => {
    try {
      convUnsubs.forEach(u => u());
      convUnsubs = [];

      if (!snap.exists()) { currentConvs = []; cb([]); return; }
      const convIds = Object.keys(snap.val());
      const convs: Conversation[] = [];

      for (const cid of convIds) {
        const cSnap = await get(ref(db, `conversations/${cid}`));
        if (cSnap.exists()) {
          convs.push({ ...cSnap.val(), id: cid });
        }
      }
      convs.sort((a, b) => (b.lastTime || 0) - (a.lastTime || 0));
      currentConvs = convs;
      cb(convs);

      for (const cid of convIds) {
        const cRef = ref(db, `conversations/${cid}`);
        onValue(cRef, cSnap => {
          if (!cSnap.exists()) return;
          const updated = { ...cSnap.val(), id: cid };
          const idx = currentConvs.findIndex(c => c.id === cid);
          if (idx >= 0) {
            const n = [...currentConvs];
            n[idx] = updated;
            n.sort((a, b) => (b.lastTime || 0) - (a.lastTime || 0));
            currentConvs = n;
          } else {
            currentConvs = [...currentConvs, updated].sort((a, b) => (b.lastTime || 0) - (a.lastTime || 0));
          }
          cb(currentConvs);
        }, reportError);
        convUnsubs.push(() => off(cRef));
      }
    } catch (error) {
      reportError(error);
    }
  }, reportError);

  return () => {
    off(r);
    convUnsubs.forEach(u => u());
  };
}

export function subscribeMessages(convId: string, cb: (msgs: ChatMessage[]) => void): () => void {
  if (!convId) { cb([]); return () => {}; }
  const r = ref(db, `messages/${convId}`);
  onValue(r, snap => {
    if (!snap.exists()) { cb([]); return; }
    const val = snap.val();
    const msgs: ChatMessage[] = Object.keys(val).map(k => ({ ...val[k], id: k }));
    msgs.sort((a, b) => a.timestamp - b.timestamp);
    cb(msgs);
  });
  return () => off(r);
}

// ─── NEW: ensure conversation exists (supports synthetic "uidA_uidB" id) ───
async function ensureConversationExists(convId: string, senderId: string): Promise<boolean> {
  if (!convId) return false;

  const convRef = ref(db, `conversations/${convId}`);
  const snap = await get(convRef);
  const val = snap.exists() ? snap.val() : null;

  if (val && Array.isArray(val.participants) && val.participants.length > 1) {
    return true;
  }

  // Synthetic ID support: "uidA_uidB"
  const parts = convId.split("_");
  if (parts.length !== 2 || !parts.includes(senderId)) return false;

  const otherUid = parts[0] === senderId ? parts[1] : parts[0];
  if (!otherUid || otherUid === senderId) return false;

  const [sSnap, oSnap] = await Promise.all([
    get(ref(db, `users/${senderId}`)),
    get(ref(db, `users/${otherUid}`)),
  ]);
  const s = sSnap.exists() ? sSnap.val() : {};
  const o = oSnap.exists() ? oSnap.val() : {};

  await update(convRef, {
    participants: [senderId, otherUid],
    participantNames: [s.name || "User", o.name || "User"],
    participantAvatars: [s.avatar || "", o.avatar || ""],
    lastMessage: val?.lastMessage || "",
    lastTime: val?.lastTime || Date.now(),
    unread: val?.unread || { [senderId]: 0, [otherUid]: 0 },
  });

  await Promise.all([
    set(ref(db, `userConvs/${senderId}/${convId}`), true),
    set(ref(db, `userConvs/${otherUid}/${convId}`), true),
  ]);

  return true;
}

function isSystemConversation(conv: any, senderId: string): boolean {
  if (!conv) return false;

  if (conv.participantIsSystem && Object.values(conv.participantIsSystem).some(Boolean)) {
    return true;
  }

  const participants: string[] = conv.participants || [];
  const otherUid = participants.find((p: string) => p !== senderId);
  if (otherUid && SYSTEM_BOT_UIDS.includes(otherUid)) return true;

  return false;
}

async function checkMutualFollow(senderUid: string, convId: string): Promise<boolean> {
  const convSnap = await get(ref(db, `conversations/${convId}`));
  if (!convSnap.exists()) return false;
  const conv = convSnap.val();
  const participants: string[] = conv.participants || [];
  const otherUid = participants.find((p: string) => p !== senderUid);
  if (!otherUid) return false;

  const [senderSnap, otherSnap] = await Promise.all([
    get(ref(db, `users/${senderUid}/followingList`)),
    get(ref(db, `users/${otherUid}/followingList`)),
  ]);
  const senderFollowing: string[] = senderSnap.val() || [];
  const otherFollowing: string[] = otherSnap.val() || [];
  return senderFollowing.includes(otherUid) && otherFollowing.includes(senderUid);
}

async function canSendToConversation(senderId: string, convId: string): Promise<void> {
  const ok = await ensureConversationExists(convId, senderId);
  if (!ok) throw new Error("Conversation not found");

  const convSnap = await get(ref(db, `conversations/${convId}`));
  const conv = convSnap.exists() ? convSnap.val() : null;

  if (isSystemConversation(conv, senderId)) return; // system/bot conv → allowed

  const allowed = await checkMutualFollow(senderId, convId);
  if (!allowed) throw new Error("Chat locked: mutual follow required");
}

export async function sendMessage(convId: string, senderId: string, text: string, type: "text" | "emoji" | "system" = "text", replyTo?: { id: string; text: string; senderName: string }): Promise<void> {
  if (type === "system") {
    const senderSnap = await get(ref(db, `users/${senderId}`));
    const sData = senderSnap.exists() ? senderSnap.val() : {};
    const isSA = String(sData.userId) === "306623582" || String(senderId) === "306623582";
    const hasGiftContext = text.startsWith("sent ");
    if (!isSA && !hasGiftContext) throw new Error("Unauthorized system message");
  } else {
    await canSendToConversation(senderId, convId);
  }

  const senderSnap = await get(ref(db, `users/${senderId}`));
  const senderData = senderSnap.exists() ? senderSnap.val() : {};

  const msgRef = push(ref(db, `messages/${convId}`));
  const msgData: Record<string, unknown> = {
    senderId,
    senderName: senderData.name || "User",
    senderDP: senderData.avatar || "",
    text,
    timestamp: Date.now(),
    type,
    status: "sent",
  };
  if (replyTo) msgData.replyTo = replyTo;
  await set(msgRef, msgData);

  setTimeout(async () => {
    try {
      await update(ref(db, `messages/${convId}/${msgRef.key}`), { status: "delivered" });
    } catch (e) { console.warn("Status update error:", e); }
  }, 800);

  const convSnap = await get(ref(db, `conversations/${convId}`));
  if (convSnap.exists()) {
    const conv = convSnap.val();
    const otherId = (conv.participants || []).find((p: string) => p !== senderId);
    const unread = { ...(conv.unread || {}) };
    if (otherId) unread[otherId] = (unread[otherId] || 0) + 1;

    await update(ref(db, `conversations/${convId}`), {
      lastMessage: type === "emoji" ? text : text.slice(0, 60),
      lastMessageType: type,
      lastTime: Date.now(),
      unread,
    });
  }
}

export async function sendImageMessage(convId: string, senderId: string, file: File): Promise<void> {
  await canSendToConversation(senderId, convId);

  const senderSnap = await get(ref(db, `users/${senderId}`));
  const senderData = senderSnap.exists() ? senderSnap.val() : {};

  const path = `chatImages/${convId}/${Date.now()}_${file.name}`;
  const { url } = await uploadWithAppCheck(file, path);

  const msgRef = push(ref(db, `messages/${convId}`));
  await set(msgRef, {
    senderId,
    senderName: senderData.name || "User",
    senderDP: senderData.avatar || "",
    text: "📷 Image",
    imageUrl: url,
    timestamp: Date.now(),
    type: "image",
    status: "sent",
  });

  const convSnap = await get(ref(db, `conversations/${convId}`));
  if (convSnap.exists()) {
    const conv = convSnap.val();
    const otherId = (conv.participants || []).find((p: string) => p !== senderId);
    const unread = { ...(conv.unread || {}) };
    if (otherId) unread[otherId] = (unread[otherId] || 0) + 1;

    await update(ref(db, `conversations/${convId}`), {
      lastMessage: "📷 Image",
      lastMessageType: "image",
      lastTime: Date.now(),
      unread,
    });
  }
}

export async function getOrCreateConversation(uid1: string, uid2: string): Promise<string> {
  const existing = await get(ref(db, `userConvs/${uid1}`));
  if (existing.exists()) {
    const convIds = Object.keys(existing.val());
    for (const cid of convIds) {
      const cSnap = await get(ref(db, `conversations/${cid}`));
      if (cSnap.exists()) {
        const c = cSnap.val();
        if (c.participants?.includes(uid2)) return cid;
      }
    }
  }

  const [u1Snap, u2Snap] = await Promise.all([
    get(ref(db, `users/${uid1}`)),
    get(ref(db, `users/${uid2}`)),
  ]);
  const u1 = u1Snap.exists() ? u1Snap.val() : {};
  const u2 = u2Snap.exists() ? u2Snap.val() : {};

  const newConvRef = push(ref(db, "conversations"));
  const convId = newConvRef.key!;
  await set(newConvRef, {
    participants: [uid1, uid2],
    participantNames: [u1.name || "User", u2.name || "User"],
    participantAvatars: [u1.avatar || "", u2.avatar || ""],
    lastMessage: "",
    lastTime: Date.now(),
    unread: { [uid1]: 0, [uid2]: 0 },
  });
  await Promise.all([
    set(ref(db, `userConvs/${uid1}/${convId}`), true),
    set(ref(db, `userConvs/${uid2}/${convId}`), true),
  ]);
  return convId;
}

/**
 * Send a message from "Galaxy Official" system bot to a user's chat.
 */
const GALAXY_BOT_UID  = "galaxy_official_system";
const GALAXY_BOT_NAME = "Galaxy Official";
const GALAXY_BOT_AVATAR = "https://i.imgur.com/7FMSHuH.png";

export async function sendGalaxyOfficialDM(toUid: string, message: string): Promise<void> {
  try {
    const convId = `galaxy_official_${toUid}`;
    const convRef = ref(db, `conversations/${convId}`);
    const convSnap = await get(convRef);

    if (!convSnap.exists()) {
      const userSnap = await get(ref(db, `users/${toUid}`));
      const userData = userSnap.exists() ? userSnap.val() : {};
      await set(convRef, {
        participants: [GALAXY_BOT_UID, toUid],
        participantNames: [GALAXY_BOT_NAME, userData.name || "User"],
        participantAvatars: [GALAXY_BOT_AVATAR, userData.avatar || ""],
        participantIsSystem: { "0": true },
        lastMessage: "",
        lastTime: Date.now(),
        unread: { [toUid]: 0 },
      });
      await set(ref(db, `userConvs/${toUid}/${convId}`), true);
    }

    const msgRef = push(ref(db, `messages/${convId}`));
    await set(msgRef, {
      senderId: GALAXY_BOT_UID,
      senderName: GALAXY_BOT_NAME,
      senderDP: GALAXY_BOT_AVATAR,
      text: message,
      timestamp: Date.now(),
      type: "system",
      status: "delivered",
    });

    const conv = convSnap.exists() ? convSnap.val() : {};
    const unread = { ...(conv.unread || {}) };
    unread[toUid] = (unread[toUid] || 0) + 1;
    await update(convRef, {
      lastMessage: message.slice(0, 80),
      lastTime: Date.now(),
      unread,
    });
  } catch (e) {
    console.warn("[GalaxyBot] DM send failed:", e);
  }
}

export async function markConversationRead(convId: string, userId: string): Promise<void> {
  if (!convId) return;
  const snap = await get(ref(db, `conversations/${convId}`));
  if (!snap.exists()) return;
  await update(ref(db, `conversations/${convId}`), {
    [`unread/${userId}`]: 0,
  });
}

export async function markRead(convId: string, userId: string): Promise<void> {
  return markConversationRead(convId, userId);
}

export async function updateLastSeen(convId: string, userId: string): Promise<void> {
  if (!convId) return;
  const snap = await get(ref(db, `conversations/${convId}`));
  if (!snap.exists()) return;
  await update(ref(db, `conversations/${convId}/lastSeen`), { [userId]: Date.now() });
}

export async function deleteConversation(convId: string, userId: string): Promise<void> {
  await remove(ref(db, `userConvs/${userId}/${convId}`));
}

export async function setTyping(convId: string, userId: string, isTyping: boolean): Promise<void> {
  if (!convId) return;
  const snap = await get(ref(db, `conversations/${convId}`));
  if (!snap.exists()) return;
  await update(ref(db, `conversations/${convId}/typing`), { [userId]: isTyping });
}

export function subscribeTyping(convId: string, cb: (typing: Record<string, boolean>) => void): () => void {
  if (!convId) { cb({}); return () => {}; }
  const r = ref(db, `conversations/${convId}/typing`);
  onValue(r, snap => { cb(snap.exists() ? snap.val() : {}); });
  return () => off(r);
}

export async function sendVoiceMessage(convId: string, senderId: string, file: Blob, duration: number): Promise<void> {
  await canSendToConversation(senderId, convId);

  const senderSnap = await get(ref(db, `users/${senderId}`));
  const senderData = senderSnap.exists() ? senderSnap.val() : {};

  const path = `voiceMessages/${convId}/${Date.now()}.webm`;
  const { url } = await uploadWithAppCheck(file, path);

  const msgRef = push(ref(db, `messages/${convId}`));
  await set(msgRef, {
    senderId,
    senderName: senderData.name || "User",
    senderDP: senderData.avatar || "",
    text: "🎤 Voice message",
    voiceUrl: url,
    voiceDuration: duration,
    timestamp: Date.now(),
    type: "voice",
    status: "sent",
  });

  const convSnap = await get(ref(db, `conversations/${convId}`));
  if (convSnap.exists()) {
    const conv = convSnap.val();
    const otherId = (conv.participants || []).find((p: string) => p !== senderId);
    const unread = { ...(conv.unread || {}) };
    if (otherId) unread[otherId] = (unread[otherId] || 0) + 1;

    await update(ref(db, `conversations/${convId}`), {
      lastMessage: "🎤 Voice message",
      lastMessageType: "voice",
      lastTime: Date.now(),
      unread,
    });
  }
}

export async function addReaction(convId: string, msgId: string, userId: string, emoji: string): Promise<void> {
  await update(ref(db, `messages/${convId}/${msgId}/reactions`), { [userId]: emoji });
}

export async function getUserConversationCount(userId: string): Promise<number> {
  const snap = await get(ref(db, `userConvs/${userId}`));
  return snap.exists() ? Object.keys(snap.val()).length : 0;
}

// Fixed: clear both DM messages and room messages
export async function clearChat(convOrRoomId: string): Promise<void> {
  await remove(ref(db, `messages/${convOrRoomId}`));
  await remove(ref(db, `roomMessages/${convOrRoomId}`));

  const convRef = ref(db, `conversations/${convOrRoomId}`);
  const snap = await get(convRef);
  if (snap.exists()) {
    await update(convRef, {
      lastMessage: "Chat cleared",
      lastMessageType: "system",
      lastTime: Date.now(),
    });
  }
}
