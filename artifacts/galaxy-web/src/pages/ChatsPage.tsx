// src/pages/ChatsPage.tsx
import React, { useState, useEffect, useMemo } from "react";
import MessageList from "../components/chat/MessageList";
import ActiveChatView from "../components/ActiveChatView";
import { UserProfile, subscribeUser } from "../lib/userService";
import { Conversation, subscribeConversations, markRead } from "../lib/chatService";
import {
  subscribeNotifications,
  Notification as AppNotification,
  markNotificationRead,
  markAllNotificationsRead,
} from "../lib/notificationService";
import { useToast } from "../lib/toastContext";
import { sendSystemMessage } from "../lib/systemChatService";

interface Props {
  user: UserProfile;
  initialChatUid?: string | null;
  onChatActive?: (active: boolean) => void;
  onNewChat?: () => void;
  onExploreRooms?: () => void;
  onInitialChatHandled?: () => void;
}

const NOTIF_CATEGORIES = [
  { key: "follower", label: "New Followers", icon: "\u{1F465}", types: ["follower", "follow_back", "friend_request"] },
  { key: "system", label: "Announcements", icon: "\u{1F4E2}", types: ["system", "achievement"] },
  { key: "gift", label: "Gifts & Rewards", icon: "\u{1F381}", types: ["gift"] },
];

export async function sendLevelUpReward(userId: string, newLevel: number, diamondsReward: number) {
  try {
    await sendSystemMessage(
      userId,
      "GALAXY_OFFICIAL",
      `🎉 **Congratulations!** 🎉\n\nYou've reached **Level ${newLevel}**!\n\n✨ **Reward:** ${diamondsReward} Diamonds ✨\n\nKeep growing! 🌟`,
    );
  } catch (err) {
    console.error(err);
  }
}

export default function ChatsPage({
  user,
  initialChatUid,
  onChatActive,
  onNewChat,
  onExploreRooms,
  onInitialChatHandled,
}: Props) {
  const bgUrl = `${import.meta.env.BASE_URL}login-bg.jpg`;

  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [conversationError, setConversationError] = useState<string | null>(null);
  const [conversationSubscriptionKey, setConversationSubscriptionKey] = useState(0);
  const [participantProfiles, setParticipantProfiles] = useState<Record<string, UserProfile>>({});
  const [active, setActive] = useState<Conversation | null>(null);
  const [showNotifHub, setShowNotifHub] = useState(false);
  const [notifTab, setNotifTab] = useState(0);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const { showToast } = useToast();

  const participantIds = useMemo(
    () =>
      Array.from(
        new Set(
          convs.flatMap((conversation) =>
            conversation.participants.filter((participantId) => participantId !== user.uid),
          ),
        ),
      ),
    [convs, user.uid],
  );
  const participantIdKey = participantIds.join("|");

  // ========== EFFECTS ==========
  useEffect(() => {
    setLoading(true);
    setConversationError(null);
    const unsub = subscribeConversations(
      user.uid,
      (c: Conversation[]) => {
        setConvs(c);
        setLoading(false);
        setConversationError(null);
      },
      (error) => {
        setLoading(false);
        setConversationError(error.message || "Unable to load conversations.");
      },
    );
    return unsub;
  }, [user.uid, conversationSubscriptionKey]);

  useEffect(() => {
    if (!participantIds.length) {
      setParticipantProfiles({});
      return;
    }
    const cleanups = participantIds.map((participantId) =>
      subscribeUser(participantId, (profile) => {
        setParticipantProfiles((current) => {
          const next = { ...current };
          if (profile) next[participantId] = profile;
          else delete next[participantId];
          return next;
        });
      }),
    );
    return () => cleanups.forEach((cleanup) => cleanup());
  }, [participantIdKey, user.uid]);

  useEffect(() => {
    if (!initialChatUid || initialChatUid === user.uid) return;
    const unsub = subscribeUser(initialChatUid, (profile) => {
      if (profile) {
        setParticipantProfiles((current) => ({ ...current, [initialChatUid]: profile }));
      }
    });
    return unsub;
  }, [initialChatUid, user.uid]);

  useEffect(() => {
    const unsub = subscribeNotifications(user.uid, setNotifications);
    return unsub;
  }, [user.uid]);

  // initialChatUid se chat kholo (existing conv ya synthetic)
  useEffect(() => {
    if (!initialChatUid || initialChatUid === user.uid) return;

    const existing = convs.find((c) => c.participants?.includes(initialChatUid));
    if (existing) {
      setActive(existing);
      markRead(existing.id, user.uid).catch(console.warn);
      onInitialChatHandled?.();
      return;
    }

    if (!loading) {
      const otherProfile = participantProfiles[initialChatUid];
      const sortedIds = [user.uid, initialChatUid].sort();
      const pendingConv = {
        id: sortedIds.join("_"),
        participants: [user.uid, initialChatUid],
        participantNames: {
          [user.uid]: user.name || "You",
          [initialChatUid]: otherProfile?.name || "User",
        },
        participantAvatars: {
          [user.uid]: user.avatar || "",
          [initialChatUid]: otherProfile?.avatar || "",
        },
        participantIsSystem: {},
        lastTime: Date.now(),
        lastSeen: {},
      } as unknown as Conversation;

      setActive(pendingConv);
      onInitialChatHandled?.();
    }
  }, [
    initialChatUid,
    convs,
    loading,
    participantProfiles,
    user.uid,
    user.name,
    user.avatar,
    onInitialChatHandled,
  ]);

  useEffect(() => {
    onChatActive?.(!!active);
  }, [active, onChatActive]);

  const formatLastSeen = (ts: number | null) => {
    if (!ts) return "";
    const diff = Date.now() - ts;
    if (diff < 60000) return "just now";
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return `${Math.floor(diff / 86400000)}d ago`;
  };

  // ========== NOTIFICATION HUB ==========
  if (showNotifHub) {
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          background: `linear-gradient(rgba(255,255,255,0.35), rgba(246,243,255,0.45)), url("${bgUrl}") center/cover no-repeat fixed`,
          backgroundColor: "#EAE6FF",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "52px 14px 12px",
            borderBottom: "1px solid rgba(255,255,255,0.6)",
            background: "rgba(255,255,255,0.65)",
            backdropFilter: "blur(12px)",
          }}
        >
          <button
            onClick={() => setShowNotifHub(false)}
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              background: "rgba(255,255,255,0.75)",
              border: "1px solid rgba(108,92,231,0.2)",
              cursor: "pointer",
              fontSize: 16,
              color: "#1B1638",
            }}
          >
            ‹
          </button>
          <h2 style={{ fontSize: 16, fontWeight: 900, flex: 1, color: "#1B1638" }}>
            Notifications
          </h2>
          <button
            onClick={() => {
              markAllNotificationsRead(user.uid);
              showToast("All marked read", "info");
            }}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: 11,
              color: "#6C5CE7",
              fontWeight: 700,
              padding: "4px 8px",
            }}
          >
            Mark All Read
          </button>
        </div>
        <div
          style={{
            display: "flex",
            gap: 0,
            borderBottom: "1px solid rgba(255,255,255,0.6)",
            padding: "0 14px",
            background: "rgba(255,255,255,0.5)",
          }}
        >
          {NOTIF_CATEGORIES.map((cat, i) => {
            const unread = notifications.filter(
              (n) => !n.read && cat.types.includes(n.type),
            ).length;
            return (
              <button
                key={cat.key}
                onClick={() => setNotifTab(i)}
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  padding: "10px 0",
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  borderBottom:
                    notifTab === i ? "2px solid #6C5CE7" : "2px solid transparent",
                  color: notifTab === i ? "#6C5CE7" : "rgba(45,35,90,0.55)",
                  fontWeight: 700,
                  fontSize: 11,
                }}
              >
                <span style={{ fontSize: 14 }}>{cat.icon}</span>
                {cat.label}
                {unread > 0 && (
                  <div
                    style={{
                      minWidth: 16,
                      height: 16,
                      borderRadius: 8,
                      background: "#ff6482",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 8,
                      fontWeight: 700,
                      padding: "0 4px",
                      color: "#fff",
                    }}
                  >
                    {unread}
                  </div>
                )}
              </button>
            );
          })}
        </div>
        <div className="page-scroll" style={{ flex: 1, padding: "8px 14px" }}>
          {(() => {
            const cat = NOTIF_CATEGORIES[notifTab];
            const catNotifs = notifications.filter((n) => cat.types.includes(n.type));
            if (!catNotifs.length)
              return (
                <div style={{ textAlign: "center", padding: "40px 20px" }}>
                  <p style={{ fontSize: 32 }}>{cat.icon}</p>
                  <p style={{ fontSize: 13, color: "rgba(45,35,90,0.55)" }}>
                    No {cat.label.toLowerCase()} yet
                  </p>
                </div>
              );
            return catNotifs.slice(0, 30).map((n) => (
              <div
                key={n.id}
                onClick={() => markNotificationRead(user.uid, n.id)}
                style={{
                  display: "flex",
                  gap: 10,
                  padding: "10px 8px",
                  borderRadius: 12,
                  marginBottom: 4,
                  cursor: "pointer",
                  background: n.read
                    ? "rgba(255,255,255,0.65)"
                    : "rgba(108,92,231,0.16)",
                  backdropFilter: "blur(8px)",
                  border: n.read
                    ? "1px solid rgba(255,255,255,0.8)"
                    : "1px solid rgba(108,92,231,0.3)",
                }}
              >
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    fontSize: 16,
                    background: "rgba(108,92,231,0.15)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {n.icon}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span style={{ fontSize: 13, fontWeight: 700, color: "#1B1638" }}>
                      {n.title}
                    </span>
                    {!n.read && (
                      <div
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 4,
                          background: "#ff6482",
                        }}
                      />
                    )}
                  </div>
                  <p style={{ fontSize: 11, color: "rgba(35,28,75,0.65)", marginTop: 2 }}>
                    {n.body}
                  </p>
                  <span style={{ fontSize: 9, color: "rgba(35,28,75,0.45)" }}>
                    {formatLastSeen(n.timestamp)}
                  </span>
                </div>
              </div>
            ));
          })()}
        </div>
      </div>
    );
  }

  // ========== ACTIVE CHAT (SHARED COMPONENT) ==========
  if (active) {
    const otherIdx = active.participants[0] === user.uid ? 1 : 0;
    const otherId = active.participants[otherIdx];
    return (
      <ActiveChatView
        user={user}
        conversation={active}
        target={{
          uid: otherId,
          name:
            active.participantNames?.[otherIdx] ||
            participantProfiles[otherId]?.name ||
            "User",
          avatar:
            active.participantAvatars?.[otherIdx] ||
            participantProfiles[otherId]?.avatar ||
            "",
        }}
        onBack={() => setActive(null)}
      />
    );
  }

  // ========== MESSAGES LIST VIEW ==========
  const sortedConvs = convs
    .filter(
      (conversation) =>
        conversation.participants?.includes(user.uid) &&
        conversation.participants.length > 1,
    )
    .sort((a, b) => (b.lastTime || 0) - (a.lastTime || 0));

  return (
    <div
      className="page-scroll messages-page"
      style={{
        background: `linear-gradient(rgba(255,255,255,0.38), rgba(246,243,255,0.48)), url("${bgUrl}") center/cover no-repeat fixed`,
        backgroundColor: "#F6F3FF",
        minHeight: "100vh",
      }}
    >
      <style>{`
        .messages-page .chat-list-page-content,
        .messages-page .chat-list-page-content > * {
          background: transparent !important;
        }
      `}</style>
      <div className="chat-list-page-content">
        <MessageList
          user={user}
          conversations={sortedConvs}
          participantProfiles={participantProfiles}
          loading={loading}
          error={conversationError}
          onRetry={() => {
            setConversationError(null);
            setLoading(true);
            setConversationSubscriptionKey((key) => key + 1);
          }}
          onSelectConversation={(conversation) => {
            setActive(conversation);
            markRead(conversation.id, user.uid).catch(console.warn);
          }}
          onNewChat={() => onNewChat?.()}
          onExploreRooms={() => onExploreRooms?.()}
        />
      </div>
    </div>
  );
}
