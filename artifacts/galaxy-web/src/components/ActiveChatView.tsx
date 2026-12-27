// src/components/ActiveChatView.tsx
// Shared Active Chat View – Chat tab + Room MiniProfile dono jagah use hoga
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

const REACTION_EMOJIS = ["❤️", "🔥", "😂", "👍", "😮", "😢"];
const UNLOCK_GIFTS = [
  { emoji: "🌹", name: "Rose", cost: 20 },
  { emoji: "🎁", name: "Gift Box", cost: 10 },
  { emoji: "⭐", name: "Star", cost: 40 },
];

export default function ActiveChatView({
  user,
  target,
  conversation,
  onBack,
}: ActiveChatViewProps) {
  const bgUrl = `${import.meta.env.BASE_URL}login-bg.jpg`;
  const { showToast } = useToast();

  const convId =
    conversation?.id || [user.uid, target.uid].sort().join("_");

  const [otherProfile, setOtherProfile] = useState<UserProfile | null>(null);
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
  const [chatLocked, setChatLocked] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => {
    try {
      const map = JSON.parse(localStorage.getItem(`muted_chats_${user.uid}`) || "{}");
      return !!map[convId];
    } catch {
      return false;
    }
  });

  const unlockedRef = useRef<Set<string>>(new Set());
  const msgEnd = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const typingTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaRecorder = useRef<MediaRecorder | null>(null);
  const audioChunks = useRef<Blob[]>([]);
  const recordTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const recordStartTime = useRef(0);
  const touchStart = useRef<{ x: number; y: number; id: string } | null>(null);

  // Presence + profile + lock
  useEffect(() => {
    if (!target.uid) return;
    setIsFollowing((user.followingList || []).includes(target.uid));

    const unsub = subscribeUser(target.uid, (u) => {
      if (u) {
        setOtherProfile(u);
        const isMutual = canChatSync(user, u);
        const eitherIsSuperAdmin = isSuperAdmin(user) || isSuperAdmin(u);
        const giftUnlocked = unlockedRef.current.has(convId);
        setChatLocked(!isMutual && !eitherIsSuperAdmin && !giftUnlocked);
      } else {
        setChatLocked(!isSuperAdmin(user) && !unlockedRef.current.has(convId));
      }
    });
    return unsub;
  }, [target.uid, user.followingList, convId]);

  // Messages + typing
  useEffect(() => {
    if (!convId) return;
    const unsub1 = subscribeMessages(convId, setMsgs);
    const unsub2 = subscribeTyping(convId, setTypingState);
    markRead(convId, user.uid).catch(() => {});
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
    const interval = setInterval(() => updateLastSeen(convId, user.uid).catch(() => {}), 30000);
    return () => clearInterval(interval);
  }, [convId, user.uid]);

  const handleSend = async () => {
    if (!input.trim()) return;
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
      setTyping(convId, user.uid, false);
      incrementStat(user.uid, "messagesSent").catch(() => {});
      if (!(target.uid in SYSTEM_USERS) && !muted) {
        sendNotification(target.uid, {
          type: "message",
          title: "New Message",
          body: `${user.name}: ${input.trim().slice(0, 50)}`,
          icon: "💬",
          fromUid: user.uid,
          fromName: user.name,
        }).catch(() => {});
      }
    } catch {
      showToast("Failed to send message", "error");
    }
  };

  const handleImageSend = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      showToast("Uploading image...", "info", "📷");
      await sendImageMessage(convId, user.uid, file);
      showToast("Image sent!", "success");
    } catch {
      showToast("Failed to send image", "error");
    }
  };

  const getSupportedMime = () => {
    const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    return (
      types.find(
        (t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)
      ) || ""
    );
  };

  const startRecording = async () => {
    if (chatLocked) {
      showToast("Unlock chat first", "warning");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = getSupportedMime();
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      audioChunks.current = [];
      mr.ondataavailable = (e) => e.data.size && audioChunks.current.push(e.data);
      mr.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunks.current, { type: mime || "audio/webm" });
        const duration = (Date.now() - recordStartTime.current) / 1000;
        if (duration > 0.5) {
          showToast("Sending voice...", "info", "🎤");
          await sendVoiceMessage(convId, user.uid, blob, duration);
          showToast("Voice message sent!", "success");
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

  const handleTyping = (val: string) => {
    setInput(val);
    setTyping(convId, user.uid, true);
    if (typingTimeout.current) clearTimeout(typingTimeout.current);
    typingTimeout.current = setTimeout(() => setTyping(convId, user.uid, false), 2000);
  };

  const handleReaction = async (msgId: string, emoji: string) => {
    await addReaction(convId, msgId, user.uid, emoji);
    setReactionMsgId(null);
  };

  const handleFollow = async () => {
    if (followLoading) return;
    setFollowLoading(true);
    try {
      if (isFollowing) {
        await unfollowUser(user.uid, target.uid);
        setIsFollowing(false);
        showToast("Unfollowed", "info");
      } else {
        await followUser(user.uid, target.uid);
        setIsFollowing(true);
        showToast("Following!", "success", "❤️");
      }
    } catch {
      showToast("Action failed", "error");
    } finally {
      setFollowLoading(false);
    }
  };

  const handleGiftUnlock = async (gift: (typeof UNLOCK_GIFTS)[0]) => {
    if (giftSending) return;
    setGiftSending(true);
    try {
      const ok = await sendGift(user.uid, user, target.uid, gift.emoji, gift.cost);
      if (!ok) {
        showToast("Not enough coins!", "error");
        setGiftSending(false);
        return;
      }
      unlockedRef.current.add(convId);
      setChatLocked(false);
      showToast(`${gift.emoji} ${gift.name} sent!`, "success");
      await sendMessage(convId, user.uid, `sent ${gift.emoji} ${gift.name}`, "system");
    } catch {
      showToast("Gift failed", "error");
    } finally {
      setGiftSending(false);
    }
  };

  const handleSwipeStart = useCallback((e: React.TouchEvent, msgId: string) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY, id: msgId };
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

  const toggleMuteChat = () => {
    const next = !muted;
    setMuted(next);
    try {
      const map = JSON.parse(localStorage.getItem(`muted_chats_${user.uid}`) || "{}");
      map[convId] = next;
      localStorage.setItem(`muted_chats_${user.uid}`, JSON.stringify(map));
    } catch {}
    showToast(next ? "Chat muted 🔕" : "Chat unmuted 🔔", "info");
    setShowMenu(false);
  };

  const handleDeleteChat = async () => {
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
      await blockUser(user.uid, target.uid);
      showToast("User blocked", "info");
    } catch {
      showToast("Block failed", "error");
    }
    setShowMenu(false);
    onBack();
  };

  const otherIdx = conversation
    ? conversation.participants[0] === user.uid
      ? 1
      : 0
    : 0;
  const otherIsSuperAdmin = otherProfile ? isSuperAdmin(otherProfile) : false;
  const otherOnline = otherProfile?.online ?? false;
  const otherTyping = Object.entries(typing).some(([k, v]) => k !== user.uid && v);
  const statusText = otherTyping ? "typing..." : otherOnline ? "● Online" : "○ Offline";
  const statusColor = otherTyping ? "#6C5CE7" : otherOnline ? "#00a859" : "rgba(45,35,90,0.55)";
  const isSystemConv =
    conversation?.participantIsSystem?.[target.uid] || target.uid in SYSTEM_USERS;

  const displayName =
    otherProfile?.name ||
    conversation?.participantNames?.[otherIdx] ||
    target.name ||
    "User";
  const avatarSrc =
    otherProfile?.avatar ||
    conversation?.participantAvatars?.[otherIdx] ||
    target.avatar ||
    "";

  const getStatusIcon = (s?: string) =>
    s === "seen" ? "✔✔" : s === "delivered" ? "✔✔" : s === "sent" ? "✔" : "";
  const getStatusColor = (s?: string) =>
    s === "seen"
      ? "#00bfff"
      : s === "delivered"
        ? "rgba(255,255,255,0.85)"
        : "rgba(255,255,255,0.65)";
  const formatMessageTime = (ts: number) =>
    new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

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
        .active-chat-input::placeholder { color: rgba(35,28,75,0.55) !important; }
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
          onClick={onBack}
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
              background: otherIsSuperAdmin ? "rgba(255,215,0,0.2)" : "#C2185B",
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

        {/* Name + Status (No last seen) */}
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
            {muted && <span style={{ fontSize: 11 }}>🔕</span>}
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
                <span>{muted ? "🔔" : "🔕"}</span>
                {muted ? "Unmute Chat" : "Mute Chat"}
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
          const isSystemMsg = msg.type === "system";

          if (isSystemMsg) {
            return (
              <div key={msg.id} style={{ display: "flex", marginBottom: 12 }}>
                <div
                  style={{
                    padding: "8px 12px",
                    borderRadius: "18px 18px 18px 4px",
                    background: "rgba(255,255,255,0.78)",
                    border: "1px solid rgba(255,255,255,0.9)",
                    fontSize: 12,
                    color: "#1B1638",
                  }}
                >
                  {msg.text}
                </div>
              </div>
            );
          }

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
                style={{
                  maxWidth: "75%",
                  padding: msg.type === "image" ? 4 : "8px 12px",
                  borderRadius: isSelf ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                  background: isSelf
                    ? "linear-gradient(135deg, #6C5CE7, #8B7CF6)"
                    : "rgba(255,255,255,0.78)",
                  backdropFilter: !isSelf ? "blur(10px)" : "none",
                  border: !isSelf ? "1px solid rgba(255,255,255,0.9)" : "none",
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
          <div style={{ display: "flex", marginBottom: 10 }}>
            <div
              style={{
                background: "rgba(255,255,255,0.78)",
                borderRadius: "18px 18px 18px 4px",
                padding: "8px 14px",
                fontSize: 12,
                color: "#6C5CE7",
              }}
            >
              typing...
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
            {UNLOCK_GIFTS.map((g) => {
              const canAfford = user.coins >= g.cost;
              return (
                <button
                  key={g.name}
                  disabled={!canAfford || giftSending}
                  onClick={() => handleGiftUnlock(g)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    padding: "6px 12px",
                    borderRadius: 20,
                    background: canAfford ? "rgba(108,92,231,0.14)" : "rgba(0,0,0,0.04)",
                    border: canAfford ? "1px solid rgba(108,92,231,0.35)" : "1px solid rgba(0,0,0,0.08)",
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
            <p style={{ fontSize: 12, color: "rgba(35,28,75,0.65)", margin: 0, overflow: "hidden", textOverflow: "ellipsis" }}>
              {replyingTo.text}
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
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          style={{ display: "none" }}
          onChange={handleImageSend}
        />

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
            <div style={{ width: 8, height: 8, borderRadius: 4, background: "#ff6482" }} />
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
              className="active-chat-input"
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
              placeholder={isSystemConv ? "Can't send to system account" : "Type a message..."}
              value={input}
              onChange={(e) => handleTyping(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !chatLocked && !isSystemConv) handleSend();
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
                  onClick={startRecording}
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
