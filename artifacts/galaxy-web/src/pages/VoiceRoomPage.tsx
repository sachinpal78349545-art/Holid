// VoiceRoomPage.tsx – SINGLE FILE (All Room UI merged + New Gift Animation)
import React, { useState, useEffect, useRef } from "react";
import { uploadWithAppCheck, db } from "../lib/firebase";
import { getStoreItem, STORE_ITEMS } from "../lib/storeService";
import {
  Room, RoomSeat, RoomMessage, ROOM_THEMES, ROOM_AVATARS,
  subscribeRoom, subscribeRoomMessages, sendRoomMessage,
  raiseHand, kickFromSeat, muteUserSeat, toggleLockSeat, toggleMuteSeat,
  leaveSeat, joinSeat, setCoHost, isOwnerOrAdmin, getUserRole,
  joinRoom, leaveRoom, setAdmin, removeAdmin, banUser, unbanUser,
  kickUserFromRoom, updateRoomSettings, endRoom,
  followRoom, unfollowRoom, setupPresence,
  subscribeWaitlist, joinWaitlist, leaveWaitlist, admitFromWaitlist,
} from "../lib/roomService";
import {
  UserProfile, gainXP, sendGift, incrementStat, followUser, unfollowUser,
  reportUser, isOfficialOrAdmin, ensureSuperAdmin, isSuperAdmin, getUser,
} from "../lib/userService";
import { recordGift, getGiftLeaderboard, LeaderboardEntry, LeaderboardPeriod } from "../lib/giftService";
import { sendNotification, subscribeNotifications, Notification } from "../lib/notificationService";
import { voiceService } from "../lib/voiceService";
import { useToast } from "../lib/toastContext";
import {
  PKBattle, PKInvite, subscribePKBattle, subscribePKInvites,
  sendPKInvite, respondPKInvite, endPKBattle, getPKDurations,
} from "../lib/pkBattleService";
import { DiceGame, GameHub, ClassicLudo, CarromGame, TruthDareWheel } from "../components/room";
import SnakeLadders from "../components/room/SnakeLadders";
import { ref as dbRef, get } from "firebase/database";
import {
  Wallet, Share2, Power, Trophy, Users, Mic, MicOff, Gift, Grip,
  Send, Smile, MessageCircle, Volume2, VolumeX, X,
} from "lucide-react";

// ─── Inline helpers from types.ts ───
export function cleanName(name: string | undefined): string {
  if (!name) return "User";
  if (name.length > 20 && /^[a-zA-Z0-9]{15,}$/.test(name)) return name.slice(0, 6) + "..";
  return name.length > 14 ? name.slice(0, 12) + ".." : name;
}

export function hashCode(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    const char = s.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return hash;
}

interface Props {
  roomId: string;
  user: UserProfile;
  onLeave: () => void;
  onMinimize?: () => void;
  enteredPassword?: string;
  onMessage?: (uid: string) => void;
}

export default function VoiceRoomPage({
  roomId, user, onLeave, onMinimize, enteredPassword, onMessage,
}: Props) {
  const [room, setRoom] = useState<Room | null>(null);
  const [messages, setMessages] = useState<RoomMessage[]>([]);
  const [isMuted, setIsMuted] = useState(true);
  const [inputText, setInputText] = useState("");
  const [floats, setFloats] = useState<{ id: number; item: string; x: number; big?: boolean }[]>([]);
  const [elapsed, setElapsed] = useState("0:00");
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [lbPeriod, setLbPeriod] = useState<LeaderboardPeriod>("daily");
  const [lbEntries, setLbEntries] = useState<LeaderboardEntry[]>([]);
  const [speakingUids, setSpeakingUids] = useState<Set<number>>(new Set());
  const [showCloseMenu, setShowCloseMenu] = useState(false);
  const [showUsersPanel, setShowUsersPanel] = useState(false);
  const [selectedUserUid, setSelectedUserUid] = useState<string | null>(null);
  const [welcomeAnim, setWelcomeAnim] = useState<string | null>(null);
  const [profileSheetSeat, setProfileSheetSeat] = useState<number | null>(null);
  const [controlPanel, setControlPanel] = useState(false);
  const [cpTab, setCpTab] = useState<"profile" | "follower" | "events">("profile");
  const [cpSubView, setCpSubView] = useState<null | "blocked" | "advanced" | "country">(null);
  const [cpEditName, setCpEditName] = useState("");
  const [cpAnnouncement, setCpAnnouncement] = useState("");
  const [memberSearch, setMemberSearch] = useState("");
  const [showReportModal, setShowReportModal] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("");
  const [showGameHub, setShowGameHub] = useState(false);
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const [isSpeakerOff, setIsSpeakerOff] = useState(false);
  const [equippedFrames, setEquippedFrames] = useState<Record<string, string>>({});
  const [cpDpUploading, setCpDpUploading] = useState(false);
  const cpDpRef = useRef<HTMLInputElement>(null);
  const [waitlist, setWaitlist] = useState<Array<{ uid: string; name: string; avatar: string; joinedAt: number }>>([]);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const [pkBattle, setPkBattle] = useState<PKBattle | null>(null);
  const [pkInvites, setPkInvites] = useState<PKInvite[]>([]);
  const [showPKPanel, setShowPKPanel] = useState(false);
  const [pkTimer, setPkTimer] = useState("");
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showRoomMode, setShowRoomMode] = useState(false);
  const [showInbox, setShowInbox] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [roomThemes, setRoomThemes] = useState<any[]>([]);
  const [backgroundValue, setBackgroundValue] = useState<string | null>(null);
  const [backgroundReady, setBackgroundReady] = useState(false);
  const [seatFloats, setSeatFloats] = useState<{ id: number; emoji: string; left: number; top: number }[]>([]);
  const [inboxNotifs, setInboxNotifs] = useState<Notification[]>([]);

  // 🆕 New UI states
  const [seatActionIdx, setSeatActionIdx] = useState<number | null>(null);
  const [roomToolsOpen, setRoomToolsOpen] = useState(false);
  const [seatMicDisabled, setSeatMicDisabled] = useState<Record<number, boolean>>({});
  const [giftFly, setGiftFly] = useState<{ emoji: string; label: string } | null>(null);
  const [giftMarquee, setGiftMarquee] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [toastTimerId, setToastTimerId] = useState<any>(null);

  const floatId = useRef(0);
  const msgEnd = useRef<HTMLDivElement>(null);
  const roomContainerRef = useRef<HTMLDivElement>(null);
  const { showToast: ctxToast } = useToast();
  const joinedRef = useRef(false);
  const voiceInitRef = useRef(false);
  const presenceCleanupRef = useRef<(() => void) | null>(null);
  const joinTimestampRef = useRef(Date.now());
  const chatClearedAtRef = useRef(0);

  const showToast = (msg: string, _type?: string, _icon?: string) => {
    setToast(msg);
    if (toastTimerId) clearTimeout(toastTimerId);
    const id = setTimeout(() => setToast(null), 2200);
    setToastTimerId(id);
  };

  // ─── Optimize Cloudinary ───
  const optimizeImageUrl = (url: string): string => {
    if (!url || !url.includes("cloudinary.com")) return url;
    return url.replace("/upload/", "/upload/w_400,q_auto,f_auto/");
  };

  const fetchRoomThemes = async () => {
    try {
      const snap = await get(dbRef(db, "appConfig/themes"));
      if (snap.exists()) {
        const data = snap.val();
        const themes = Object.values(data).filter((t: any) => t.enabled !== false);
        setRoomThemes(themes);
        return themes;
      }
      const fallback = STORE_ITEMS.filter(i => i.category === "theme");
      setRoomThemes(fallback);
      return fallback;
    } catch {
      const fallback = STORE_ITEMS.filter(i => i.category === "theme");
      setRoomThemes(fallback);
      return fallback;
    }
  };

  useEffect(() => {
    if (showThemePicker) fetchRoomThemes();
  }, [showThemePicker]);

  const preloadImage = (src: string) => new Promise<void>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve();
    image.onerror = () => reject(new Error(`Failed to load: ${src}`));
    image.src = src;
  });

  const prepareRoomBackground = async (roomValue: Room, themes: any[]) => {
    const themeId = roomValue.theme || "galaxy";
    let theme = themes.find(t => t.id === themeId) || ROOM_THEMES.find(t => t.id === themeId);
    const imageUrl = themeId !== "galaxy" && theme?.imageUrl
      ? optimizeImageUrl(theme.imageUrl)
      : `${import.meta.env.BASE_URL}bg-mystical.png`;
    const cssFallback = themeId !== "galaxy" && theme?.preview
      ? theme.preview
      : "radial-gradient(circle at 30% 20%, #25104e, #0a0614 65%)";

    setBackgroundReady(false);
    setBackgroundValue(`url("${imageUrl}")`);
    try { await preloadImage(imageUrl); }
    catch { setBackgroundValue(cssFallback); }
    finally { setBackgroundReady(true); }
  };

  useEffect(() => {
    const container = roomContainerRef.current;
    if (!container || !backgroundValue) return;
    container.style.backgroundImage = backgroundValue;
    container.style.backgroundSize = "cover";
    container.style.backgroundPosition = "center";
    container.style.backgroundRepeat = "no-repeat";
    container.style.backgroundColor = "#0a0614";
  }, [backgroundValue]);

  useEffect(() => {
    const unsub1 = subscribeRoom(roomId, r => {
      if (!r && joinedRef.current) {
        showToast("Room has ended");
        onLeave();
        return;
      }
      setRoom(r);
      if (r && !joinedRef.current) {
        joinedRef.current = true;
        const officialFlag = isOfficialOrAdmin(user);
        const superAdminFlag = isSuperAdmin(user);
        if (superAdminFlag) ensureSuperAdmin(user.uid).catch(console.error);
        fetchRoomThemes()
          .then(themes => prepareRoomBackground(r, themes))
          .then(() => joinRoom(roomId, user.uid, user.name, user.avatar, enteredPassword, officialFlag, superAdminFlag, user.ghostMode || false))
          .then(res => {
            if (!res.joined) {
              showToast(res.reason || "Cannot join room");
              onLeave();
              return;
            }
            presenceCleanupRef.current = setupPresence(roomId, user.uid);
            incrementStat(user.uid, "roomsJoined").catch(console.error);
            if (officialFlag) {
              sendRoomMessage(roomId, {
                userId: "system", username: "System", avatar: "\u{1F6E1}\uFE0F",
                text: `Official Support ${cleanName(user.name)} has entered the room`, type: "system",
              }).catch(console.error);
            } else {
              const entryItem = user.equippedEntry ? getStoreItem(user.equippedEntry) : null;
              const entryIcon = entryItem ? entryItem.icon : "\u{1F389}";
              const entryText = entryItem
                ? `${entryIcon} ${cleanName(user.name)} arrived with ${entryItem.name}! ${entryIcon}`
                : `Welcome ${cleanName(user.name)} to the room \u{1F389}`;
              sendRoomMessage(roomId, {
                userId: "system", username: "System", avatar: entryIcon, text: entryText, type: "welcome",
              }).catch(console.error);
            }
            setWelcomeAnim(cleanName(user.name));
            setTimeout(() => setWelcomeAnim(null), 3500);
          })
          .catch(() => {
            showToast("Failed to join room");
            onLeave();
          });
      }
    });
    const since = joinTimestampRef.current;
    const unsub2 = subscribeRoomMessages(roomId, (msgs) => {
      const cutoff = Math.max(since, chatClearedAtRef.current);
      setMessages(cutoff > 0 ? msgs.filter(m => m.timestamp >= cutoff) : msgs);
    }, since);
    return () => {
      unsub1(); unsub2(); presenceCleanupRef.current?.();
    };
  }, [roomId]);

  useEffect(() => {
    if (!room?.chatClearedAt) return;
    const clearedAt = room.chatClearedAt as number;
    if (clearedAt > chatClearedAtRef.current) {
      chatClearedAtRef.current = clearedAt;
      setMessages(prev => prev.filter(m => m.timestamp >= clearedAt));
    }
  }, [room?.chatClearedAt]);

  useEffect(() => {
    if (!room) return;
    const seatUids = (room.seats || []).filter(s => s.userId).map(s => s.userId!);
    if (seatUids.length === 0) { setEquippedFrames({}); return; }
    const frames: Record<string, string> = {};
    if (user.equippedFrame) frames[user.uid] = user.equippedFrame;
    Promise.all(
      seatUids.filter(uid => uid !== user.uid).map(uid =>
        getUser(uid).then(u => { if (u?.equippedFrame) frames[uid] = u.equippedFrame; }).catch(() => {})
      )
    ).then(() => setEquippedFrames(frames));
  }, [room?.seats?.map(s => s.userId).join(",")]);

  useEffect(() => {
    if (!room || voiceInitRef.current) return;
    voiceInitRef.current = true;
    (async () => {
      const ok = await voiceService.init();
      if (ok) {
        const numericUid = Math.abs(hashCode(user.uid)) % 1000000;
        await voiceService.join(roomId, numericUid);
        voiceService.onSpeaker((uid, vol) => {
          setSpeakingUids(prev => {
            const next = new Set(prev);
            if (vol > 15) next.add(uid); else next.delete(uid);
            return next;
          });
        });
      }
    })();
    return () => { voiceService.leave(); };
  }, [room?.id]);

  const mySeatIndex = room ? room.seats.findIndex(s => s.userId === user.uid) : -1;
  const isOnSeat = mySeatIndex >= 0;
  const prevOnSeatRef = useRef(false);

  useEffect(() => {
    if (prevOnSeatRef.current && !isOnSeat && voiceService.micEnabled) {
      voiceService.disableMic();
      setIsMuted(true);
      showToast("You left the seat, mic disabled");
    }
    prevOnSeatRef.current = isOnSeat;
  }, [isOnSeat]);

  const enableMicForSeat = async () => {
    const ok = await voiceService.enableMic();
    if (ok) {
      setIsMuted(false);
      if (room && mySeatIndex >= 0) toggleMuteSeat(roomId, mySeatIndex, false).catch(console.error);
      showToast("Mic is ON");
    } else {
      showToast("Microphone permission denied");
    }
  };

  const disableMicForSeat = async () => {
    await voiceService.disableMic();
    setIsMuted(true);
  };

  useEffect(() => {
    if (!room) return;
    const t = setInterval(() => {
      const diff = Date.now() - room.createdAt;
      const mins = Math.floor(diff / 60000);
      const hrs = Math.floor(mins / 60);
      if (hrs > 0) setElapsed(`${hrs}:${String(mins % 60).padStart(2, "0")}:${String(Math.floor((diff / 1000) % 60)).padStart(2, "0")}`);
      else setElapsed(`${mins}:${String(Math.floor((diff / 1000) % 60)).padStart(2, "0")}`);
    }, 1000);
    return () => clearInterval(t);
  }, [room?.createdAt]);

  useEffect(() => {
    if (!room || voiceService.joined) return;
    const t = setInterval(() => {
      setSpeakingUids(prev => {
        const next = new Set<number>();
        room.seats.forEach((s, i) => {
          if (s.userId && !s.isMuted && Math.random() > 0.45) next.add(i);
        });
        if (prev.size === next.size && [...prev].every(v => next.has(v))) return prev;
        return next;
      });
    }, 2000);
    return () => clearInterval(t);
  }, [room?.id]);

  useEffect(() => { msgEnd.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  useEffect(() => subscribeWaitlist(roomId, setWaitlist), [roomId]);

  useEffect(() => {
    if (!room) return undefined;
    const isHost = room.hostId === user.uid || isSuperAdmin(user);
    if (!isHost) return undefined;
    return subscribePKInvites(roomId, room.hostId, setPkInvites);
  }, [roomId, room?.hostId]);

  useEffect(() => {
    if (!(room as any)?.pkBattleId) { setPkBattle(null); return undefined; }
    return subscribePKBattle((room as any).pkBattleId, setPkBattle);
  }, [(room as any)?.pkBattleId]);

  useEffect(() => {
    if (!pkBattle || pkBattle.status !== "active") { setPkTimer(""); return undefined; }
    const t = setInterval(() => {
      const remaining = pkBattle.endsAt - Date.now();
      if (remaining <= 0) {
        setPkTimer("ENDED");
        endPKBattle(pkBattle.id).catch(console.error);
        clearInterval(t);
        return;
      }
      const mins = Math.floor(remaining / 60000);
      const secs = Math.floor((remaining / 1000) % 60);
      setPkTimer(`${mins}:${String(secs).padStart(2, "0")}`);
    }, 1000);
    return () => clearInterval(t);
  }, [pkBattle?.id, pkBattle?.status]);

  const isRealOwner = room?.hostId === user.uid;
  const userIsOfficial = isOfficialOrAdmin(user);
  const userIsSuperAdmin = isSuperAdmin(user);
  const isOwner = isRealOwner || userIsSuperAdmin;
  const hasControl = room ? (isOwnerOrAdmin(room, user.uid) || userIsOfficial || userIsSuperAdmin) : false;
  const myRole = room ? (userIsSuperAdmin ? ("owner" as const) : getUserRole(room, user.uid)) : "user";
  const liveCount = room ? Object.keys(room.roomUsers || {}).length || room.listeners : 0;

  const spawnFloat = (item: string, big = false) => {
    const id = floatId.current++;
    const x = 10 + Math.random() * 60;
    setFloats(prev => [...prev, { id, item, x, big }]);
    setTimeout(() => setFloats(prev => prev.filter(f => f.id !== id)), big ? 3200 : 2800);
  };

  const spawnFloatAtSeat = (emoji: string) => {
    const seatEls = document.querySelectorAll<HTMLElement>("[data-seat-uid]");
    let target: HTMLElement | null = null;
    seatEls.forEach(el => { if (el.dataset.seatUid === user.uid) target = el; });
    let left = window.innerWidth / 2;
    let top = window.innerHeight * 0.35;
    if (target) {
      const r = (target as HTMLElement).getBoundingClientRect();
      left = r.left + r.width / 2;
      top = r.top + r.height / 2;
    }
    const id = floatId.current++;
    setSeatFloats(prev => [...prev, { id, emoji, left, top }]);
    setTimeout(() => setSeatFloats(prev => prev.filter(f => f.id !== id)), 2200);
  };

  useEffect(() => subscribeNotifications(user.uid, setInboxNotifs), [user.uid]);

  const initialGameLaunched = useRef(false);
  useEffect(() => {
    if (!room?.initialGame || initialGameLaunched.current) return;
    if (room.hostId === user.uid) {
      initialGameLaunched.current = true;
      setActiveGame(room.initialGame);
    }
  }, [room?.initialGame, room?.hostId, user.uid]);

  const sendChat = async () => {
    const text = inputText.trim();
    if (!text || !room) return;
    try {
      await sendRoomMessage(roomId, { userId: user.uid, username: user.name, avatar: user.avatar, text, type: "text" });
      setInputText("");
      gainXP(user.uid, 3, user.xp, user.level).catch(console.error);
      incrementStat(user.uid, "messagesSent").catch(console.error);
    } catch {
      showToast("Failed to send message");
    }
  };

  const sendEmojiMsg = async (e: string) => {
    spawnFloat(e);
    await sendRoomMessage(roomId, { userId: user.uid, username: user.name, avatar: user.avatar, text: e, type: "emoji" }).catch(console.error);
  };

  // 🆕 New UI Gift Animation triggered here (keeps Firebase sendGift logic)
  const handleGift = async (gift: { emoji: string; name: string; cost: number; url?: string; animationType?: string; soundUrl?: string }, combo = 1) => {
    if (!room) return;
    const totalCost = gift.cost * combo;
    const hostSeat = room.seats.find(s => s.userId && s.userId !== user.uid);
    const recipientId = hostSeat?.userId || room.hostId;
    const recipientName = hostSeat?.username || room.host;
    const success = await sendGift(user.uid, user, recipientId, gift.emoji, totalCost);
    if (!success) { showToast(`Not enough coins! Need ${totalCost}`); return; }

    // Trigger new UI flying gift + marquee banner
    const comboLabel = combo > 1 ? ` x${combo}` : "";
    setGiftFly({ emoji: gift.emoji, label: `${gift.name}${comboLabel}` });
    setGiftMarquee(`Hi sent ${gift.emoji} ${gift.name}${comboLabel} to ${recipientName}`);
    setTimeout(() => setGiftFly(null), 2400);
    setTimeout(() => setGiftMarquee(null), 3600);

    // Floats
    const floatCount = Math.min(combo * 3, 15);
    for (let i = 0; i < floatCount; i++) setTimeout(() => spawnFloat(gift.emoji, true), i * 200);

    showToast(`Sent ${gift.emoji} ${gift.name}${comboLabel} to ${recipientName}`);
    recordGift({
      senderId: user.uid, senderName: user.name, senderAvatar: user.avatar,
      receiverId: recipientId, receiverName: recipientName,
      receiverAvatar: hostSeat?.avatar || "\u{1F3A4}",
      giftEmoji: gift.emoji, coins: totalCost, timestamp: Date.now(),
    }).catch(console.error);
    sendNotification(recipientId, {
      type: "gift", title: "Gift Received!",
      body: `${user.name} sent you ${gift.emoji} ${gift.name}${comboLabel}!`,
      icon: gift.emoji, fromUid: user.uid, fromName: user.name,
    }).catch(console.error);
    sendRoomMessage(roomId, {
      userId: user.uid, username: user.name, avatar: user.avatar,
      text: `sent ${gift.emoji} ${gift.name}${comboLabel} to ${recipientName}`, type: "gift",
    }).catch(console.error);
  };

  const handleReaction = (emoji: string) => {
    spawnFloat(emoji);
    sendRoomMessage(roomId, { userId: user.uid, username: user.name, avatar: user.avatar, text: emoji, type: "emoji" }).catch(console.error);
  };

  const handleSpeakerToggle = () => {
    const newOff = !isSpeakerOff;
    setIsSpeakerOff(newOff);
    voiceService.setSpeakerOff(newOff);
    showToast(newOff ? "Speaker OFF" : "Speaker ON");
  };

  const handleInviteToSeat = async (uid: string, seatIdx: number) => {
    if (!room) return;
    const ru = room.roomUsers?.[uid];
    const uname = ru?.name || "User";
    try {
      const ok = await joinSeat(roomId, seatIdx, uid, uname, ru?.avatar || "\u{1F464}");
      if (!ok) { showToast("Seat not available"); return; }
      showToast(`${uname} invited to seat ${seatIdx + 1}`);
      sendRoomMessage(roomId, {
        userId: "system", username: "System", avatar: "\u{1F3A4}",
        text: `${cleanName(uname)} was invited to seat ${seatIdx + 1}`, type: "system",
      }).catch(console.error);
    } catch { showToast("Failed to invite"); }
  };

  const handleRaiseHand = async () => {
    if (!room) return;
    const mySeat = room.seats.findIndex(s => s.userId === user.uid);
    if (mySeat >= 0) {
      const raised = !room.seats[mySeat].handRaised;
      await raiseHand(roomId, mySeat, raised);
      showToast(raised ? "Hand raised! \u270B" : "Hand lowered");
    } else {
      if (room.micPermission === "admin_only" && !hasControl) {
        showToast("Only owner/admins can take seats");
        return;
      }
      const maxMics = room.maxMics || 20;
      const emptySeat = room.seats.findIndex((s, i) => i < maxMics && !s.userId && !s.isLocked);
      if (emptySeat >= 0) {
        if (room.micPermission === "request" && !hasControl) {
          showToast("Mic request sent to owner/admin");
          sendRoomMessage(roomId, {
            userId: "system", username: "System", avatar: "\u270B",
            text: `${cleanName(user.name)} is requesting to speak`, type: "system",
          }).catch(console.error);
          return;
        }
        const ok = await joinSeat(roomId, emptySeat, user.uid, user.name, user.avatar);
        if (ok) {
          showToast("Joined seat! Enabling mic...");
          await enableMicForSeat();
        } else showToast("No seats available");
      } else showToast("No seats available");
    }
  };

  const handleSeatAction = async (action: string, seatIdx: number) => {
    if (!room || !hasControl) return;
    try {
      if (action === "kick") {
        const seatUser = room.seats[seatIdx]?.username;
        const seatUserId = room.seats[seatIdx]?.userId;
        if (seatUserId === user.uid) await disableMicForSeat();
        await kickFromSeat(roomId, seatIdx);
        showToast(`${seatUser} removed from seat`);
        sendRoomMessage(roomId, {
          userId: "system", username: "System", avatar: "\u{1F6AB}",
          text: `${seatUser} was removed from seat`, type: "system",
        }).catch(console.error);
      } else if (action === "mute") {
        await muteUserSeat(roomId, seatIdx);
        showToast("User muted");
      } else if (action === "unmute") {
        await toggleMuteSeat(roomId, seatIdx, false);
        showToast("User unmuted");
      } else if (action === "lock") {
        await toggleLockSeat(roomId, seatIdx, !room.seats[seatIdx].isLocked);
        showToast(room.seats[seatIdx].isLocked ? "Seat unlocked" : "Seat locked");
      } else if (action === "cohost") {
        const isCo = room.seats[seatIdx].isCoHost;
        await setCoHost(roomId, seatIdx, !isCo);
        showToast(isCo ? "Co-host removed" : "Co-host assigned!");
      } else if (action === "admin") {
        const uid = room.seats[seatIdx].userId;
        if (uid) {
          const isAdm = (room.adminIds || []).includes(uid);
          if (isAdm) { await removeAdmin(roomId, uid); showToast("Admin removed"); }
          else { await setAdmin(roomId, uid); showToast("Admin assigned!"); }
        }
      }
    } catch { showToast("Action failed"); }
  };

  const handleUserAction = async (action: string, uid: string) => {
    if (!room) return;
    try {
      const ru = room.roomUsers?.[uid];
      const uname = ru?.name || "User";
      if (action === "make_admin") {
        await setAdmin(roomId, uid);
        showToast(`${uname} is now an Admin`);
        sendRoomMessage(roomId, {
          userId: "system", username: "System", avatar: "\u{1F6E1}\uFE0F",
          text: `${cleanName(uname)} was promoted to Admin`, type: "system",
        }).catch(console.error);
      } else if (action === "remove_admin") {
        await removeAdmin(roomId, uid);
        showToast(`${uname} admin removed`);
      } else if (action === "kick") {
        await kickUserFromRoom(roomId, uid);
        showToast(`${uname} kicked from room`);
      } else if (action === "ban") {
        await banUser(roomId, uid);
        showToast(`${uname} banned`);
      } else if (action === "mute") {
        const seatIdx = room.seats.findIndex(s => s.userId === uid);
        if (seatIdx >= 0) { await muteUserSeat(roomId, seatIdx); showToast(`${uname} muted`); }
      }
    } catch { showToast("Action failed"); }
    setSelectedUserUid(null);
  };

  const handleMicToggle = async () => {
    if (!isOnSeat) { showToast("Take a seat first to use the mic"); return; }
    if (!voiceService.micEnabled) { await enableMicForSeat(); return; }
    const newMuted = !isMuted;
    setIsMuted(newMuted);
    await voiceService.setMuted(newMuted);
    if (room && mySeatIndex >= 0) toggleMuteSeat(roomId, mySeatIndex, newMuted).catch(console.error);
    showToast(newMuted ? "Mic muted" : "Mic unmuted");
  };

  const handleLeave = async () => {
    await disableMicForSeat();
    await voiceService.leave();
    if (room) {
      const mySeat = room.seats.findIndex(s => s.userId === user.uid);
      if (mySeat >= 0) await leaveSeat(roomId, mySeat).catch(console.error);
      await leaveRoom(roomId, user.uid).catch(console.error);
      sendRoomMessage(roomId, {
        userId: "system", username: "System", avatar: "\u{1F44B}",
        text: `${cleanName(user.name)} left the room`, type: "leave",
      }).catch(console.error);
    }
    onLeave();
  };

  const loadLeaderboard = async (period: LeaderboardPeriod) => {
    setLbPeriod(period);
    const entries = await getGiftLeaderboard(period, "senders");
    setLbEntries(entries);
  };

  const shareRoom = () => {
    const shareText = `Join ${room?.name} on Galaxy Voice Chat!`;
    if (navigator.share) navigator.share({ title: room?.name, text: shareText }).catch(() => {});
    else {
      navigator.clipboard?.writeText(shareText + ` Room ID: ${room?.id}`);
      showToast("Room link copied!");
    }
  };

  const openControlPanel = () => {
    if (!room) return;
    setControlPanel(true);
    setCpEditName(room.name);
    setCpAnnouncement(room.announcement || "");
    setCpTab("profile");
    setCpSubView(null);
  };

  // 🆕 Clear chat for everyone
  const clearRoomChatAll = async () => {
    const now = Date.now();
    try {
      await updateRoomSettings(roomId, { chatClearedAt: now } as any);
      setMessages([]);
      chatClearedAtRef.current = now;
      showToast("🧹 Chat cleared for everyone");
    } catch {
      setMessages([]);
      showToast("Chat cleared");
    }
    setRoomToolsOpen(false);
  };

  const roomUsers = room?.roomUsers ? Object.values(room.roomUsers) : [];
  roomUsers.sort((a, b) => {
    const ro = { owner: 0, admin: 1, user: 2 };
    return (ro[a.role] || 2) - (ro[b.role] || 2);
  });

  if (!room) {
    return (
      <div className="room-container" style={{ display: "flex", flexDirection: "column", height: "100dvh", alignItems: "center", justifyContent: "center", position: "relative" }}>
        <div className="room-bg" style={{ position: "absolute", inset: 0, backgroundImage: `url(${import.meta.env.BASE_URL}bg-mystical.png)`, backgroundSize: "cover", backgroundPosition: "center" }} />
        <div className="room-bg-overlay" style={{ position: "absolute", inset: 0, background: "rgba(10,6,20,0.65)" }} />
        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div style={{ fontSize: 48, filter: "drop-shadow(0 0 16px rgba(45,212,191,0.6))" }}>{"\u{1F52E}"}</div>
          <div style={{ width: 36, height: 36, borderRadius: 18, border: "3px solid rgba(45,212,191,0.15)", borderTopColor: "#2DD4BF", animation: "spin 0.8s linear infinite" }} />
          <p style={{ fontSize: 13, color: "rgba(255,255,255,0.5)", letterSpacing: 1 }}>Entering the sanctuary...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes popIn { from { opacity:0; transform: scale(.85); } to { opacity:1; transform: scale(1); } }
        @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes flyGift {
          0% { transform: translateY(60px) scale(0.3); opacity: 0; }
          25% { transform: translateY(0px) scale(1.25); opacity: 1; }
          75% { transform: translateY(-10px) scale(1.1); opacity: 1; }
          100% { transform: translateY(-80px) scale(0.7); opacity: 0; }
        }
        @keyframes bannerSlide {
          0% { transform: translateX(-110%); opacity: 0; }
          15% { transform: translateX(0); opacity: 1; }
          85% { transform: translateX(0); opacity: 1; }
          100% { transform: translateX(110%); opacity: 0; }
        }
        @keyframes emojiFloat {
          0% { transform: translateY(0) scale(1); opacity: 1; }
          100% { transform: translateY(-220px) scale(1.4); opacity: 0; }
        }
        @keyframes seatFloatRise {
          0% { transform: translate(-50%, -50%) scale(0.6); opacity: 1; }
          100% { transform: translate(-50%, -180%) scale(1.2); opacity: 0; }
        }
        .room-container {
          display: flex;
          flex-direction: column;
          height: 100dvh;
          overflow: hidden;
          position: relative;
          max-width: 480px;
          margin: 0 auto;
        }
        .white-sheet-item {
          width: 100%;
          padding: 15px 16px;
          text-align: center;
          font-size: 16px;
          color: #4a4a4a;
          font-weight: 500;
          border-bottom: 1px solid #f0f0f0;
          background: #ffffff;
          border-left: none;
          border-right: none;
          border-top: none;
          cursor: pointer;
          font-family: inherit;
        }
        .white-sheet-item:active { background: #f2f2f2; }
        .white-sheet-sep { height: 8px; background: #ececec; width: 100%; }
      `}</style>

      <div className="no-screenshot room-container" ref={roomContainerRef}>
        {!backgroundReady && (
          <div style={{ position: "absolute", inset: 0, zIndex: 20, display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0614" }}>
            <div style={{ textAlign: "center", color: "rgba(255,255,255,0.65)", fontSize: 13 }}>
              <div style={{ width: 34, height: 34, margin: "0 auto 12px", borderRadius: "50%", border: "3px solid rgba(45,212,191,0.18)", borderTopColor: "#2DD4BF", animation: "spin 0.8s linear infinite" }} />
              Loading room background...
            </div>
          </div>
        )}

        {/* FLOATS */}
        {floats.map(f => (
          <div key={f.id} style={{
            position: "fixed", bottom: "42%", right: `${f.x}%`, fontSize: f.big ? 52 : 38, zIndex: 500,
            pointerEvents: "none", animation: "emojiFloat 2.8s ease-out forwards",
          }}>{f.item}</div>
        ))}

        {/* 🆕 NEW UI FLYING GIFT ANIMATION */}
        {giftFly && (
          <div style={{
            position: "fixed", inset: 0, zIndex: 1500,
            display: "flex", alignItems: "center", justifyContent: "center",
            pointerEvents: "none",
          }}>
            <div style={{ animation: "flyGift 2.4s forwards ease-out", display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ fontSize: 78, filter: "drop-shadow(0 0 25px rgba(255,215,0,0.9))" }}>{giftFly.emoji}</span>
              <span style={{ color: "#fcd34d", fontWeight: 900, fontSize: 14, marginTop: 4, textShadow: "0 1px 4px #000" }}>{giftFly.label}</span>
            </div>
          </div>
        )}

        {/* 🆕 GIFT MARQUEE BANNER */}
        {giftMarquee && (
          <div style={{
            position: "fixed", top: 90, left: "50%", transform: "translateX(-50%)",
            zIndex: 1400, width: "calc(100% - 28px)", maxWidth: 440,
            background: "linear-gradient(90deg, rgba(107,33,168,0.95), rgba(162,28,175,0.9), rgba(67,56,202,0.95))",
            border: "1px solid rgba(252,211,77,0.7)", borderRadius: 999,
            padding: "6px 14px", display: "flex", alignItems: "center", justifyContent: "space-between",
            boxShadow: "0 6px 20px rgba(0,0,0,0.5)", animation: "bannerSlide 3.5s forwards ease-in-out",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, overflow: "hidden" }}>
              <span style={{ fontSize: 16 }}>🎁</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {giftMarquee}
              </span>
            </div>
            <span style={{ fontSize: 10, background: "#fbbf24", color: "#000", fontWeight: 900, padding: "2px 6px", borderRadius: 999 }}>LIVE</span>
          </div>
        )}

        {/* WELCOME ENTRY BANNER */}
        {welcomeAnim && (
          <div style={{
            position: "fixed", top: 140, left: "50%", transform: "translateX(-50%)",
            zIndex: 1400, background: "rgba(20,12,40,0.9)", border: "1px solid rgba(167,139,250,0.5)",
            borderRadius: 16, padding: "8px 18px", color: "#fff", fontWeight: 700, fontSize: 13,
            boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
          }}>
            👋 Welcome {welcomeAnim}!
          </div>
        )}

        {/* ═══ TOP: ROOM HEADER (Inline) ═══ */}
        <RoomHeaderInline
          room={room}
          liveCount={liveCount}
          onOpenControlPanel={openControlPanel}
          onShowUsersPanel={() => setShowUsersPanel(true)}
          onShowCloseMenu={() => setShowCloseMenu(true)}
          onShare={shareRoom}
          onWalletClick={() => showToast(`🪙 Coins: ${user.coins?.toLocaleString?.() || 0}`)}
        />

        {/* ═══ SEAT GRID (Inline, fixed below header) ═══ */}
        <SeatGridInline
          room={room}
          userUid={user.uid}
          hasControl={hasControl}
          speakingUids={speakingUids}
          voiceJoined={voiceService.joined}
          hashCode={hashCode}
          equippedFrames={equippedFrames}
          officialUids={new Set(Object.values(room.roomUsers || {}).filter((ru: any) => ru.isOfficial).map((ru: any) => ru.uid))}
          ghostUids={new Set(Object.values(room.roomUsers || {}).filter((ru: any) => ru.ghostMode).map((ru: any) => ru.uid))}
          onSeatTap={async (i, seat) => {
            if (i >= (room.maxMics || 20)) return;

            // Normal User → direct join / leave
            if (!hasControl) {
              if (seat.userId === user.uid) {
                await disableMicForSeat();
                await leaveSeat(roomId, i).catch(console.error);
                showToast("Left seat, mic disabled");
                return;
              }
              if (seat.userId) { showToast("Seat is already occupied"); return; }
              if (seat.isLocked) { showToast("🔒 This seat is locked"); return; }
              if (seatMicDisabled[i]) { showToast("🔇 Mic is disabled on this seat"); return; }

              const wasOnSeat = room.seats.some(s => s.userId === user.uid);
              if (wasOnSeat) await disableMicForSeat();
              const ok = await joinSeat(roomId, i, user.uid, user.name, user.avatar);
              if (ok) {
                showToast(`Joined Seat No.${i + 1}`);
                await enableMicForSeat();
              } else showToast("Seat not available");
              return;
            }

            // Admin / Owner → White Action Sheet
            setSeatActionIdx(i);
          }}
        />

        {/* Waitlist button if all seats occupied & locked */}
        {!isOnSeat && room.seats.every(s => s.userId || s.isLocked) && (
          <div style={{ flexShrink: 0, padding: "4px 16px", display: "flex", alignItems: "center", gap: 8 }}>
            {waitlist.some(w => w.uid === user.uid) ? (
              <button style={{ flex: 1, padding: "8px 0", borderRadius: 12, background: "rgba(255,255,255,0.1)", color: "#fff", fontSize: 12 }}
                onClick={async () => { await leaveWaitlist(roomId, user.uid); showToast("Left waitlist"); }}>
                ⏳ Leave Queue (#{waitlist.findIndex(w => w.uid === user.uid) + 1})
              </button>
            ) : (
              <button style={{ flex: 1, padding: "8px 0", borderRadius: 12, background: "linear-gradient(135deg,#6C5CE7,#a78bfa)", color: "#fff", fontSize: 12, border: "none", fontWeight: 700 }}
                onClick={async () => { const pos = await joinWaitlist(roomId, user.uid, user.name, user.avatar); showToast(`Joined queue #${pos}`); }}>
                ⏳ Join Waitlist ({waitlist.length} waiting)
              </button>
            )}
          </div>
        )}

        {/* ═══ CHAT SECTION (Flex 1, only this scrolls, starts right below seats) ═══ */}
        <ChatSectionInline
          messages={messages}
          userId={user.uid}
          msgEndRef={msgEnd}
          announcement={room.announcement || "Welcome to join my party!"}
          onUserClick={(uid) => {
            const idx = room.seats.findIndex(s => s.userId === uid);
            if (idx >= 0) setProfileSheetSeat(idx);
          }}
          onClapClick={(msg) => handleReaction("👏")}
        />

        {/* SEAT FLOATS */}
        {seatFloats.map(f => (
          <div key={f.id} style={{
            position: "fixed", left: f.left, top: f.top, zIndex: 1500,
            pointerEvents: "none", fontSize: 38, transform: "translate(-50%, -50%)",
            animation: "seatFloatRise 2.2s ease-out forwards",
          }}>{f.emoji}</div>
        ))}

        {/* ═══ BOTTOM BAR (Inline, Gift ↔ 4-Box swapped) ═══ */}
        <BottomBarInline
          room={room}
          user={user}
          inputText={inputText}
          setInputText={setInputText}
          isMuted={isMuted}
          isSpeakerOff={isSpeakerOff}
          isOnSeat={isOnSeat}
          onSendChat={sendChat}
          onSendEmoji={sendEmojiMsg}
          onHandleGift={handleGift}
          onHandleReaction={handleReaction}
          onMicToggle={handleMicToggle}
          onSpeakerToggle={handleSpeakerToggle}
          onRaiseHand={handleRaiseHand}
          onShare={shareRoom}
          showToast={showToast}
          onOpenRoomTools={() => setRoomToolsOpen(true)}
          onFloatEmoji={spawnFloatAtSeat}
        />

        {/* ══════════ NEW WHITE SEAT ACTION SHEET (Owner/Admin) ══════════ */}
        {seatActionIdx !== null && (() => {
          const idx = seatActionIdx;
          const seat = room.seats[idx];
          const occ = seat?.userId ? seat : null;
          const occRole = occ?.userId ? getUserRole(room, occ.userId) : null;
          const occIsOwner = occRole === "owner";

          return (
            <div
              onClick={() => setSeatActionIdx(null)}
              style={{
                position: "fixed", inset: 0, zIndex: 1900,
                background: "rgba(0,0,0,0.6)",
                display: "flex", alignItems: "flex-end", justifyContent: "center",
                maxWidth: 430, margin: "0 auto",
              }}
            >
              <div
                onClick={e => e.stopPropagation()}
                style={{
                  width: "100%", background: "#fff",
                  borderTopLeftRadius: 18, borderTopRightRadius: 18,
                  overflow: "hidden", paddingBottom: 16,
                  animation: "slideUp 0.2s ease",
                }}
              >
                <div style={{ textAlign: "center", fontSize: 12, color: "#888", padding: "12px 0 6px" }}>
                  {occ ? `Seat No.${idx + 1} • ${occ.username}` : `Seat No.${idx + 1} (Empty)`}
                </div>

                {/* Lock / Unlock */}
                <button
                  className="white-sheet-item"
                  onClick={async () => {
                    await toggleLockSeat(roomId, idx, !seat.isLocked);
                    showToast(seat.isLocked ? "Seat unlocked" : "Seat locked");
                    setSeatActionIdx(null);
                  }}
                >
                  {seat.isLocked ? "Unlock seat" : "Lock seat"}
                </button>

                {/* Disable / Enable mic */}
                <button
                  className="white-sheet-item"
                  onClick={async () => {
                    const next = !seatMicDisabled[idx];
                    setSeatMicDisabled(prev => ({ ...prev, [idx]: next }));
                    if (seat.userId) {
                      if (next) await muteUserSeat(roomId, idx);
                      else await toggleMuteSeat(roomId, idx, false);
                    }
                    showToast(next ? `🔇 Mic disabled on Seat ${idx + 1}` : `🎙️ Mic enabled on Seat ${idx + 1}`);
                    setSeatActionIdx(null);
                  }}
                >
                  {seatMicDisabled[idx] ? "Enable mic" : "Disable mic"}
                </button>

                {!occ ? (
                  <button
                    className="white-sheet-item"
                    onClick={async () => {
                      if (seat.isLocked) { showToast("Seat is locked! Unlock first."); return; }
                      const wasOnSeat = room.seats.some(s => s.userId === user.uid);
                      if (wasOnSeat) await disableMicForSeat();
                      const ok = await joinSeat(roomId, idx, user.uid, user.name, user.avatar);
                      if (ok) {
                        showToast(`Taken Seat No.${idx + 1}`);
                        await enableMicForSeat();
                      }
                      setSeatActionIdx(null);
                    }}
                  >
                    Take mic
                  </button>
                ) : (
                  <>
                    <button
                      className="white-sheet-item"
                      onClick={() => { setSeatActionIdx(null); setProfileSheetSeat(idx); }}
                    >
                      View Profile
                    </button>
                    <button
                      className="white-sheet-item"
                      style={{ color: "#dc2626", fontWeight: 700 }}
                      onClick={async () => {
                        await handleSeatAction("kick", idx);
                        setSeatActionIdx(null);
                      }}
                    >
                      Remove from mic
                    </button>

                    {isRealOwner && !occIsOwner && (
                      <button
                        className="white-sheet-item"
                        style={{ color: "#0284c7", fontWeight: 700 }}
                        onClick={async () => {
                          const uid = occ.userId!;
                          const isAdm = (room.adminIds || []).includes(uid);
                          if (isAdm) { await removeAdmin(roomId, uid); showToast("Admin removed"); }
                          else { await setAdmin(roomId, uid); showToast("Made Admin!"); }
                          setSeatActionIdx(null);
                        }}
                      >
                        {(room.adminIds || []).includes(occ.userId!) ? "Remove Admin" : "Make Admin"}
                      </button>
                    )}
                  </>
                )}

                <div className="white-sheet-sep" />
                <button
                  className="white-sheet-item"
                  style={{ borderBottom: "none", color: "#555", fontSize: 17, fontWeight: 600 }}
                  onClick={() => setSeatActionIdx(null)}
                >
                  Cancel
                </button>
              </div>
            </div>
          );
        })()}

        {/* ══════════ ROOM TOOLS SHEET (4-Box click: Clear Chat + Games) ══════════ */}
        {roomToolsOpen && (
          <div
            onClick={() => setRoomToolsOpen(false)}
            style={{
              position: "fixed", inset: 0, zIndex: 1900,
              background: "rgba(0,0,0,0.6)",
              display: "flex", alignItems: "flex-end", justifyContent: "center",
              maxWidth: 430, margin: "0 auto",
            }}
          >
            <div
              onClick={e => e.stopPropagation()}
              style={{
                width: "100%", background: "#fff",
                borderTopLeftRadius: 18, borderTopRightRadius: 18,
                overflow: "hidden", paddingBottom: 16,
                animation: "slideUp 0.2s ease",
              }}
            >
              <div style={{ textAlign: "center", fontSize: 12, color: "#888", padding: "12px 0 6px" }}>
                Room Tools
              </div>
              <button className="white-sheet-item" style={{ color: "#dc2626", fontWeight: 700 }} onClick={clearRoomChatAll}>
                Clear chat
              </button>
              <button className="white-sheet-item" onClick={() => { setRoomToolsOpen(false); setShowGameHub(true); }}>
                🎮 Games
              </button>
              <div className="white-sheet-sep" />
              <button className="white-sheet-item" style={{ borderBottom: "none", color: "#555", fontSize: 17 }} onClick={() => setRoomToolsOpen(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* ══════════ USER PROFILE SHEET (New inline) ══════════ */}
        {profileSheetSeat !== null && room.seats[profileSheetSeat] && (
          <UserProfileSheetInline
            seatIndex={profileSheetSeat}
            seat={room.seats[profileSheetSeat]}
            viewerRole={
              room.hostId === user.uid || userIsSuperAdmin
                ? "owner"
                : (room.adminIds || []).includes(user.uid)
                ? "admin"
                : "user"
            }
            isFollowing={
              room.seats[profileSheetSeat].userId
                ? (user.followingList || []).includes(room.seats[profileSheetSeat].userId!)
                : false
            }
            onClose={() => setProfileSheetSeat(null)}
            onFollow={() => {
              const uid = room.seats[profileSheetSeat].userId;
              if (uid) followUser(user.uid, uid).catch(console.error);
            }}
            onUnfollow={() => {
              const uid = room.seats[profileSheetSeat].userId;
              if (uid) unfollowUser(user.uid, uid).catch(console.error);
            }}
            onChat={() => {
              const uid = room.seats[profileSheetSeat].userId;
              setProfileSheetSeat(null);
              if (uid && onMessage) onMessage(uid);
            }}
            onGift={() => { setProfileSheetSeat(null); showToast("Gift panel opened 🎁"); }}
            onInvite={() => { handleInviteToSeat(user.uid, profileSheetSeat); setProfileSheetSeat(null); }}
            onLeaveSeat={() => { handleSeatAction("kick", profileSheetSeat); setProfileSheetSeat(null); }}
            onKick={() => {
              const uid = room.seats[profileSheetSeat].userId;
              if (uid) kickFromSeat(roomId, profileSheetSeat).catch(console.error);
              setProfileSheetSeat(null);
            }}
            onToggleMute={() => {
              const seat = room.seats[profileSheetSeat];
              toggleMuteSeat(roomId, profileSheetSeat, !seat.isMuted).catch(console.error);
            }}
            onMakeAdmin={() => {
              const uid = room.seats[profileSheetSeat].userId;
              if (uid) setAdmin(roomId, uid).catch(console.error);
            }}
            showToast={showToast}
          />
        )}

        {/* ══════════ GAMES & MODALS (original preserved) ══════════ */}
        {showGameHub && (
          <GameHub
            hasControl={hasControl}
            onSelectGame={(g) => { setShowGameHub(false); setActiveGame(g); }}
            onClose={() => setShowGameHub(false)}
          />
        )}
        {activeGame === "dice" && <DiceGame roomId={roomId} userId={user.uid} username={user.name} onClose={() => setActiveGame(null)} />}
        {activeGame === "ludo" && <ClassicLudo roomId={roomId} userId={user.uid} username={user.name} hasControl={hasControl} onClose={() => setActiveGame(null)} voiceUsers={roomUsers.map(u => ({ uid: u.uid, name: u.name, avatar: u.avatar }))} speakingUidsHash={speakingUids} hashCode={hashCode} />}
        {activeGame === "carrom" && <CarromGame roomId={roomId} userId={user.uid} username={user.name} hasControl={hasControl} onClose={() => setActiveGame(null)} />}
        {activeGame === "tod" && <TruthDareWheel roomId={roomId} userId={user.uid} username={user.name} hasControl={hasControl} roomUsers={roomUsers.map(u => ({ uid: u.uid, name: u.name }))} onClose={() => setActiveGame(null)} />}
        {activeGame === "snake" && <SnakeLadders roomId={roomId} userId={user.uid} username={user.name} hasControl={hasControl} onClose={() => setActiveGame(null)} />}

        {/* CONTROL PANEL (Profile/Follower/Events/Settings) with Mic Count 10/15/20 */}
        {controlPanel && (() => {
          const followers = room.roomFollowers ? Object.values(room.roomFollowers) : [];
          const followerCount = followers.length;
          const bannedCount = (room.bannedUsers || []).length;
          const lvl = room.roomLevel || 1;
          const xpCur = (lvl - 1) * 3000 + Math.min(2999, Math.floor(followerCount * 60));
          const xpMax = lvl * 3000;
          const xpPct = Math.min(100, Math.max(2, (xpCur / xpMax) * 100));
          const enterPerm = room.enterPermission || "everyone";
          const micPerm = room.micPermission || "all";
          const modeVal = room.mode || "voice";
          const country = room.country || "Global";
          const closePanel = () => { setControlPanel(false); setCpSubView(null); };

          const Row = ({ label, value, onClick, danger, badge }: any) => (
            <button onClick={onClick} disabled={!onClick}
              style={{
                display: "flex", alignItems: "center", gap: 12, width: "100%",
                padding: "14px 16px", background: "rgba(255,255,255,0.025)",
                border: "1px solid rgba(255,255,255,0.05)", borderRadius: 14,
                cursor: onClick ? "pointer" : "default", fontFamily: "inherit",
                color: danger ? "#ff6b8a" : "#fff", textAlign: "left",
              }}>
              <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{label}</span>
              {badge}
              {value !== undefined && <span style={{ fontSize: 13, color: "rgba(162,155,254,0.7)", fontWeight: 600 }}>{value}</span>}
              {onClick && <span style={{ color: "rgba(162,155,254,0.4)", fontSize: 14 }}>{"\u203A"}</span>}
            </button>
          );

          return (
            <div style={{
              position: "fixed", inset: 0, zIndex: 1900, maxWidth: 400, margin: "0 auto",
              background: "linear-gradient(160deg, #1A0F2E, #0F0F1A)",
              display: "flex", flexDirection: "column", animation: "slideUp 0.3s ease",
            }}>
              <div style={{ display: "flex", alignItems: "center", padding: "52px 16px 8px" }}>
                <button onClick={cpSubView ? () => setCpSubView(null) : closePanel} style={{ background: "none", border: "none", cursor: "pointer", fontSize: 22, color: "#A29BFE", padding: 4 }}>
                  {cpSubView ? "\u2190" : "\u2715"}
                </button>
                {cpSubView && (
                  <h2 style={{ flex: 1, textAlign: "center", marginRight: 30, fontSize: 16, fontWeight: 800 }}>
                    {cpSubView === "blocked" ? "Blocked List" : cpSubView === "advanced" ? "Advanced" : "Country"}
                  </h2>
                )}
              </div>

              {!cpSubView && (
                <div style={{ display: "flex", borderBottom: "1px solid rgba(255,255,255,0.06)", padding: "0 8px" }}>
                  {([
                    { k: "profile" as const, label: "Profile" },
                    { k: "follower" as const, label: `Follower (${followerCount})` },
                    { k: "events" as const, label: "Events" },
                  ]).map(t => (
                    <button key={t.k} onClick={() => setCpTab(t.k)} style={{
                      flex: 1, padding: "12px 0", border: "none", cursor: "pointer", background: "transparent",
                      color: cpTab === t.k ? "#fff" : "rgba(162,155,254,0.45)",
                      fontSize: 14, fontWeight: cpTab === t.k ? 800 : 600, fontFamily: "inherit", position: "relative",
                    }}>
                      {t.label}
                      {cpTab === t.k && <span style={{ position: "absolute", bottom: -1, left: "30%", right: "30%", height: 3, borderRadius: 2, background: "#6C5CE7" }} />}
                    </button>
                  ))}
                </div>
              )}

              <div style={{ flex: 1, overflowY: "auto", padding: 16 }}>
                {cpSubView === "blocked" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    {bannedCount === 0 ? <p style={{ textAlign: "center", padding: 40, color: "rgba(162,155,254,0.5)" }}>No blocked users</p> : (
                      (room.bannedUsers || []).map(uid => (
                        <div key={uid} style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, background: "rgba(255,100,130,0.04)" }}>
                          <span style={{ flex: 1, fontSize: 12, fontFamily: "monospace" }}>{uid.slice(0, 18)}...</span>
                          {isOwner && (
                            <button onClick={() => unbanUser(roomId, uid).then(() => showToast("User unbanned")).catch(console.error)}>Unban</button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {cpSubView === "country" && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 8 }}>
                    {["Global", "India", "Pakistan", "Bangladesh", "USA", "UK", "UAE", "Saudi Arabia", "Indonesia", "Turkey", "Egypt", "Nigeria"].map(c => (
                      <button key={c} onClick={() => hasControl && updateRoomSettings(roomId, { country: c }).then(() => { showToast("Country updated!"); setCpSubView(null); }).catch(console.error)}
                        style={{
                          padding: "12px 14px", borderRadius: 12, fontFamily: "inherit", fontSize: 13, fontWeight: 600,
                          border: country === c ? "1.5px solid #6C5CE7" : "1px solid rgba(255,255,255,0.08)",
                          background: country === c ? "rgba(108,92,231,0.15)" : "rgba(255,255,255,0.03)",
                          color: country === c ? "#A29BFE" : "#fff",
                        }}>{c}</button>
                    ))}
                  </div>
                )}

                {cpSubView === "advanced" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ background: "rgba(108,92,231,0.06)", borderRadius: 16, padding: 14 }}>
                      <label style={{ fontSize: 11, color: "rgba(162,155,254,0.5)", fontWeight: 700, marginBottom: 8, display: "block" }}>Theme</label>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {ROOM_THEMES.map(t => (
                          <button key={t.id} onClick={() => hasControl && updateRoomSettings(roomId, { theme: t.id }).then(() => showToast("Theme updated!")).catch(console.error)}
                            style={{
                              padding: "7px 14px", borderRadius: 12, border: (room.theme || "galaxy") === t.id ? "1.5px solid #6C5CE7" : "1px solid rgba(255,255,255,0.08)",
                              background: (room.theme || "galaxy") === t.id ? "rgba(108,92,231,0.2)" : "rgba(255,255,255,0.03)",
                              fontSize: 12, fontWeight: 600, color: (room.theme || "galaxy") === t.id ? "#A29BFE" : "rgba(162,155,254,0.4)",
                            }}>{t.name}</button>
                        ))}
                      </div>
                    </div>

                    {/* 🆕 MIC COUNT 10 / 15 / 20 ONLY */}
                    <div style={{ background: "rgba(108,92,231,0.06)", borderRadius: 16, padding: 14 }}>
                      <label style={{ fontSize: 11, color: "rgba(162,155,254,0.5)", fontWeight: 700, marginBottom: 6, display: "block" }}>Mic Seats</label>
                      {hasControl ? (
                        <select
                          value={room.maxMics || 20}
                          onChange={async e => {
                            const newMax = parseInt(e.target.value);
                            for (let i = newMax; i < room.seats.length; i++) {
                              if (room.seats[i]?.userId) await kickFromSeat(roomId, i).catch(console.error);
                            }
                            await updateRoomSettings(roomId, { maxMics: newMax });
                            showToast(`Updated to ${newMax} seats!`);
                          }}
                          style={{
                            width: "100%", padding: "8px 10px", borderRadius: 10, fontSize: 14, fontWeight: 800,
                            background: "rgba(255,255,255,0.05)", border: "1px solid rgba(108,92,231,0.2)",
                            color: "#A29BFE", fontFamily: "inherit",
                          }}>
                          {[10, 15, 20].map(n => <option key={n} value={n}>{n} seats</option>)}
                        </select>
                      ) : <p style={{ fontSize: 14, color: "#A29BFE", fontWeight: 700 }}>{room.maxMics || 20} seats</p>}
                    </div>
                  </div>
                )}

                {!cpSubView && cpTab === "profile" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "8px 4px" }}>
                      <div style={{
                        width: 64, height: 64, borderRadius: 32, fontSize: 32, overflow: "hidden",
                        background: "rgba(108,92,231,0.12)", border: "2px solid rgba(108,92,231,0.3)",
                        display: "flex", alignItems: "center", justifyContent: "center",
                      }}>
                        {(room.roomAvatar || "").startsWith?.("http") ? (
                          <img src={room.roomAvatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (room.coverEmoji || "\u{1F3A4}")}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        {hasControl ? (
                          <input value={cpEditName} onChange={e => setCpEditName(e.target.value)}
                            onBlur={() => { if (cpEditName.trim() && cpEditName.trim() !== room.name) updateRoomSettings(roomId, { name: cpEditName.trim() }).then(() => showToast("Name updated!")).catch(console.error); }}
                            style={{ width: "100%", background: "none", border: "none", color: "#fff", fontSize: 18, fontWeight: 800, fontFamily: "inherit", outline: "none", padding: 0 }} />
                        ) : <h2 style={{ fontSize: 18, fontWeight: 800 }}>{room.name}</h2>}
                        <div style={{ fontSize: 12, color: "rgba(162,155,254,0.6)", marginTop: 4 }}>ID:{room.id.slice(5, 21)}</div>
                      </div>
                      {hasControl && (
                        <button onClick={() => setCpSubView("advanced")} style={{ width: 36, height: 36, borderRadius: 10, background: "rgba(108,92,231,0.1)", border: "1px solid rgba(108,92,231,0.2)", color: "#A29BFE" }}>{"\u270F\uFE0F"}</button>
                      )}
                    </div>

                    <div style={{ background: "rgba(255,255,255,0.025)", borderRadius: 14, padding: "14px 16px" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
                        <span style={{ fontSize: 13, fontWeight: 700 }}>Level</span>
                        <span style={{ fontSize: 11, color: "rgba(162,155,254,0.5)" }}>{xpCur}/{xpMax}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 12, fontWeight: 800, color: "#A29BFE" }}>LV.{lvl}</span>
                        <div style={{ flex: 1, height: 8, borderRadius: 4, background: "rgba(108,92,231,0.12)", overflow: "hidden" }}>
                          <div style={{ width: `${xpPct}%`, height: "100%", background: "linear-gradient(90deg,#6C5CE7,#d946ef)" }} />
                        </div>
                        <span style={{ fontSize: 12, fontWeight: 800, color: "rgba(162,155,254,0.5)" }}>LV.{lvl + 1}</span>
                      </div>
                    </div>

                    <div style={{ background: "rgba(255,255,255,0.025)", borderRadius: 14, padding: "14px 16px" }}>
                      <div style={{ display: "flex", alignItems: "center", marginBottom: 8 }}>
                        <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Announcement</span>
                        {hasControl && (
                          <button onClick={() => updateRoomSettings(roomId, { announcement: cpAnnouncement.trim() }).then(() => showToast("Saved!")).catch(console.error)}
                            style={{ background: "rgba(108,92,231,0.15)", color: "#A29BFE", border: "none", borderRadius: 8, padding: "4px 10px", fontSize: 11, fontWeight: 700 }}>Save</button>
                        )}
                      </div>
                      {hasControl ? (
                        <textarea value={cpAnnouncement} onChange={e => setCpAnnouncement(e.target.value)} rows={2}
                          placeholder="Welcome everyone!"
                          style={{ width: "100%", background: "rgba(0,0,0,0.2)", border: "1px solid rgba(108,92,231,0.15)", borderRadius: 10, padding: "8px 10px", color: "#fff", fontSize: 12, resize: "none", outline: "none" }} />
                      ) : <p style={{ fontSize: 12, color: "rgba(162,155,254,0.7)" }}>{room.announcement || "No announcement"}</p>}
                    </div>

                    <Row label="Follower" value={followerCount} onClick={() => setCpTab("follower")} />
                    <Row label="Country" value={country} onClick={hasControl ? () => setCpSubView("country") : undefined} />
                    <Row label="Room enter permission" value={enterPerm === "everyone" ? "Everyone" : "Invite Only"} onClick={hasControl ? () => updateRoomSettings(roomId, { enterPermission: enterPerm === "everyone" ? "invite_only" : "everyone" }).then(() => showToast("Updated!")) : undefined} />
                    <Row label="Mode" value={modeVal} onClick={hasControl ? () => updateRoomSettings(roomId, { mode: modeVal === "voice" ? "chat" : "voice" }).then(() => showToast("Mode updated!")) : undefined} />
                    <Row label="Mic permission" value={micPerm === "all" ? "Everyone" : micPerm === "request" ? "Request" : "Admin Only"} onClick={hasControl ? () => { const next = micPerm === "all" ? "request" : micPerm === "request" ? "admin_only" : "all"; updateRoomSettings(roomId, { micPermission: next }).then(() => showToast("Mic permission updated!")); } : undefined} />
                    <Row label="Blocked list" value={bannedCount} onClick={() => setCpSubView("blocked")} />
                  </div>
                )}

                {!cpSubView && cpTab === "follower" && (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <input placeholder="Search followers..." value={memberSearch} onChange={e => setMemberSearch(e.target.value)}
                      style={{ borderRadius: 14, padding: "10px 14px", fontSize: 12, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", color: "#fff" }} />
                    {followers.length === 0 ? <p style={{ textAlign: "center", padding: 40, color: "rgba(162,155,254,0.5)" }}>No followers yet</p> :
                      followers.filter((f: any) => !memberSearch || f.name?.toLowerCase().includes(memberSearch.toLowerCase())).map((f: any) => (
                        <div key={f.uid} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,0.025)" }}>
                          <span style={{ flex: 1, fontSize: 13, fontWeight: 700 }}>{f.name}</span>
                        </div>
                      ))
                    }
                  </div>
                )}

                {!cpSubView && cpTab === "events" && (
                  <div style={{ textAlign: "center", padding: 40 }}>
                    <div style={{ fontSize: 48, marginBottom: 12 }}>{"\u{1F389}"}</div>
                    <h3 style={{ fontSize: 16, fontWeight: 900 }}>Events Coming Soon</h3>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* USERS PANEL */}
        {showUsersPanel && (
          <Overlay onClose={() => { setShowUsersPanel(false); setSelectedUserUid(null); }}>
            <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 300, background: "#140c28", borderRadius: "20px 0 0 20px", display: "flex", flexDirection: "column", overflow: "hidden" }} onClick={e => e.stopPropagation()}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "16px 16px 12px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                <h3 style={{ fontSize: 15, fontWeight: 900 }}>{"\u{1F465}"} Users ({roomUsers.length})</h3>
                <button onClick={() => setShowUsersPanel(false)} style={{ background: "none", border: "none", color: "#fff", fontSize: 18 }}>{"\u2715"}</button>
              </div>
              <div style={{ flex: 1, overflowY: "auto", padding: "8px 12px" }}>
                {roomUsers.map(ru => (
                  <div key={ru.uid} onClick={() => hasControl && ru.uid !== user.uid && ru.role !== "owner" ? setSelectedUserUid(selectedUserUid === ru.uid ? null : ru.uid) : null}
                    style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 6px", borderBottom: "1px solid rgba(255,255,255,0.04)", cursor: hasControl ? "pointer" : "default" }}>
                    <div style={{ width: 36, height: 36, borderRadius: 18, background: "rgba(108,92,231,0.12)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                      {ru.avatar?.startsWith?.("http") ? <img src={ru.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : "👤"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{ru.name}</div>
                      <RoleBadge role={ru.role} />
                    </div>
                  </div>
                ))}
                {selectedUserUid && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "8px 4px" }}>
                    {isOwner && !(room.adminIds || []).includes(selectedUserUid) && (
                      <button onClick={() => handleUserAction("make_admin", selectedUserUid)} className="white-sheet-item" style={{ width: "auto", padding: "6px 10px", fontSize: 11, borderRadius: 8 }}>Admin</button>
                    )}
                    {isOwner && (room.adminIds || []).includes(selectedUserUid) && (
                      <button onClick={() => handleUserAction("remove_admin", selectedUserUid)} className="white-sheet-item" style={{ width: "auto", padding: "6px 10px", fontSize: 11, borderRadius: 8 }}>Remove Admin</button>
                    )}
                    <button onClick={() => handleUserAction("kick", selectedUserUid)} className="white-sheet-item" style={{ width: "auto", padding: "6px 10px", fontSize: 11, borderRadius: 8, color: "red" }}>Kick</button>
                  </div>
                )}
              </div>
            </div>
          </Overlay>
        )}

        {/* CLOSE MENU */}
        {showCloseMenu && (
          <Overlay onClose={() => setShowCloseMenu(false)}>
            <div style={{ width: 300, padding: 26, background: "#140c28", borderRadius: 20, textAlign: "center" }} onClick={e => e.stopPropagation()}>
              <div style={{ fontSize: 40, marginBottom: 8 }}>🎙️</div>
              <h3 style={{ fontSize: 17, fontWeight: 900, marginBottom: 6 }}>Leave the room?</h3>
              <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                <button onClick={() => { setShowCloseMenu(false); onMinimize?.(); }} style={{ flex: 1, padding: "12px 0", borderRadius: 14, background: "#6C5CE7", border: "none", color: "#fff", fontWeight: 800 }}>Minimize</button>
                <button onClick={() => { setShowCloseMenu(false); handleLeave(); }} style={{ flex: 1, padding: "12px 0", borderRadius: 14, background: "rgba(255,100,130,0.12)", border: "1px solid rgba(255,100,130,0.45)", color: "#ff6b8a", fontWeight: 800 }}>Exit</button>
              </div>
            </div>
          </Overlay>
        )}

        {/* REPORT MODAL */}
        {showReportModal && (
          <Overlay onClose={() => { setShowReportModal(null); setReportReason(""); }}>
            <div style={{ width: 300, padding: 24, background: "#140c28", borderRadius: 20 }} onClick={e => e.stopPropagation()}>
              <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 12, textAlign: "center" }}>Report User</h3>
              {["Harassment", "Spam", "Inappropriate Content", "Other"].map(r => (
                <button key={r} onClick={() => setReportReason(r)} style={{ width: "100%", padding: 10, marginBottom: 6, borderRadius: 10, background: reportReason === r ? "rgba(108,92,231,0.25)" : "rgba(255,255,255,0.05)", color: "#fff", border: "none", textAlign: "left" }}>{r}</button>
              ))}
              <button onClick={async () => {
                if (showReportModal && reportReason) {
                  await reportUser(user.uid, showReportModal, reportReason, "").catch(console.error);
                  showToast("Report submitted!");
                  setShowReportModal(null); setReportReason("");
                }
              }} style={{ width: "100%", padding: 12, marginTop: 8, borderRadius: 12, background: "#ef4444", color: "#fff", border: "none", fontWeight: 700 }}>Submit</button>
            </div>
          </Overlay>
        )}

        {/* LEADERBOARD */}
        {showLeaderboard && (
          <Overlay onClose={() => setShowLeaderboard(false)}>
            <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, background: "#140c28", borderRadius: "24px 24px 0 0", padding: 20, maxHeight: "60vh", display: "flex", flexDirection: "column" }} onClick={e => e.stopPropagation()}>
              <h2 style={{ fontSize: 17, fontWeight: 900, marginBottom: 12 }}>{"\u{1F3C6}"} Gift Leaderboard</h2>
              <div style={{ flex: 1, overflowY: "auto" }}>
                {lbEntries.map((entry, idx) => (
                  <div key={entry.uid} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
                    <span style={{ width: 24 }}>{idx + 1}</span>
                    <span style={{ flex: 1 }}>{entry.name}</span>
                    <span style={{ color: "#FFD700", fontWeight: 700 }}>{entry.totalCoins}</span>
                  </div>
                ))}
              </div>
            </div>
          </Overlay>
        )}

        {/* GLOBAL TOAST */}
        {toast && (
          <div style={{
            position: "fixed", top: 24, left: "50%", transform: "translateX(-50%)",
            zIndex: 2000, background: "rgba(0,0,0,0.85)", border: "1px solid rgba(251,191,36,0.5)",
            color: "#fde68a", fontSize: 12, fontWeight: 600, padding: "8px 16px", borderRadius: 999,
            boxShadow: "0 6px 20px rgba(0,0,0,0.5)", pointerEvents: "none", whiteSpace: "nowrap",
          }}>{toast}</div>
        )}
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════
// INLINE SUB-COMPONENTS (All room UI in this single file)
// ═══════════════════════════════════════════════════════════

function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, background: "rgba(5,1,18,0.82)", backdropFilter: "blur(5px)",
      display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1900,
    }}>{children}</div>
  );
}

function RoleBadge({ role }: { role: "owner" | "admin" | "user" }) {
  if (role === "owner") return <span style={{ fontSize: 9, background: "rgba(255,215,0,0.15)", color: "#FFD700", padding: "1px 6px", borderRadius: 6 }}>{"\u{1F451}"} Owner</span>;
  if (role === "admin") return <span style={{ fontSize: 9, background: "rgba(108,92,231,0.2)", color: "#A29BFE", padding: "1px 6px", borderRadius: 6 }}>{"\u{1F6E1}\uFE0F"} Admin</span>;
  return null;
}

// ─── 1. RoomHeaderInline ───
function RoomHeaderInline({
  room, liveCount, onOpenControlPanel, onShowUsersPanel, onShowCloseMenu, onShare, onWalletClick,
}: {
  room: Room; liveCount: number; onOpenControlPanel: () => void;
  onShowUsersPanel: () => void; onShowCloseMenu: () => void;
  onShare: () => void; onWalletClick?: () => void;
}) {
  const previewUsers = Object.values(room.roomUsers || {}).slice(0, 1);
  const avatarEmoji = room.coverEmoji || "🎵";
  const avatarSrc = room.roomAvatar || "";
  const isValid = (u: string) => u.startsWith("http") || u.startsWith("/");

  return (
    <div style={{
      position: "relative", zIndex: 10, flexShrink: 0,
      padding: "10px 14px 2px", display: "flex", flexDirection: "column", gap: 8,
    }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <div onClick={onOpenControlPanel} style={{
          display: "flex", alignItems: "center", gap: 8,
          background: "rgba(20,40,62,0.62)", border: "1px solid rgba(255,255,255,0.18)",
          borderRadius: 28, padding: "5px 12px 5px 5px", backdropFilter: "blur(10px)",
          cursor: "pointer", minWidth: 0, flex: 1, maxWidth: "60%",
        }}>
          <div style={{
            width: 38, height: 38, borderRadius: "50%", flexShrink: 0,
            border: "2px solid rgba(255,255,255,0.35)", overflow: "hidden",
            background: "linear-gradient(135deg,#7c3aed,#4c1d95)",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18,
          }}>
            {isValid(avatarSrc) ? <img src={avatarSrc} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : avatarEmoji}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 14, fontWeight: "bold", color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.1 }}>
              {room.name}
            </div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.75)", marginTop: 2 }}>
              ID: {room.id.slice(5, 14).toUpperCase()}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, alignItems: "center", flexShrink: 0 }}>
          <button aria-label="Wallet" onClick={onWalletClick} style={iconBtnStyle}><Wallet size={21} strokeWidth={2} color="#fff" /></button>
          <button aria-label="Share" onClick={onShare} style={iconBtnStyle}><Share2 size={21} strokeWidth={2} color="#fff" /></button>
          <button aria-label="Close Room" onClick={onShowCloseMenu} style={iconBtnStyle}><Power size={21} strokeWidth={2.2} color="#ff7a7a" /></button>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{
          background: "rgba(23,43,64,0.65)", borderRadius: 30, padding: "4px 12px",
          fontSize: 13, color: "#ffe64d", fontWeight: "bold", display: "flex", alignItems: "center", gap: 6,
          backdropFilter: "blur(8px)", border: "1px solid rgba(255,230,77,0.25)",
        }}>
          <Trophy size={15} strokeWidth={2.2} color="#ffe64d" />
          {(liveCount * 0.95 + 7.23).toFixed(2)}K
        </div>

        <div onClick={onShowUsersPanel} style={{
          display: "flex", alignItems: "center", gap: 6, background: "rgba(255,255,255,0.14)",
          padding: "3px 10px 3px 4px", borderRadius: 30, backdropFilter: "blur(8px)",
          border: "1px solid rgba(255,255,255,0.18)", cursor: "pointer",
        }}>
          {previewUsers.length > 0 && isValid(previewUsers[0].avatar) ? (
            <img src={previewUsers[0].avatar} alt="" style={{ width: 24, height: 24, borderRadius: "50%", objectFit: "cover" }} />
          ) : (
            <div style={{ width: 24, height: 24, borderRadius: "50%", background: "#4c1d95", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Users size={13} color="#fff" />
            </div>
          )}
          <span style={{ fontSize: 13, fontWeight: "bold", color: "#fff" }}>{liveCount}</span>
        </div>
      </div>
    </div>
  );
}

const iconBtnStyle: React.CSSProperties = {
  background: "none", border: "none", padding: 4, display: "flex",
  alignItems: "center", justifyContent: "center", cursor: "pointer",
  filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.8))",
};

// ─── 2. SeatGridInline (Dynamic 10/15/20, Admin/Owner can click any seat) ───
function SeatGridInline({
  room, userUid, hasControl, speakingUids, voiceJoined, hashCode, onSeatTap,
  equippedFrames, officialUids, ghostUids,
}: {
  room: Room; userUid: string; hasControl: boolean;
  speakingUids: Set<number>; voiceJoined: boolean;
  hashCode: (s: string) => number;
  onSeatTap: (i: number, seat: RoomSeat) => void;
  equippedFrames?: Record<string, string>;
  officialUids?: Set<string>;
  ghostUids?: Set<string>;
}) {
  const rawCount = (room as any).maxMics || room.seats?.length || 20;
  const seatCount = rawCount >= 20 ? 20 : rawCount >= 15 ? 15 : 10;

  return (
    <div style={{
      position: "relative", zIndex: 2, flexShrink: 0,
      padding: "6px 10px 4px",
      display: "grid",
      gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
      columnGap: 6,
      rowGap: seatCount >= 20 ? 16 : 22,
    }}>
      {Array.from({ length: seatCount }, (_, i) => {
        const seat: RoomSeat = room.seats?.[i] || {
          index: i, userId: null, username: null, avatar: null,
          isMuted: false, isLocked: false, isSpeaking: false,
        };
        const isSpeaking = seat.userId
          ? voiceJoined
            ? speakingUids.has(Math.abs(hashCode(seat.userId)) % 1000000)
            : speakingUids.has(i)
          : false;
        const isGhost = seat.userId ? ghostUids?.has(seat.userId) || false : false;
        const isGhostMe = isGhost && seat.userId === userUid;
        const display = isGhost && !isGhostMe
          ? { ...seat, userId: null, username: null, avatar: null }
          : seat;
        const occupied = !!display.userId;
        const role = display.userId ? getUserRole(room, display.userId) : "user";
        const isOfficial = display.userId ? officialUids?.has(display.userId) || false : false;

        const clickable = hasControl || display.userId === userUid || (!display.userId && !display.isLocked);
        const size = seatCount >= 20 ? "min(14vw, 54px)" : "min(16vw, 62px)";

        return (
          <div key={i} data-seat-uid={display.userId || ""} onClick={() => clickable && onSeatTap(i, seat)}
            style={{
              opacity: isGhost ? (isGhostMe ? 0.4 : 0) : 1,
              textAlign: "center", cursor: clickable ? "pointer" : "default",
              userSelect: "none", minWidth: 0, position: "relative",
            }}>
            <div style={{
              width: size, height: size, margin: "auto", borderRadius: "50%",
              background: occupied ? "transparent" : "rgba(220,236,255,0.22)",
              border: occupied
                ? isSpeaking ? "3px solid #34d399" : "3px solid #ffd53c"
                : display.isLocked ? "1.5px solid rgba(255,213,60,0.7)" : "1px solid rgba(255,255,255,0.25)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: occupied
                ? isSpeaking ? "0 0 16px rgba(52,211,153,0.75)" : "0 0 12px rgba(255,213,60,0.4)"
                : "inset 0 0 15px #ffffff12",
              overflow: "hidden", transition: "all 0.2s",
            }}>
              {occupied ? (
                display.avatar && (display.avatar.startsWith("http") || display.avatar.startsWith("/")) ? (
                  <img src={display.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />
                ) : <span style={{ fontSize: 22 }}>👤</span>
              ) : (
                <Mic size={seatCount >= 20 ? 20 : 24} strokeWidth={2} color="#f6fbff" />
              )}

              {display.isLocked && !occupied && (
                <span style={{ position: "absolute", fontSize: 12, bottom: 2, right: 2 }}>🔒</span>
              )}
              {occupied && display.isMuted && (
                <span style={{
                  position: "absolute", bottom: 0, right: 0, width: 16, height: 16,
                  borderRadius: "50%", background: "#dc2626", fontSize: 9,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>🔇</span>
              )}
            </div>

            <div style={{
              fontSize: seatCount >= 20 ? 10 : 11, fontWeight: "bold", marginTop: 4,
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
              textShadow: "0 2px 4px #000", color: "#fff",
            }}>
              {occupied && display.username ? cleanName(display.username) : `No.${i + 1}`}
            </div>

            {occupied && role === "owner" && <span style={{ fontSize: 10 }}>👑</span>}
            {occupied && role === "admin" && !isOfficial && <span style={{ fontSize: 10 }}>🛡️</span>}
          </div>
        );
      })}
    </div>
  );
}

// ─── 3. ChatSectionInline (Flex scroll + white bubble max 250px + wrap) ───
function ChatSectionInline({
  messages, userId: _userId, msgEndRef, announcement = "Welcome to join my party!",
  onUserClick = () => {}, onClapClick = () => {},
}: {
  messages: RoomMessage[]; userId: string; msgEndRef: React.RefObject<HTMLDivElement>;
  announcement?: string;
  onUserClick?: (userId: string, username: string, avatar: string) => void;
  onClapClick?: (msg: RoomMessage) => void;
}) {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const handle = () => {
      if (window.visualViewport) {
        const d = window.innerHeight - window.visualViewport.height;
        setKeyboardHeight(d > 150 ? d : 0);
      }
    };
    window.visualViewport?.addEventListener("resize", handle);
    return () => window.visualViewport?.removeEventListener("resize", handle);
  }, []);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, keyboardHeight]);

  return (
    <div style={{
      position: "relative", zIndex: 2, flex: 1, minHeight: 0,
      display: "flex", flexDirection: "column", gap: 6,
      padding: "4px 12px 10px",
      marginBottom: keyboardHeight > 0 ? keyboardHeight + 60 : 74,
      overflow: "hidden",
    }}>
      {/* ANNOUNCEMENT BAR */}
      <div style={{
        flexShrink: 0, background: "rgba(0,0,0,0.45)", color: "#34d399",
        padding: "6px 12px", borderRadius: 8, fontSize: 12, fontWeight: 500,
        border: "1px solid rgba(255,255,255,0.12)", backdropFilter: "blur(6px)",
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }}>
        Announcement : <span>{announcement}</span>
      </div>

      {/* SCROLLABLE CHAT ONLY */}
      <div style={{
        flex: 1, minHeight: 0, display: "flex", flexDirection: "column",
        gap: 10, overflowY: "auto", overscrollBehavior: "contain",
        padding: "4px 2px 10px", scrollbarWidth: "none",
        WebkitOverflowScrolling: "touch",
      }}>
        {messages.map((msg, i) => {
          const isEnterRoom = msg.type === "join" || msg.text?.toLowerCase().includes("enter the room");
          const isWelcome = msg.type === "welcome" || msg.text?.toLowerCase().includes("welcome to the room");

          if (isEnterRoom) {
            return (
              <div key={i} style={{
                display: "flex", gap: 7, alignItems: "center", maxWidth: "92%",
                background: "rgba(58,28,61,0.8)", backdropFilter: "blur(8px)",
                padding: "6px 10px", borderRadius: 14, border: "1px solid rgba(255,255,255,0.1)",
                flexShrink: 0,
              }}>
                <div onClick={() => onUserClick(msg.userId, msg.username, msg.avatar)}
                  style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, cursor: "pointer", minWidth: 0 }}>
                  <img src={msg.avatar || "https://i.pravatar.cc/100"} alt="" style={{ width: 28, height: 28, borderRadius: "50%", border: "1px solid #ffe15a", flexShrink: 0 }} />
                  <div style={{ lineHeight: 1.2, minWidth: 0 }}>
                    <div style={{ color: "#d946ef", fontWeight: "bold", fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cleanName(msg.username)}</div>
                    <div style={{ color: "#fff", fontSize: 11 }}>enter the room</div>
                  </div>
                </div>
                <button onClick={(e) => { e.stopPropagation(); onClapClick(msg); }} style={{ background: "transparent", border: "none", fontSize: 20 }}>👏</button>
              </div>
            );
          }

          if (isWelcome) {
            const tName = (msg as any).targetUsername || msg.username;
            return (
              <div key={i} onClick={() => onUserClick(msg.userId, msg.username, msg.avatar)}
                style={{
                  alignSelf: "flex-start", maxWidth: 250, width: "fit-content",
                  padding: "7px 12px", borderRadius: 14, background: "#ffffff", color: "#111827",
                  fontSize: 13, lineHeight: 1.35, fontWeight: 500,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.35)", cursor: "pointer",
                  whiteSpace: "normal", wordBreak: "break-word", overflowWrap: "anywhere", flexShrink: 0,
                }}>
                <span style={{ color: "#0284c7", fontWeight: "bold" }}>@{cleanName(tName)} </span>
                <span>{msg.text}</span>
              </div>
            );
          }

          if (msg.type === "system" || msg.type === "leave") {
            return (
              <div key={i} style={{
                alignSelf: "flex-start", padding: "5px 10px", borderRadius: 10,
                background: "rgba(30,70,102,0.65)", color: "#ffe84b", fontSize: 11, flexShrink: 0,
              }}>{msg.text}</div>
            );
          }

          return (
            <div key={i} style={{ display: "flex", gap: 7, alignItems: "flex-start", maxWidth: "92%", flexShrink: 0 }}>
              <img src={msg.avatar || "https://i.pravatar.cc/100"} alt=""
                onClick={() => onUserClick(msg.userId, msg.username, msg.avatar)}
                style={{ width: 32, height: 32, borderRadius: "50%", border: "1px solid #ffe15a", objectFit: "cover", flexShrink: 0, cursor: "pointer" }} />
              <div style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
                <div onClick={() => onUserClick(msg.userId, msg.username, msg.avatar)}
                  style={{ fontSize: 11, marginBottom: 3, fontWeight: "bold", color: "#38bdf8", textShadow: "0 1px 2px rgba(0,0,0,0.8)", cursor: "pointer" }}>
                  {cleanName(msg.username)}
                </div>
                <div style={{
                  background: "#ffffff", color: "#111827", borderRadius: 14, padding: "7px 12px",
                  fontSize: 13, lineHeight: 1.35, fontWeight: 500, maxWidth: 250, width: "fit-content",
                  whiteSpace: "normal", wordBreak: "break-word", overflowWrap: "anywhere",
                  boxShadow: "0 2px 8px rgba(0,0,0,0.35)",
                }}>{msg.text}</div>
              </div>
            </div>
          );
        })}
        <div ref={msgEndRef} />
      </div>
    </div>
  );
}

// ─── 4. BottomBarInline (Gift ↔ 4-Box swap + Room Tools) ───
function BottomBarInline({
  user, inputText, setInputText, isMuted, isSpeakerOff, isOnSeat,
  onSendChat, onSendEmoji, onHandleGift, onMicToggle, onSpeakerToggle,
  onOpenRoomTools,
}: {
  room: Room; user: UserProfile; inputText: string; setInputText: (v: string) => void;
  isMuted: boolean; isSpeakerOff: boolean; isOnSeat: boolean;
  onSendChat: () => void; onSendEmoji: (e: string) => void;
  onHandleGift: (gift: any, combo: number) => void;
  onHandleReaction?: (e: string) => void;
  onMicToggle: () => void; onSpeakerToggle: () => void;
  onRaiseHand?: () => void; onShare?: () => void;
  showToast: (m: string, t?: string, i?: string) => void;
  onOpenRoomTools?: () => void;
  onFloatEmoji?: (e: string) => void;
}) {
  const EMOJIS = ["❤️", "🔥", "✨", "😂", "🎵", "👏", "🌟", "💯", "🚀", "😍", "🎉", "💎"];
  const [showEmoji, setShowEmoji] = useState(false);
  const [inputOpen, setInputOpen] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const h = () => {
      if (window.visualViewport) {
        const d = window.innerHeight - window.visualViewport.height;
        setKeyboardHeight(d > 100 ? d : 0);
      }
    };
    window.visualViewport?.addEventListener("resize", h);
    return () => window.visualViewport?.removeEventListener("resize", h);
  }, []);

  useEffect(() => { if (inputOpen) setTimeout(() => inputRef.current?.focus(), 80); }, [inputOpen]);

  const micActive = isOnSeat && !isMuted;
  const speakerActive = !isSpeakerOff;

  const toolStyle: React.CSSProperties = {
    width: 44, height: 44, borderRadius: "50%", border: "1px solid #ffffff70",
    background: "#ffffff32", backdropFilter: "blur(6px)",
    display: "flex", alignItems: "center", justifyContent: "center",
    cursor: "pointer", padding: 0, flexShrink: 0,
  };

  return (
    <>
      {showEmoji && (
        <div onClick={() => setShowEmoji(false)} style={{ position: "fixed", inset: 0, zIndex: 999, background: "rgba(0,0,0,0.18)" }} />
      )}

      {inputOpen && keyboardHeight === 0 && (
        <div style={{
          position: "fixed", left: 12, right: 12, bottom: 78, maxWidth: 456, margin: "0 auto", zIndex: 1200,
          display: "flex", alignItems: "center", gap: 8, background: "#14283eeb", backdropFilter: "blur(18px)",
          border: "1px solid rgba(255,255,255,0.2)", borderRadius: 24, padding: "5px 5px 5px 14px",
        }}>
          <input ref={inputRef} placeholder="Say something…" value={inputText} onChange={e => setInputText(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") { if (inputText.trim()) onSendChat(); setInputOpen(false); } }}
            style={{ flex: 1, background: "none", border: "none", outline: "none", color: "#fff", fontSize: 14 }} />
          <button onClick={() => { if (inputText.trim()) onSendChat(); setInputOpen(false); }}
            style={{ width: 34, height: 34, borderRadius: 17, border: "none", background: "linear-gradient(135deg,#7c3aed,#a78bfa)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Send size={14} />
          </button>
        </div>
      )}

      <div style={{
        position: "fixed", bottom: 0, left: 0, right: 0, maxWidth: 480, margin: "0 auto", zIndex: 1000,
        padding: "8px 12px 14px", background: "linear-gradient(to top, rgba(0,0,0,0.75), transparent)",
      }}>
        {keyboardHeight === 0 && (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
            <button onClick={onSpeakerToggle} style={toolStyle}>
              {speakerActive ? <Volume2 size={20} color="#fff" /> : <VolumeX size={20} color="#fff" />}
            </button>
            <button onClick={onMicToggle} style={toolStyle}>
              {micActive ? <Mic size={20} color="#d9a6ff" /> : <MicOff size={20} color="#fff" />}
            </button>
            <button onClick={() => { setShowEmoji(!showEmoji); setInputOpen(false); }} style={toolStyle}>
              <Smile size={20} color={showEmoji ? "#d9a6ff" : "#fff"} />
            </button>
            <button onClick={() => { setInputOpen(!inputOpen); setShowEmoji(false); }} style={toolStyle}>
              <MessageCircle size={20} color={inputOpen ? "#d9a6ff" : "#fff"} />
            </button>
            {/* 🆕 GIFT in left row */}
            <button onClick={() => { setShowEmoji(false); setInputOpen(false); onHandleGift({ emoji: "🌹", name: "Rose", cost: 100 }, 1); }}
              style={{ ...toolStyle, background: "#b52b66a8" }}>
              <Gift size={20} color="#fff" />
            </button>
            {/* 🆕 4-BOX (Grip) on right -> opens Room Tools */}
            <button onClick={() => { setShowEmoji(false); setInputOpen(false); onOpenRoomTools?.(); }}
              style={{ ...toolStyle, background: "linear-gradient(135deg,#6366f1,#06b6d4)", borderColor: "#93c5fd", boxShadow: "0 0 12px rgba(56,189,248,0.6)" }}>
              <Grip size={20} color="#fff" />
            </button>
          </div>
        )}
      </div>

      {showEmoji && keyboardHeight === 0 && (
        <div style={{
          position: "fixed", bottom: 74, left: "50%", transform: "translateX(-50%)",
          width: 250, zIndex: 1100, background: "#14283efb", backdropFilter: "blur(18px)",
          border: "1px solid rgba(255,255,255,0.2)", borderRadius: 18, padding: 12,
        }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
            {EMOJIS.map(e => (
              <button key={e} onClick={() => { onSendEmoji(e); setShowEmoji(false); }}
                style={{ width: 40, height: 40, background: "rgba(255,255,255,0.08)", border: "none", borderRadius: 10, fontSize: 22 }}>{e}</button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

// ─── 5. UserProfileSheetInline (New clean sheet) ───
function UserProfileSheetInline({
  seatIndex, seat, viewerRole, isFollowing, onClose, onFollow, onUnfollow,
  onChat, onGift, onInvite, onLeaveSeat, onKick, onToggleMute, onMakeAdmin, showToast,
}: {
  seatIndex: number; seat: RoomSeat; viewerRole: "owner" | "admin" | "user";
  isFollowing: boolean;
  onClose: () => void; onFollow: () => void; onUnfollow: () => void;
  onChat: () => void; onGift: () => void; onInvite: () => void;
  onLeaveSeat: () => void; onKick: () => void; onToggleMute: () => void;
  onMakeAdmin: () => void; showToast: (m: string, t?: string, i?: string) => void;
}) {
  const occupied = !!seat.userId;
  const name = seat.username || `Seat ${seatIndex + 1}`;

  return (
    <div onClick={onClose} style={{
      position: "fixed", inset: 0, zIndex: 1950, background: "rgba(0,0,0,0.65)",
      display: "flex", alignItems: "flex-end", justifyContent: "center", maxWidth: 430, margin: "0 auto",
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        width: "100%", background: "#1e1b2e", borderTopLeftRadius: 22, borderTopRightRadius: 22,
        padding: "16px 18px 26px", color: "#fff", animation: "slideUp 0.22s ease",
      }}>
        <div style={{ width: 40, height: 4, borderRadius: 2, background: "rgba(255,255,255,0.2)", margin: "0 auto 14px" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{
            width: 58, height: 58, borderRadius: "50%", overflow: "hidden",
            border: "2px solid #ffd53c", background: "#312e81",
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 26,
          }}>
            {seat.avatar && (seat.avatar.startsWith("http") || seat.avatar.startsWith("/"))
              ? <img src={seat.avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
              : "👤"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{name}</div>
            <div style={{ fontSize: 12, color: "rgba(255,255,255,0.55)", marginTop: 2 }}>
              {occupied ? `Seat No.${seatIndex + 1} • ID: ${(seat.userId || "").slice(0, 10)}` : `Seat No.${seatIndex + 1} • Empty`}
            </div>
          </div>
          <button onClick={onClose} style={{ background: "rgba(255,255,255,0.1)", border: "none", color: "#fff", width: 32, height: 32, borderRadius: 16, fontSize: 16 }}>✕</button>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, marginTop: 18 }}>
          {occupied ? (
            <>
              <SheetBtn label={isFollowing ? "Unfollow" : "Follow"} onClick={isFollowing ? onUnfollow : onFollow} />
              <SheetBtn label="Chat" onClick={onChat} />
              <SheetBtn label="Send Gift" onClick={onGift} />
              <SheetBtn label={seat.isMuted ? "Unmute" : "Mute"} onClick={onToggleMute} />
              {viewerRole === "owner" && <SheetBtn label="Make Admin" onClick={onMakeAdmin} />}
              {(viewerRole === "owner" || viewerRole === "admin") && (
                <SheetBtn label="Remove from Mic" danger onClick={onKick} />
              )}
            </>
          ) : (
            <>
              <SheetBtn label="Invite to Seat" onClick={onInvite} />
              {viewerRole !== "user" && <SheetBtn label="Take Mic" onClick={onInvite} />}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function SheetBtn({ label, onClick, danger }: { label: string; onClick: () => void; danger?: boolean }) {
  return (
    <button onClick={onClick} style={{
      padding: "11px 10px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.12)",
      background: danger ? "rgba(239,68,68,0.15)" : "rgba(255,255,255,0.07)",
      color: danger ? "#fca5a5" : "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer",
      fontFamily: "inherit",
    }}>{label}</button>
  );
                                     }
