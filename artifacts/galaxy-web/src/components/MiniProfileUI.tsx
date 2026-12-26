// src/components/MiniProfileUI.tsx
// Mini Profile Bottom Sheet – protruding avatar + clean compact card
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

const ProfileIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M12 12c2.7 0 5-2.3 5-5s-2.3-5-5-5-5 2.3-5 5 2.3 5 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z" />
  </svg>
);

const ChatIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M20 2H4a2 2 0 00-2 2v18l4-4h14a2 2 0 002-2V4a2 2 0 00-2-2z" />
  </svg>
);

const VoiceIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0014 7.97v8.05A4.47 4.47 0 0016.5 12zM14 3.23v2.06a7 7 0 010 13.42v2.06a9 9 0 000-17.54z" />
  </svg>
);

const GiftIcon: React.FC = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2.2} viewBox="0 0 24 24">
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

  // ✅ Sync state when opening different user
  useEffect(() => {
    setFollowing(user.isFollowing || false);
    setFollowers(user.followersCount || 0);
  }, [user.id, user.isFollowing, user.followersCount]);

  if (!visible || typeof document === "undefined") return null;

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
  const roleLabel =
    user.role === "owner"
      ? "Owner"
      : user.role === "admin"
      ? "Admin"
      : user.role || "Member";

  const content = (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center"
      style={{ fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif" }}
      onClick={onClose}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/65 backdrop-blur-[2px]" />

      {/* Sheet wrapper: relative, has top padding so avatar can pop above white card */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-[430px] mx-auto"
        style={{
          paddingTop: "54px", // space for protruding avatar
          overflow: "visible",
        }}
      >
        {/* ═══ PROTRUDING AVATAR (above white card) ═══ */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center"
          style={{ width: 108, height: 108 }}
        >
          {/* Crown */}
          <span
            className="absolute z-40"
            style={{
              top: -16,
              left: "50%",
              transform: "translateX(-50%)",
              fontSize: 28,
              lineHeight: 1,
              filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.45))",
            }}
          >
            👑
          </span>

          {/* Left leaf */}
          <span
            className="absolute z-40"
            style={{
              left: -14,
              top: 42,
              fontSize: 26,
              transform: "rotate(-18deg)",
              filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.3))",
            }}
          >
            🌿
          </span>

          {/* Right leaf */}
          <span
            className="absolute z-40"
            style={{
              right: -14,
              top: 42,
              fontSize: 26,
              transform: "rotate(18deg) scaleX(-1)",
              filter: "drop-shadow(0 1px 2px rgba(0,0,0,0.3))",
            }}
          >
            🌿
          </span>

          {/* Gradient ring */}
          <div
            className="mp-avatar-ring"
            style={{
              width: 104,
              height: 104,
              borderRadius: "50%",
              padding: 4,
              background:
                "conic-gradient(from 180deg, #fbbf24, #f472b6, #8b5cf6, #fbbf24)",
              boxShadow:
                "0 0 20px rgba(236,72,153,0.5), 0 4px 14px rgba(0,0,0,0.4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div
              style={{
                width: "100%",
                height: "100%",
                borderRadius: "50%",
                background: "#fff",
                padding: 3,
                boxSizing: "border-box",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {user.avatar && (user.avatar.startsWith("http") || user.avatar.startsWith("/") || user.avatar.startsWith("data:")) ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  style={{
                    width: "100%",
                    height: "100%",
                    borderRadius: "50%",
                    objectFit: "cover",
                  }}
                />
              ) : (
                <span style={{ fontSize: 42 }}>{user.avatar || "👤"}</span>
              )}
            </div>
          </div>

          {/* TOP 1 ribbon */}
          <div
            className="mp-top1-ribbon"
            style={{
              position: "absolute",
              bottom: -8,
              left: "50%",
              transform: "translateX(-50%)",
              background: "linear-gradient(90deg,#991b1b,#dc2626,#991b1b)",
              border: "1.5px solid #fbbf24",
              borderRadius: 8,
              padding: "2px 10px",
              color: "#fde68a",
              fontWeight: 900,
              fontSize: 10,
              letterSpacing: 0.6,
              whiteSpace: "nowrap",
              boxShadow: "0 2px 10px rgba(220,38,38,0.6)",
              zIndex: 50,
            }}
          >
            TOP 1
          </div>
        </div>

        {/* ═══ WHITE CARD ═══ */}
        <div
          className="mp-white-sheet"
          style={{
            position: "relative",
            width: "100%",
            background: "linear-gradient(180deg, #ffffff 0%, #f6f8ff 100%)",
            borderRadius: "28px 28px 0 0",
            padding: "60px 16px calc(18px + env(safe-area-inset-bottom, 16px))",
            boxShadow: "0 -12px 36px rgba(0,0,0,0.55)",
            color: "#0f172a",
            boxSizing: "border-box",
          }}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              position: "absolute",
              top: 12,
              right: 14,
              width: 28,
              height: 28,
              borderRadius: "50%",
              border: "none",
              background: "rgba(15,23,42,0.06)",
              color: "#475569",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            ✕
          </button>

          {/* Name + gender/age */}
          <div className="flex items-center justify-center gap-2 px-2">
            <h2
              style={{
                fontSize: 21,
                fontWeight: 900,
                color: "#0f172a",
                margin: 0,
                display: "flex",
                alignItems: "center",
                gap: 5,
                maxWidth: "100%",
              }}
            >
              <span>❤️</span>
              <span
                style={{
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: 180,
                }}
              >
                {user.name}
              </span>
              <span>❤️</span>
            </h2>

            <span
              style={{
                background: "#29b6f6",
                color: "#fff",
                fontSize: 12,
                fontWeight: 800,
                padding: "3px 9px",
                borderRadius: 999,
                flexShrink: 0,
                boxShadow: "0 2px 6px rgba(41,182,246,0.35)",
              }}
            >
              {genderSymbol} {user.age ?? ""}
            </span>
          </div>

          {/* Level + Role */}
          <div className="flex items-center justify-center gap-2.5 mt-3">
            <span
              style={{
                background: "linear-gradient(135deg,#1d4ed8,#3b82f6)",
                color: "#fff",
                fontSize: 12,
                fontWeight: 800,
                padding: "4px 12px",
                borderRadius: 999,
                border: "1.5px solid #93c5fd",
                boxShadow: "0 2px 8px rgba(37,99,235,0.3)",
              }}
            >
              💎 Lv.{user.level ?? 1}
            </span>

            {user.role && (
              <span
                style={{
                  background: "linear-gradient(90deg,#fbbf24,#f59e0b)",
                  color: "#fff",
                  fontSize: 12,
                  fontWeight: 800,
                  padding: "4px 14px",
                  borderRadius: 999,
                  boxShadow: "0 2px 8px rgba(245,158,11,0.35)",
                }}
              >
                {roleLabel}
              </span>
            )}
          </div>

          {/* ID | Followers */}
          <p
            style={{
              marginTop: 10,
              fontSize: 12.5,
              color: "#64748b",
              fontWeight: 600,
              textAlign: "center",
              wordBreak: "break-all",
              padding: "0 8px",
            }}
          >
            Id: {user.id} <span style={{ opacity: 0.5 }}>|</span>{" "}
            <span style={{ color: "#334155", fontWeight: 700 }}>
              {followers} Followers
            </span>
          </p>

          {/* 4 Action Icons */}
          <div className="grid grid-cols-4 gap-2 mt-4 px-1">
            <ActionBtn
              label="Profile"
              bg="rgba(16,185,129,0.14)"
              color="#059669"
              onClick={onProfile}
            >
              <ProfileIcon />
            </ActionBtn>

            <ActionBtn
              label="Chat"
              bg="rgba(34,197,94,0.14)"
              color="#16a34a"
              onClick={onChat}
            >
              <ChatIcon />
            </ActionBtn>

            <ActionBtn
              label="Open Voice"
              bg="rgba(99,102,241,0.14)"
              color="#4f46e5"
              onClick={onOpenVoice}
            >
              <VoiceIcon />
            </ActionBtn>

            <ActionBtn
              label="Mention"
              bg="rgba(245,158,11,0.14)"
              color="#d97706"
              onClick={onMention}
            >
              <span style={{ fontSize: 18, fontWeight: 900 }}>@</span>
            </ActionBtn>
          </div>

          {/* Bottom Buttons */}
          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={toggleFollow}
              style={{
                flex: 1,
                height: 44,
                borderRadius: 999,
                border: following
                  ? "2px solid #10b981"
                  : "2px solid #fbbf24",
                background: following ? "#10b981" : "#ffffff",
                color: following ? "#ffffff" : "#f59e0b",
                fontWeight: 800,
                fontSize: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                cursor: "pointer",
                boxShadow: following
                  ? "0 3px 10px rgba(16,185,129,0.3)"
                  : "0 2px 8px rgba(251,191,36,0.2)",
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
                height: 44,
                borderRadius: 999,
                border: "none",
                background: "linear-gradient(90deg,#fbbf24,#f59e0b)",
                color: "#0f172a",
                fontWeight: 900,
                fontSize: 14,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(245,158,11,0.45)",
              }}
            >
              <GiftIcon />
              <span>Send Gifts</span>
            </button>
          </div>

          {/* Bottom indicator */}
          <div
            style={{
              width: 110,
              height: 4,
              borderRadius: 999,
              background: "rgba(100,116,139,0.45)",
              margin: "12px auto 0",
            }}
          />
        </div>
      </div>

      {/* Floating emojis */}
      {floats.map((f) => (
        <span
          key={f.id}
          style={{
            position: "fixed",
            left: f.left,
            top: f.top,
            pointerEvents: "none",
            fontSize: 20,
            zIndex: 10000,
            animation: "mpFloatUp 1.3s ease-out forwards",
            animationDelay: `${f.delay}s`,
          }}
        >
          {f.emoji}
        </span>
      ))}

      <style>{`
        @keyframes mpFloatUp {
          0% { transform: translateY(0) scale(0.7); opacity: 1; }
          100% { transform: translateY(-130px) scale(1.25); opacity: 0; }
        }
      `}</style>
    </div>
  );

  return createPortal(content, document.body);
}

/* ─── Small Action Button ─── */
function ActionBtn({
  label,
  bg,
  color,
  onClick,
  children,
}: {
  label: string;
  bg: string;
  color: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        background: "none",
        border: "none",
        padding: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 6,
        cursor: "pointer",
        fontFamily: "inherit",
      }}
    >
      <span
        style={{
          width: 40,
          height: 40,
          borderRadius: "50%",
          background: bg,
          color,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {children}
      </span>
      <span
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: "#334155",
          whiteSpace: "nowrap",
        }}
      >
        {label}
      </span>
    </button>
  );
}
