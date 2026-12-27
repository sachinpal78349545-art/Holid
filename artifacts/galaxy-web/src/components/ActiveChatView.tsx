// src/components/ActiveChatView.tsx
// Shared Active Chat View – resolves real conversation for new users
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  UserProfile,
  incrementStat,
  followUser,
  unfollowUser,
  subscribeUser,
  canChatSync,
  isSuperAdmin,
  sendGift,
  blockUser,
} from "../lib/userService";
import {
  Conversation,
  ChatMessage,
  subscribeMessages,
  sendMessage,
  sendImageMessage,
  sendVoiceMessage,
  addReaction,
  setTyping,
  subscribeTyping,
  markRead,
  clearChat,
  updateLastSeen,
  getOrCreateConversation,
} from "../lib/chatService";
import { sendNotification } from "../lib/notificationService";
import { useToast } from "../lib/toastContext";
import { SYSTEM_USERS } from "../lib/systemChatService";

export interface ChatTarget {
  uid: string;
  name?: string;
  avatar?: string;
}

interface ActiveChatViewProps {
  user: UserProfile;
  target: ChatTarget;
  conversation?: Conversation | null;
  onBack: () => void;
}

const REACTION_EMOJIS = ["\u2764\uFE0F", "\u{1F525}", "\u{1F602}", "\u{1F44D}", "\u{1F62E}", "\u{1F622}"];
const UNLOCK_GIFTS = [
  { emoji: "\u{1F339}", name: "Rose", cost: 20 },
  { emoji: "\u{1F381}", name: "Gift Box", cost: 10 },
  { emoji: "\u2B50", name: "Star", cost: 40 },
  { emoji: "\u{1F48E}", name: "Diamond", cost: 50 },
  { emoji: "\u{1F451}", name: "Crown", cost: 100 },
];

// Module-level set taaki page change/mount par unlocked status bana rahe
const unlockedChatIds = new Set<string>();

export default function ActiveChatView({
  user,
  target,
  conversation,
  onBack,
}: ActiveChatViewProps) {
  const bgUrl = `${import.meta.env.BASE_URL}login-bg.jpg`;
  const { showToast } = useToast();

  const otherId = target.uid;

  // Synthetic ID detection (uid1_uid2) — agar aisa hai toh real conversation resolve karo
  const syntheticId = [user.uid, otherId].sort().join("_");
  const initialRealId =
    conversation?.id && conversation.id !== syntheticId ? conversation.id : null;

  const [resolvedConvId, setResolvedConvId] = useState<string | null>(initialRealId);

  const convId = resolvedConvId || "";

  const otherIdx = conversation
    ? conversation.participants[0] === user.uid
      ? 1
      : 0
    : 0;

  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [typing, setTypingState] = useState<Record<string, boolean>>({});
  const [isRecording, setIsRecording] = useState(false);
  const [recordDuration, setRecordDuration] = useState(0);
  const [reactionMsgId, setReactionMsgId] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<ChatMessage | null>(null);
  const [swipingMsgId, setSwipingMsgId] = useState<string | null>(null);
  const [swipeX, setSwipeX] = useState(0);
  const [showMenu, setShowMenu] = useState(false);
  const [giftSending, setGiftSending] = useState(false);

  const [otherOnline, setOtherOnline] = useState<boolean | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [otherProfile, setOtherProfile] = useState<UserProfile | null>(null);
  const [chatLocked, setChatLocked] = useState(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);

  const touchStart = useRef<{ x: number; y: number; id: string } | null>(null);
  const msgEnd = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const recordTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartTime = useRef(0);

  // ========== RESOLVE REAL CONVERSATION ==========
  useEffect(() => {
    const synth = [user.uid, target.uid].sort().join("_");
    if (conversation?.id && conversation.id !== synth) {
      setResolvedConvId(conversation.id);
      return;
    }
    if (!target.uid || target.uid === user.uid) {
      setResolvedConvId(null);
      return;
    }

    let cancelled = false;
    getOrCreateConversation(user.uid, target.uid)
      .then((id) => {
        if (!cancelled) setResolvedConvId(id);
      })
      .catch((err) => {
        console.error("getOrCreateConversation failed:", err);
        if (!cancelled) showToast("Failed to open chat", "error");
      });

    return () => {
      cancelled = true;
    };
  }, [conversation?.id, target.uid, user.uid, showToast]);

  // Mute state load (convId resolve hone par)
  useEffect(() => {
    if (!convId) return;
    try {
      const map = JSON.parse(localStorage.getItem(`muted_chats_${user.uid}`) || "{}");
      setIsMuted(!!map[convId]);
    } catch {
      setIsMuted(false);
    }
  }, [convId, user.uid]);

  // ========== EFFECTS ==========
  useEffect(() => {
    if (!otherId) return;
    setIsFollowing((user.followingList || []).includes(otherId));

    const unsubPresence = subscribeUser(otherId, (u) => {
      if (u) {
        setOtherOnline(u.online ?? false);
        setOtherProfile(u);
        const isMutual = canChatSync(user, u);
        const eitherIsSuperAdmin = isSuperAdmin(user) || isSuperAdmin(u);
        const giftUnlocked = unlockedChatIds.has(convId);
        setChatLocked(!isMutual && !eitherIsSuperAdmin && !giftUnlocked);
      } else {
        setOtherOnline(false);
        setChatLocked(!isSuperAdmin(user) && !unlockedChatIds.has(convId));
      }
    });
    return unsubPresence;
  }, [otherId, convId, user.followingList]);

  useEffect(() => {
    if (!convId) return;
    const unsub1 = subscribeMessages(convId, setMsgs);
    const unsub2 = subscribeTyping(convId, setTypingState);
    markRead(convId, user.uid).catch(console.warn);
    updateLastSeen(convId, user.uid).catch(() => {});
    return () => {
      unsub1();
      unsub2();
      if (typingTimeout.current) clearTimeout(typingTimeout.current);
      if (mediaRecorder.current && mediaRecorder.current.state === "recording")
        mediaRecorder.current.stop();
      if (recordTimer.current) clearInterval(recordTimer.current);
    };
  }, [convId, user.uid]);

  useEffect(() => {
    msgEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs]);

  useEffect(() => {
    if (!convId) return;
    const interval = setInterval(
      () => updateLastSeen(convId, user.uid).catch(() => {}),
      30000,
    );
    return () => clearInterval(interval);
  }, [convId, user.uid]);

  // ========== HANDLERS ==========
  const handleSend = async () => {
    if (!input.trim() || !convId) return;
    try {
      const reply = replyingTo
        ? {
            id: replyingTo.id,
            text: replyingTo.text.slice(0, 60),
            senderName: replyingTo.senderName || "User",
          }
        : undefined;
      await sendMessage(convId, user.uid, input.trim(), "text", reply);
      setInput("");
      setReplyingTo(null);
      setTyping(convId, user.uid, false).catch(() => {});
      incrementStat(user.uid, "messagesSent").catch(console.error);
      if (otherId && !(otherId in SYSTEM_USERS) && !isMuted) {
        sendNotification(otherId, {
          type: "message",
          title: "New Message",
          body: `${user.name}: ${input.trim().slice(0, 50)}`,
          icon: "\u{1F4AC}",
          fromUid: user.uid,
          fromName: user.name,
        }).catch(console.error);
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Failed to send message";
      console.error("Send failed:", err);
      if (errMsg.toLowerCase().includes("mutual follow")) {
        showToast("🔒 Follow each other to unlock chat", "warning");
      } else {
        showToast(errMsg || "Failed to send message", "error");
      }
    }
  };

  const handleImageSend = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !convId) return;
    try {
      showToast("Uploading image...", "info", "\u{1F4F7}");
      await sendImageMessage(convId, user.uid, file);
      showToast("Image sent!", "success");
    } catch (err) {
      console.error("Image send failed:", err);
      showToast(err instanceof Error ? err.message : "Failed to send image", "error");
    }
  };

  const getSupportedMime = () => {
    const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    return (
      types.find(
        (t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t),
      ) || ""
    );
  };

  const startRecording = async () => {
    if (!convId) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = getSupportedMime();
      const mr = mime
        ? new MediaRecorder(stream, { mimeType: mime })
        : new MediaRecorder(stream);
      audioChunks.current = [];
      mr.ondataavailable = (e) => e.data.size && audioChunks.current.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunks.current, { type: mime || "audio/webm" });
        const duration = (Date.now() - recordStartTime.current) / 1000;
        if (duration > 0.5 && convId) {
          try {
            showToast("Sending voice...", "info", "\u{1F3A4}");
            await sendVoiceMessage(convId, user.uid, blob, duration);
            showToast("Voice message sent!", "success");
          } catch (err) {
            console.error("Voice send failed:", err);
            showToast(err instanceof Error ? err.message : "Failed to send voice", "error");
          }
        }
      };
      mr.start();
      mediaRecorder.current = mr;
      recordStartTime.current = Date.now();
      setIsRecording(true);
      setRecordDuration(0);
      recordTimer.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - recordStartTime.current) / 1000);
        setRecordDuration(elapsed);
        if (elapsed >= 30) stopRecording();
      }, 1000);
    } catch {
      showToast("Microphone access denied", "error");
    }
  };

  const stopRecording = () => {
    if (mediaRecorder.current && mediaRecorder.current.state === "recording")
      mediaRecorder.current.stop();
    setIsRecording(false);
    if (recordTimer.current) clearInterval(recordTimer.current);
  };

  const handleReaction = async (msgId: string, emoji: string) => {
    if (!convId) return;
    await addReaction(convId, msgId, user.uid, emoji);
    setReactionMsgId(null);
  };

  const handleTyping = (val: string) => {
    setInput(val);
    if (!convId) return;
    setTyping(convId, user.uid, true).catch(() => {});
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => {
      if (convId) setTyping(convId, user.uid, false).catch(() => {});
    }, 2000);
  };

  const handleChatGift = async (gift: (typeof UNLOCK_GIFTS)[0]) => {
    if (giftSending || !convId) return;
    setGiftSending(true);
    try {
      const ok = await sendGift(user.uid, user as UserProfile, otherId, gift.emoji, gift.cost);
      if (!ok) {
        showToast("Not enough coins!", "error");
        return;
      }
      unlockedChatIds.add(convId);
      setChatLocked(false);
      showToast(`${gift.emoji} ${gift.name} sent!`, "success");
      await sendMessage(convId, user.uid, `sent ${gift.emoji} ${gift.name}`, "system");
      sendNotification(otherId, {
        type: "gift",
        title: "Gift Received!",
        body: `${user.name} sent you ${gift.emoji} ${gift.name}`,
        icon: gift.emoji,
        fromUid: user.uid,
        fromName: user.name,
      }).catch(() => {});
    } catch (err) {
      console.error("Gift failed:", err);
      showToast(err instanceof Error ? err.message : "Gift failed", "error");
    } finally {
      setGiftSending(false);
    }
  };

  const handleSwipeStart = useCallback((e: React.TouchEvent, msgId: string) => {
    const touch = e.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY, id: msgId };
  }, []);

  const handleSwipeMove = useCallback((e: React.TouchEvent) => {
    if (!touchStart.current) return;
    const dx = e.touches[0].clientX - touchStart.current.x;
    const dy = Math.abs(e.touches[0].clientY - touchStart.current.y);
    if (dy > 30) {
      touchStart.current = null;
      setSwipingMsgId(null);
      setSwipeX(0);
      return;
    }
    if (dx > 10) {
      setSwipingMsgId(touchStart.current.id);
      setSwipeX(Math.min(dx, 80));
    }
  }, []);

  const handleSwipeEnd = useCallback(() => {
    if (swipeX > 50 && swipingMsgId) {
      const msg = msgs.find((m) => m.id === swipingMsgId);
      if (msg) setReplyingTo(msg);
    }
    setSwipingMsgId(null);
    setSwipeX(0);
    touchStart.current = null;
  }, [swipeX, swipingMsgId, msgs]);

  const handleFollow = async () => {
    if (followLoading) return;
    setFollowLoading(true);
    try {
      if (isFollowing) {
        await unfollowUser(user.uid, otherId);
        setIsFollowing(false);
        showToast("Unfollowed", "info");
      } else {
        await followUser(user.uid, otherId);
        setIsFollowing(true);
        showToast("Following!", "success", "\u2764\uFE0F");
        sendNotification(otherId, {
          type: "follower",
          title: "New Follower!",
          body: `${user.name} started following you`,
          icon: "\u{1F31F}",
          fromUid: user.uid,
          fromName: user.name,
        }).catch(console.error);
      }
    } catch {
      showToast("Action failed", "error");
    } finally {
      setFollowLoading(false);
    }
  };

  const toggleMuteChat = () => {
    if (!convId) return;
    const next = !isMuted;
    setIsMuted(next);
    try {
      const map = JSON.parse(localStorage.getItem(`muted_chats_${user.uid}`) || "{}");
      map[convId] = next;
      localStorage.setItem(`muted_chats_${user.uid}`, JSON.stringify(map));
    } catch {}
    showToast(next ? "Chat muted 🔕" : "Chat unmuted 🔔", "info");
    setShowMenu(false);
  };

  const handleDeleteChat = async () => {
    if (!convId) {
      setShowMenu(false);
      onBack();
      return;
    }
    try {
      await clearChat(convId);
      showToast("Chat deleted", "info");
    } catch {
      showToast("Failed to delete chat", "error");
    }
    setShowMenu(false);
    onBack();
  };

  const handleBlockUser = async () => {
    try {
      await blockUser(user.uid, otherId);
      showToast("User blocked", "info");
    } catch {
      showToast("Block failed", "error");
    }
    setShowMenu(false);
    onBack();
  };

  // ========== DERIVED ==========
  const otherTyping = Object.entries(typing).some(([k, v]) => k !== user.uid && v);
  const otherIsSuperAdmin = otherProfile ? isSuperAdmin(otherProfile) : false;
  const selfIsSuperAdmin = isSuperAdmin(user);
  const statusText = otherTyping ? "typing..." : otherOnline ? "● Online" : "○ Offline";
  const statusColor = otherTyping
    ? "#6C5CE7"
    : otherOnline
      ? "#00a859"
      : "rgba(45,35,90,0.55)";

  const isSystemConv =
    (conversation?.participantIsSystem?.[otherIdx] ?? false) ||
    otherId in SYSTEM_USERS;

  const avatarSrc =
    otherProfile?.avatar ||
    conversation?.participantAvatars?.[otherIdx] ||
    target.avatar ||
    "";
  const displayName =
    otherProfile?.name ||
    conversation?.participantNames?.[otherIdx] ||
    target.name ||
    "User";

  const getStatusIcon = (s?: string) =>
    s === "seen" ? "\u2714\u2714" : s === "delivered" ? "\u2714\u2714" : s === "sent" ? "\u2714" : "";
  const getStatusColor = (s?: string) =>
    s === "seen"
      ? "#00bfff"
      : s === "delivered"
        ? "rgba(255,255,255,0.85)"
        : "rgba(255,255,255,0.65)";
  const formatMessageTime = (ts: number) =>
    new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  // Jab tak real convId resolve na ho, loading dikhao
  if (!convId) {
    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 2000,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: `linear-gradient(rgba(255,255,255,0.12), rgba(255,255,255,0.22)), url("${bgUrl}") center/cover no-repeat fixed`,
          backgroundColor: "#EAE6FF",
          color: "#1B1638",
          fontSize: 13,
          fontWeight: 700,
          maxWidth: 430,
          margin: "0 auto",
        }}
      >
        Opening chat...
      </div>
    );
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2000,
        display: "flex",
        flexDirection: "column",
        background: `linear-gradient(rgba(255,255,255,0.12), rgba(255,255,255,0.22)), url("${bgUrl}") center/cover no-repeat fixed`,
        backgroundColor: "#EAE6FF",
        maxWidth: 430,
        margin: "0 auto",
      }}
    >
      <style>{`
        .chat-light-input::placeholder { color: rgba(35,28,75,0.55) !important; }
      `}</style>

      {/* HEADER */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "10px 12px",
          borderBottom: "1px solid rgba(255,255,255,0.7)",
          background: "rgba(255,255,255,0.72)",
          backdropFilter: "blur(14px)",
          paddingTop: "env(safe-area-inset-top, 12px)",
          position: "relative",
        }}
      >
        <button
          onClick={() => {
            setReplyingTo(null);
            setShowMenu(false);
            onBack();
          }}
          aria-label="Back"
          style={{
            width: 40,
            height: 40,
            borderRadius: 14,
            background: "rgba(255,255,255,0.9)",
            border: "1px solid rgba(108,92,231,0.22)",
            boxShadow: "0 2px 8px rgba(35,20,80,0.08)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#1B1638",
            flexShrink: 0,
            padding: 0,
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        {/* DP */}
        <div style={{ position: "relative", width: 44, height: 44, flexShrink: 0 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: otherIsSuperAdmin ? "rgba(255,215,0,0.2)" : "#6C5CE7",
              border: otherIsSuperAdmin ? "2px solid rgba(255,215,0,0.8)" : "2px solid #fff",
              boxShadow: "0 2px 8px rgba(108,92,231,0.25)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              fontSize: 18,
              fontWeight: 800,
              color: "#fff",
            }}
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            ) : (
              displayName.charAt(0).toUpperCase()
            )}
          </div>
          {otherIsSuperAdmin && (
            <img
              src={`${import.meta.env.BASE_URL}assets/official/official_frame_new.png`}
              alt=""
              style={{
                position: "absolute",
                top: -5,
                left: -5,
                width: 54,
                height: 54,
                pointerEvents: "none",
              }}
            />
          )}
          <span
            style={{
              position: "absolute",
              bottom: 0,
              right: 0,
              width: 11,
              height: 11,
              borderRadius: "50%",
              background: otherOnline ? "#00e676" : "#b8b3d4",
              border: "2px solid #fff",
              boxSizing: "border-box",
            }}
          />
        </div>

        {/* Name + Status */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <p
            style={{
              fontWeight: 800,
              fontSize: 15,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              color: "#1B1638",
              margin: 0,
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            {displayName}
            {isMuted && <span style={{ fontSize: 11 }}>🔕</span>}
          </p>
          <p style={{ fontSize: 11, color: statusColor, margin: "2px 0 0" }}>{statusText}</p>
        </div>

        {/* 3-Dot Menu */}
        <button
          onClick={() => setShowMenu((v) => !v)}
          aria-label="Chat options"
          style={{
            width: 40,
            height: 40,
            borderRadius: 14,
            background: "rgba(255,255,255,0.9)",
            border: "1px solid rgba(108,92,231,0.22)",
            boxShadow: "0 2px 8px rgba(35,20,80,0.08)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#1B1638",
            flexShrink: 0,
            padding: 0,
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
            <circle cx="12" cy="5" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="12" cy="19" r="2" />
          </svg>
        </button>

        {showMenu && (
          <>
            <div
              onClick={() => setShowMenu(false)}
              style={{ position: "fixed", inset: 0, zIndex: 10 }}
            />
            <div
              style={{
                position: "absolute",
                top: "calc(100% + 4px)",
                right: 12,
                zIndex: 20,
                minWidth: 168,
                borderRadius: 16,
                background: "rgba(255,255,255,0.96)",
                backdropFilter: "blur(16px)",
                border: "1px solid rgba(108,92,231,0.2)",
                boxShadow: "0 12px 32px rgba(35,20,80,0.18)",
                padding: 6,
                display: "flex",
                flexDirection: "column",
                gap: 2,
              }}
            >
              <button
                onClick={toggleMuteChat}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#1B1638",
                  textAlign: "left",
                }}
              >
                <span>{isMuted ? "🔔" : "🔕"}</span>
                {isMuted ? "Unmute Chat" : "Mute Chat"}
              </button>
              <button
                onClick={handleDeleteChat}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#D63031",
                  textAlign: "left",
                }}
              >
                <span>🗑️</span> Delete Chat
              </button>
              <button
                onClick={handleBlockUser}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 10,
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#D63031",
                  textAlign: "left",
                }}
              >
                <span>🚫</span> Block User
              </button>
            </div>
          </>
        )}
      </div>

      {/* MESSAGES */}
      <div style={{ flex: 1, overflowY: "auto", padding: "12px 14px 80px" }}>
        {msgs.map((msg) => {
          const isSelf = msg.senderId === user.uid;
          const isRewardMsg = msg.type === "reward" && Boolean(msg.reward);
          const isSystemMsg = msg.type === "system" || isRewardMsg;

          if (isSystemMsg) {
            const reward = msg.reward;
            return (
              <div
                key={msg.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "flex-start",
                  marginBottom: 12,
                }}
              >
                <div
                  style={{
                    maxWidth: reward ? 310 : "75%",
                    padding: reward ? 10 : "8px 12px",
                    borderRadius: "18px 18px 18px 4px",
                    background: reward
                      ? "linear-gradient(145deg, rgba(108,92,231,0.2), rgba(255,255,255,0.9))"
                      : "rgba(255,255,255,0.78)",
                    backdropFilter: "blur(10px)",
                    border: reward
                      ? "1px solid rgba(108,92,231,0.35)"
                      : "1px solid rgba(255,255,255,0.9)",
                    boxShadow: "0 4px 16px rgba(35,20,80,0.08)",
                  }}
                >
                  {reward ? (
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                        <div
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 12,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            overflow: "hidden",
                            background: "rgba(108,92,231,0.12)",
                            fontSize: 22,
                          }}
                        >
                          {reward.imageUrl ? (
                            <img
                              src={reward.imageUrl}
                              alt=""
                              style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                          ) : (
                            reward.emoji || "🎁"
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <p
                            style={{
                              margin: 0,
                              fontSize: 10,
                              color: "#6C5CE7",
                              fontWeight: 800,
                              textTransform: "uppercase",
                              letterSpacing: "0.08em",
                            }}
                          >
                            Reward received
                          </p>
                          <p
                            style={{
                              margin: "3px 0 0",
                              fontSize: 14,
                              color: "#1B1638",
                              fontWeight: 800,
                              lineHeight: 1.2,
                            }}
                          >
                            {reward.title}
                          </p>
                        </div>
                      </div>
                      {reward.amount && (
                        <p style={{ margin: "0 0 8px", fontSize: 20, color: "#6C5CE7", fontWeight: 900 }}>
                          💎 {reward.amount.toLocaleString()}
                        </p>
                      )}
                      {reward.imageUrl && (
                        <img
                          src={reward.imageUrl}
                          alt={reward.title}
                          style={{
                            display: "block",
                            width: "100%",
                            maxHeight: 190,
                            objectFit: "contain",
                            borderRadius: 10,
                            background: "rgba(0,0,0,0.05)",
                            marginBottom: 8,
                          }}
                        />
                      )}
                      {reward.description && (
                        <p style={{ margin: 0, fontSize: 11, color: "rgba(35,28,75,0.72)", lineHeight: 1.45 }}>
                          {reward.description}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span style={{ fontSize: 13, color: "#1B1638", whiteSpace: "pre-wrap" }}>
                      {msg.text}
                    </span>
                  )}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      justifyContent: "flex-end",
                      marginTop: 4,
                      fontSize: 9,
                      color: "rgba(35,28,75,0.5)",
                    }}
                  >
                    <span>{formatMessageTime(msg.timestamp)}</span>
                  </div>
                </div>
              </div>
            );
          }

          const senderIsSuperAdmin = isSelf ? selfIsSuperAdmin : otherIsSuperAdmin;
          const reactions = msg.reactions ? Object.values(msg.reactions) : [];
          const isBeingSwiped = swipingMsgId === msg.id;

          return (
            <div
              key={msg.id}
              onTouchStart={(e) => handleSwipeStart(e, msg.id)}
              onTouchMove={handleSwipeMove}
              onTouchEnd={handleSwipeEnd}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: isSelf ? "flex-end" : "flex-start",
                marginBottom: 12,
                transform: isBeingSwiped
                  ? `translateX(${isSelf ? -swipeX : swipeX}px)`
                  : undefined,
                transition: isBeingSwiped ? "none" : "transform 0.2s",
                position: "relative",
              }}
            >
              {isBeingSwiped && swipeX > 20 && (
                <div
                  style={{
                    position: "absolute",
                    [isSelf ? "right" : "left"]: isSelf ? "auto" : -30,
                    top: "50%",
                    transform: "translateY(-50%)",
                    fontSize: 16,
                    color: "#6C5CE7",
                    opacity: Math.min(swipeX / 60, 1),
                  }}
                >
                  ↩️
                </div>
              )}
              {msg.replyTo && (
                <div
                  style={{
                    fontSize: 10,
                    color: "rgba(35,28,75,0.75)",
                    padding: "4px 10px",
                    marginBottom: 4,
                    borderLeft: "2px solid #6C5CE7",
                    background: "rgba(255,255,255,0.75)",
                    borderRadius: "0 8px 8px 0",
                    maxWidth: "70%",
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: 9, color: "#6C5CE7" }}>
                    {msg.replyTo.senderName}
                  </span>
                  <p style={{ margin: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {msg.replyTo.text}
                  </p>
                </div>
              )}
              <div
                onDoubleClick={() => setReactionMsgId(reactionMsgId === msg.id ? null : msg.id)}
                style={{
                  maxWidth: "75%",
                  padding: msg.type === "image" ? 4 : "8px 12px",
                  borderRadius: isSelf ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  background: isSelf
                    ? "linear-gradient(135deg, #6C5CE7, #8B7CF6)"
                    : "rgba(255,255,255,0.78)",
                  backdropFilter: !isSelf ? "blur(10px)" : "none",
                  border: !isSelf && !senderIsSuperAdmin ? "1px solid rgba(255,255,255,0.9)" : "none",
                  boxShadow: isSelf
                    ? "0 3px 10px rgba(108,92,231,0.28)"
                    : "0 4px 14px rgba(35,20,80,0.08)",
                }}
              >
                {msg.type === "image" && msg.imageUrl ? (
                  <img
                    src={msg.imageUrl}
                    alt=""
                    style={{
                      width: "100%",
                      maxWidth: 240,
                      minWidth: 120,
                      borderRadius: 12,
                      objectFit: "cover",
                      maxHeight: 280,
                    }}
                  />
                ) : msg.type === "voice" && msg.voiceUrl ? (
                  <VoicePlayer url={msg.voiceUrl} duration={msg.voiceDuration || 0} isSelf={isSelf} />
                ) : (
                  <span style={{ fontSize: 13, color: isSelf ? "#fff" : "#1B1638" }}>
                    {msg.text}
                  </span>
                )}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    justifyContent: "flex-end",
                    marginTop: 4,
                    fontSize: 9,
                    color: isSelf ? "rgba(255,255,255,0.75)" : "rgba(35,28,75,0.5)",
                  }}
                >
                  <span>{formatMessageTime(msg.timestamp)}</span>
                  {isSelf && (
                    <span style={{ color: getStatusColor(msg.status) }}>
                      {getStatusIcon(msg.status)}
                    </span>
                  )}
                </div>
              </div>
              {reactions.length > 0 && (
                <div style={{ display: "flex", gap: 4, marginTop: 2, paddingLeft: 4 }}>
                  {reactions.map((r, i) => (
                    <span
                      key={i}
                      style={{
                        fontSize: 12,
                        background: "rgba(255,255,255,0.8)",
                        borderRadius: 10,
                        padding: "1px 5px",
                        border: "1px solid rgba(108,92,231,0.2)",
                      }}
                    >
                      {r}
                    </span>
                  ))}
                </div>
              )}
              {reactionMsgId === msg.id && (
                <div
                  style={{
                    display: "flex",
                    gap: 6,
                    marginTop: 6,
                    padding: "4px 8px",
                    background: "rgba(255,255,255,0.95)",
                    borderRadius: 20,
                    border: "1px solid rgba(108,92,231,0.3)",
                  }}
                >
                  {REACTION_EMOJIS.map((e) => (
                    <button
                      key={e}
                      onClick={() => handleReaction(msg.id, e)}
                      style={{ background: "none", border: "none", fontSize: 18, padding: 2, cursor: "pointer" }}
                    >
                      {e}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setReplyingTo(msg);
                      setReactionMsgId(null);
                    }}
                    style={{ background: "none", border: "none", fontSize: 14, padding: 2, cursor: "pointer", color: "#6C5CE7" }}
                  >
                    ↩️
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {otherTyping && (
          <div style={{ display: "flex", alignItems: "center", gap: 4, marginBottom: 10, paddingLeft: 4 }}>
            <div
              style={{
                background: "rgba(255,255,255,0.78)",
                backdropFilter: "blur(8px)",
                border: "1px solid rgba(255,255,255,0.9)",
                borderRadius: "18px 18px 18px 4px",
                padding: "8px 14px",
                display: "flex",
                gap: 4,
              }}
            >
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    background: "#6C5CE7",
                    animation: `typingDot 1s ease-in-out ${i * 0.2}s infinite`,
                  }}
                />
              ))}
            </div>
          </div>
        )}
        <div ref={msgEnd} />
      </div>

      {/* CHAT LOCKED BAR */}
      {chatLocked && !isSystemConv && (
        <div
          style={{
            padding: "12px 14px",
            textAlign: "center",
            background: "rgba(255,255,255,0.72)",
            backdropFilter: "blur(12px)",
            borderTop: "1px solid rgba(255,255,255,0.9)",
          }}
        >
          <p style={{ fontSize: 11, color: "rgba(35,28,75,0.7)" }}>
            🔒 Send a gift or follow to unlock chat
          </p>
          <div style={{ display: "flex", gap: 6, justifyContent: "center", marginTop: 8 }}>
            {UNLOCK_GIFTS.slice(0, 3).map((g) => {
              const canAfford = user.coins >= g.cost;
              return (
                <button
                  key={g.name}
                  disabled={!canAfford || giftSending}
                  onClick={() => handleChatGift(g)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "6px 12px",
                    borderRadius: 20,
                    background: canAfford ? "rgba(108,92,231,0.14)" : "rgba(0,0,0,0.04)",
                    border: canAfford
                      ? "1px solid rgba(108,92,231,0.35)"
                      : "1px solid rgba(0,0,0,0.08)",
                    cursor: canAfford ? "pointer" : "not-allowed",
                    opacity: canAfford ? 1 : 0.4,
                    fontSize: 11,
                  }}
                >
                  <span>{g.emoji}</span>
                  <span style={{ color: "#6C5CE7", fontWeight: 700 }}>{g.cost}</span>
                </button>
              );
            })}
            {!isFollowing && (
              <button
                onClick={handleFollow}
                disabled={followLoading}
                style={{
                  padding: "6px 14px",
                  borderRadius: 20,
                  fontSize: 11,
                  background: "linear-gradient(135deg, #6C5CE7, #8B7CF6)",
                  border: "none",
                  color: "#fff",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                {followLoading ? "..." : "Follow"}
              </button>
            )}
          </div>
        </div>
      )}

      {replyingTo && (
        <div
          style={{
            padding: "8px 14px",
            borderTop: "1px solid rgba(255,255,255,0.8)",
            background: "rgba(255,255,255,0.72)",
            backdropFilter: "blur(10px)",
            display: "flex",
            alignItems: "center",
            gap: 8,
          }}
        >
          <div style={{ flex: 1, borderLeft: "3px solid #6C5CE7", paddingLeft: 10, overflow: "hidden" }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#6C5CE7" }}>
              {replyingTo.senderName || "User"}
            </span>
            <p
              style={{
                fontSize: 12,
                color: "rgba(35,28,75,0.65)",
                margin: 0,
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {replyingTo.type === "voice"
                ? "🎤 Voice message"
                : replyingTo.type === "image"
                  ? "📷 Photo"
                  : replyingTo.text}
            </p>
          </div>
          <button
            onClick={() => setReplyingTo(null)}
            style={{ background: "none", border: "none", fontSize: 16, cursor: "pointer", color: "rgba(35,28,75,0.6)" }}
          >
            ✕
          </button>
        </div>
      )}

      {/* BOTTOM BAR */}
      <div
        style={{
          display: "flex",
          gap: 8,
          padding: "10px 12px",
          alignItems: "center",
          borderTop: "1px solid rgba(255,255,255,0.8)",
          background: "rgba(255,255,255,0.68)",
          backdropFilter: "blur(14px)",
          flexShrink: 0,
          paddingBottom: "max(env(safe-area-inset-bottom, 10px), 10px)",
        }}
      >
        {!isSystemConv && (
          <button
            onClick={() => fileRef.current?.click()}
            style={{
              width: 36,
              height: 36,
              borderRadius: 18,
              background: "rgba(255,255,255,0.85)",
              border: "1px solid rgba(108,92,231,0.25)",
              cursor: "pointer",
              fontSize: 18,
              color: "#6C5CE7",
              flexShrink: 0,
            }}
          >
            +
          </button>
        )}
        <input ref={fileRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleImageSend} />

        {isRecording ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "8px 14px",
              background: "rgba(255,100,130,0.14)",
              borderRadius: 22,
              border: "1px solid rgba(255,100,130,0.4)",
            }}
          >
            <div style={{ width: 8, height: 8, borderRadius: 4, background: "#ff6482", animation: "pulse-glow 1s infinite" }} />
            <span style={{ fontSize: 13, color: "#e03e60", fontWeight: 700, flex: 1 }}>
              {formatDuration(recordDuration)} / 0:30
            </span>
            <button
              onClick={stopRecording}
              style={{
                background: "rgba(255,100,130,0.22)",
                border: "none",
                borderRadius: 20,
                padding: "6px 14px",
                cursor: "pointer",
                fontSize: 12,
                fontWeight: 700,
                color: "#e03e60",
              }}
            >
              ⏹ Send
            </button>
          </div>
        ) : (
          <>
            <input
              className="input-field chat-light-input"
              style={{
                flex: 1,
                borderRadius: 22,
                padding: "10px 14px",
                fontSize: 13,
                background: "rgba(255,255,255,0.92)",
                border: "1px solid rgba(108,92,231,0.25)",
                color: "#1B1638",
                outline: "none",
              }}
              placeholder={isSystemConv ? "Can't send messages to system account" : "Type a message..."}
              value={input}
              onChange={(e) => handleTyping(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !isSystemConv && !chatLocked) handleSend();
              }}
              disabled={isSystemConv}
            />
            {input.trim() && !isSystemConv ? (
              <button
                onClick={() => {
                  if (!chatLocked) handleSend();
                  else showToast("Unlock chat first", "warning");
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: "linear-gradient(135deg, #6C5CE7, #8B7CF6)",
                  border: "none",
                  color: "#fff",
                  fontSize: 16,
                  cursor: "pointer",
                  boxShadow: "0 2px 10px rgba(108,92,231,0.35)",
                  flexShrink: 0,
                }}
              >
                ➤
              </button>
            ) : (
              !isSystemConv && (
                <button
                  onClick={() => {
                    if (!chatLocked) startRecording();
                    else showToast("Unlock chat first", "warning");
                  }}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: "rgba(255,255,255,0.85)",
                    border: "1px solid rgba(108,92,231,0.3)",
                    fontSize: 18,
                    cursor: "pointer",
                    color: "#6C5CE7",
                    flexShrink: 0,
                  }}
                >
                  🎤
                </button>
              )
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ========== VOICE PLAYER ==========
function VoicePlayer({ url, duration, isSelf }: { url: string; duration: number; isSelf: boolean }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const bars = useRef(Array.from({ length: 20 }, () => 0.2 + Math.random() * 0.8));

  const toggle = () => {
    if (!audioRef.current) {
      audioRef.current = new Audio(url);
      audioRef.current.ontimeupdate = () => {
        if (audioRef.current)
          setProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
      };
      audioRef.current.onended = () => {
        setPlaying(false);
        setProgress(0);
      };
    }
    playing ? audioRef.current.pause() : audioRef.current.play();
    setPlaying(!playing);
  };

  useEffect(() => () => audioRef.current?.pause(), []);

  const activeIdx = Math.floor((progress / 100) * bars.current.length);

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0", minWidth: 140 }}>
      <button
        onClick={toggle}
        style={{
          width: 28,
          height: 28,
          borderRadius: 14,
          border: "none",
          cursor: "pointer",
          background: isSelf ? "rgba(255,255,255,0.25)" : "rgba(108,92,231,0.18)",
          color: isSelf ? "#fff" : "#6C5CE7",
          fontSize: 12,
        }}
      >
        {playing ? "⏸" : "▶"}
      </button>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 2, height: 20 }}>
          {bars.current.map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${h * 100}%`,
                borderRadius: 1,
                background:
                  i <= activeIdx
                    ? isSelf
                      ? "rgba(255,255,255,0.85)"
                      : "#6C5CE7"
                    : isSelf
                      ? "rgba(255,255,255,0.3)"
                      : "rgba(108,92,231,0.25)",
              }}
            />
          ))}
        </div>
        <span
          style={{
            fontSize: 9,
            color: isSelf ? "rgba(255,255,255,0.7)" : "rgba(35,28,75,0.55)",
          }}
        >
          {formatDuration(Math.round(duration))}
        </span>
      </div>
    </div>
  );
}

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
