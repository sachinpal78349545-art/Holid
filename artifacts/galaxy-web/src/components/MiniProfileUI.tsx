// src/components/MiniProfileUI.tsx
// Mini Profile Bottom Sheet – Portal + inline styles (robust)
import React, { useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";

export interface MiniProfileUser {
  id: string;
  name: string;
  avatar: string;
  age?: number;
  gender?: string;
  level?: number;
  role?: string;
  followersCount?: number;
  isFollowing?: boolean;
}

export interface MiniProfileUIProps {
  user: MiniProfileUser;
  visible?: boolean;
  onClose?: () => void;
  onFollowChange?: (following: boolean, followersCount: number) => void;
  onSendGift?: () => void;
  onProfile?: () => void;
  onChat?: () => void;
  onOpenVoice?: () => void;
  onMention?: () => void;
}

interface FloatingEmoji {
  id: number;
  emoji: string;
  left: number;
  top: number;
  delay: number;
}

// ─── Icons ───
const ProfileIcon = () => (
  <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z" />
  </svg>
);

const ChatIcon = () => (
  <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
    <path d="M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z" />
  </svg>
);

const VoiceIcon = () => (
  <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 7.97v8.05A4.47 4.47 0 0016.5 12zM14 3.23v2.06a7 7 0 010 13.42v2.06a9 9 0 000-17.54z" />
  </svg>
);

const GiftIcon = () => (
  <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"
    />
  </svg>
);

export default function MiniProfileUI({
  user,
  visible = true,
  onClose,
  onFollowChange,
  onSendGift,
  onProfile,
  onChat,
  onOpenVoice,
  onMention,
}: MiniProfileUIProps) {
  const [following, setFollowing] = useState(user.isFollowing || false);
  const [followers, setFollowers] = useState(user.followersCount || 0);
  const [floats, setFloats] = useState<FloatingEmoji[]>([]);
  const giftBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setFollowing(user.isFollowing || false);
    setFollowers(user.followersCount || 0);
  }, [user.id, user.isFollowing, user.followersCount]);

  // body scroll lock
  useEffect(() => {
    if (!visible) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [visible]);

  if (!visible) return null;

  const toggleFollow = () => {
    const next = !following;
    setFollowing(next);
    const newFollowers = next ? followers + 1 : Math.max(0, followers - 1);
    setFollowers(newFollowers);
    onFollowChange?.(next, newFollowers);
  };

  const handleGift = () => {
    const icons = ["❤️", "🎁", "🔥", "👑", "✨"];
    const rect = giftBtnRef.current?.getBoundingClientRect();
    const left = (rect?.left || 200) + 25;
    const top = (rect?.top || 700) - 10;
    const newFloats: FloatingEmoji[] = icons.map((emoji, i) => ({
      id: Date.now() + i,
      emoji,
      left: left + i * 18,
      top,
      delay: i * 0.07,
    }));
    setFloats((prev) => [...prev, ...newFloats]);
    onSendGift?.();
    setTimeout(() => {
      setFloats((prev) => prev.filter((f) => !newFloats.find((n) => n.id === f.id)));
    }, 1400);
  };

  const genderSymbol = user.gender?.toLowerCase() === "female" ? "♀" : "♂";

  const iconBtnStyle: React.CSSProperties = {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 6,
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: 0,
  };

  const iconCircle = (color: string): React.CSSProperties => ({
    width: 36,
    height: 36,
    borderRadius: "50%",
    background: `${color}26`,
    color,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  });

  const iconLabelStyle: React.CSSProperties = {
    fontSize: 11,
    fontWeight: 600,
    color: "#334155",
  };

  const content = (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 2147483000,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        background: "rgba(0, 0, 0, 0.5)",
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        boxSizing: "border-box",
      }}
    >
      <style>{`
        @keyframes mpFloatUp {
          0% { transform: translateY(0) scale(0.7); opacity: 1; }
          100% { transform: translateY(-130px) scale(1.25); opacity: 0; }
        }
        .mp-gift-pop {
          position: fixed;
          pointer-events: none;
          font-size: 20px;
          animation: mpFloatUp 1.3s ease-out forwards;
          z-index: 2147483001;
        }
      `}</style>

      {/* Bottom Sheet */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 430,
          background: "linear-gradient(180deg, #f8f9ff 0%, #eef1fb 100%)",
          borderRadius: "28px 28px 0 0",
          padding: "56px 16px calc(20px + env(safe-area-inset-bottom, 0px))",
          boxShadow: "0 -12px 35px rgba(0, 0, 0, 0.55)",
          maxHeight: "92vh",
          overflowY: "auto",
          boxSizing: "border-box",
        }}
      >
        {/* Handle */}
        <div
          style={{
            position: "absolute",
            top: 12,
            left: "50%",
            transform: "translateX(-50%)",
            width: 48,
            height: 6,
            borderRadius: 3,
            background: "#cbd5e1",
          }}
        />

        {/* Overlapping Avatar */}
        <div
          style={{
            position: "absolute",
            top: -44,
            left: "50%",
            transform: "translateX(-50%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <div style={{ position: "relative" }}>
            <div
              style={{
                position: "absolute",
                top: -16,
                left: "50%",
                transform: "translateX(-50%)",
                fontSize: 20,
                zIndex: 10,
              }}
            >
              👑
            </div>
            <div style={{ position: "absolute", left: -16, top: 16, fontSize: 18, color: "#f59e0b" }}>🌿</div>
            <div
              style={{
                position: "absolute",
                right: -16,
                top: 16,
                fontSize: 18,
                color: "#f59e0b",
                transform: "scaleX(-1)",
              }}
            >
              🌿
            </div>

            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: "50%",
                padding: 4,
                background: "linear-gradient(145deg, #fde047 0%, #f59e0b 35%, #a855f7 70%, #ec4899 100%)",
                boxShadow:
                  "0 0 22px rgba(245,158,11,0.45), 0 0 35px rgba(168,85,247,0.35)",
                boxSizing: "border-box",
              }}
            >
              <div
                style={{
                  width: "100%",
                  height: "100%",
                  borderRadius: "50%",
                  background: "#fff",
                  padding: 4,
                  boxSizing: "border-box",
                }}
              >
                <img
                  src={user.avatar}
                  alt={user.name}
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = `https://i.pravatar.cc/180?u=${user.id}`;
                  }}
                />
              </div>
            </div>

            <div
              style={{
                position: "absolute",
                bottom: -8,
                left: "50%",
                transform: "translateX(-50%)",
                padding: "2px 10px",
                borderRadius: 6,
                background: "linear-gradient(90deg, #991b1b 0%, #dc2626 50%, #991b1b 100%)",
                border: "1.5px solid #fbbf24",
                fontSize: 10,
                fontWeight: 900,
                color: "#fde68a",
                letterSpacing: "0.5px",
                whiteSpace: "nowrap",
                boxShadow: "0 2px 10px rgba(220,38,38,0.6)",
              }}
            >
              TOP 1
            </div>
          </div>
        </div>

        {/* Name + Badges */}
        <div style={{ marginTop: 40, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: "#0f172a", margin: 0 }}>
              ❤️ {user.name} ❤️
            </h2>
            <span
              style={{
                background: "#38bdf8",
                color: "#fff",
                fontSize: 11,
                fontWeight: 800,
                padding: "2px 8px",
                borderRadius: 999,
              }}
            >
              {genderSymbol} {user.age ?? ""}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 12 }}>
            <span
              style={{
                background: "#8b5a2b",
                color: "#fef3c7",
                fontSize: 11,
                fontWeight: 700,
                padding: "4px 14px",
                borderRadius: 999,
                border: "1px solid rgba(252,211,77,0.5)",
              }}
            >
              💎 Lv.{user.level ?? 1}
            </span>
            {user.role && (
              <span
                style={{
                  background: "#f59e0b",
                  color: "#fff",
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "4px 14px",
                  borderRadius: 999,
                }}
              >
                {user.role}
              </span>
            )}
          </div>

          <p style={{ margin: "12px 0 0", fontSize: 12, color: "#64748b", fontWeight: 500 }}>
            Id: {user.id} |{" "}
            <span style={{ fontWeight: 600, color: "#334155" }}>{followers} Followers</span>
          </p>
        </div>

        {/* 4 Action Icons */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 8,
            marginTop: 20,
            padding: "0 4px",
          }}
        >
          <button onClick={onProfile} style={iconBtnStyle}>
            <div style={iconCircle("#10b981")}>
              <ProfileIcon />
            </div>
            <span style={iconLabelStyle}>Profile</span>
          </button>
          <button onClick={onChat} style={iconBtnStyle}>
            <div style={iconCircle("#22c55e")}>
              <ChatIcon />
            </div>
            <span style={iconLabelStyle}>Chat</span>
          </button>
          <button onClick={onOpenVoice} style={iconBtnStyle}>
            <div style={iconCircle("#6366f1")}>
              <VoiceIcon />
            </div>
            <span style={iconLabelStyle}>Open Voice</span>
          </button>
          <button onClick={onMention} style={iconBtnStyle}>
            <div
              style={{
                ...iconCircle("#f59e0b"),
                fontWeight: 800,
                fontSize: 18,
                fontFamily: "'Inter', sans-serif",
              }}
            >
              @
            </div>
            <span style={iconLabelStyle}>Mention</span>
          </button>
        </div>

        {/* Bottom 2 Buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 20 }}>
          <button
            onClick={toggleFollow}
            style={{
              flex: 1,
              padding: "12px 0",
              borderRadius: 999,
              border: following
                ? "2px solid #10b981"
                : "2px solid rgba(245,158,11,0.8)",
              background: following ? "#10b981" : "#fff",
              color: following ? "#fff" : "#d97706",
              fontSize: 14,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              cursor: "pointer",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            <span>{following ? "✓" : "+"}</span>
            <span>{following ? "Following" : "Follow"}</span>
          </button>

          <button
            ref={giftBtnRef}
            onClick={handleGift}
            style={{
              flex: 1.35,
              padding: "12px 0",
              borderRadius: 999,
              border: "none",
              background: "linear-gradient(90deg, #fbbf24 0%, #facc15 100%)",
              color: "#0f172a",
              fontSize: 14,
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: "pointer",
              boxShadow: "0 4px 14px rgba(245,158,11,0.35)",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            <GiftIcon />
            <span>Send Gifts</span>
          </button>
        </div>

        {/* Home indicator */}
        <div
          style={{
            width: 112,
            height: 4,
            background: "rgba(148,163,184,0.6)",
            borderRadius: 999,
            margin: "16px auto 0",
          }}
        />
      </div>

      {/* Floating emojis */}
      {floats.map((f) => (
        <span
          key={f.id}
          className="mp-gift-pop"
          style={{ left: f.left, top: f.top, animationDelay: `${f.delay}s` }}
        >
          {f.emoji}
        </span>
      ))}
    </div>
  );

  // 🆕 Mount directly on body – escapes any parent transform/overflow
  return createPortal(content, document.body);
}
