// src/components/MiniProfileUI.tsx
// Mini Profile Bottom Sheet – Profile only (no room stage / seats / room DP)
import React, { useState, useRef } from "react";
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
    setFloats(prev => [...prev, ...newFloats]);
    onSendGift?.();
    setTimeout(() => {
      setFloats(prev => prev.filter(f => !newFloats.find(n => n.id === f.id)));
    }, 1400);
  };

  const genderSymbol = user.gender?.toLowerCase() === "female" ? "♀" : "♂";

  const content = (
    <div
      className="fixed inset-0 z-[9999] flex items-end justify-center"
      style={{ fontFamily: "'Inter', sans-serif" }}
      onClick={onClose}
    >
      {/* Dark backdrop */}
      <div className="absolute inset-0 bg-black/50" />

      {/* Bottom Sheet */}
      <div
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-[430px] bg-gradient-to-b from-[#f8f9ff] to-[#eef1fb] rounded-t-[28px] px-4 shadow-[0_-12px_35px_rgba(0,0,0,0.55)]"
        style={{
          paddingTop: "14px",
          paddingBottom: "calc(20px + env(safe-area-inset-bottom, 20px))",
          maxHeight: "88dvh",
          overflowY: "auto",
        }}
      >
        {/* Animations & decorative styles */}
        <style>{`
          @keyframes floatUp {
            0% { transform: translateY(0) scale(0.7); opacity: 1; }
            100% { transform: translateY(-130px) scale(1.25); opacity: 0; }
          }
          .gift-pop {
            position: fixed;
            pointer-events: none;
            font-size: 20px;
            animation: floatUp 1.3s ease-out forwards;
            z-index: 10000;
          }
          .mp-crown-frame {
            background: linear-gradient(145deg, #fde047 0%, #f59e0b 35%, #a855f7 70%, #ec4899 100%);
            padding: 4px;
            box-shadow: 0 0 22px rgba(245, 158, 11, 0.45), 0 0 35px rgba(168, 85, 247, 0.35);
          }
          .mp-top1-ribbon {
            background: linear-gradient(90deg, #991b1b 0%, #dc2626 50%, #991b1b 100%);
            border: 1.5px solid #fbbf24;
            box-shadow: 0 2px 10px rgba(220, 38, 38, 0.6);
          }
        `}</style>

        {/* Top Handle */}
        <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mb-3" />

        {/* Avatar Section (normal flow, no clipping, no overlap) */}
        <div className="flex flex-col items-center">
          <div className="relative pt-4 pb-2">
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 text-xl z-30">👑</div>
            <div className="absolute -left-4 top-7 text-amber-500 text-lg z-20">🌿</div>
            <div className="absolute -right-4 top-7 text-amber-500 text-lg scale-x-[-1] z-20">🌿</div>

            <div className="w-20 h-20 rounded-full mp-crown-frame">
              <div className="w-full h-full rounded-full bg-white p-1">
                <img
                  src={user.avatar}
                  alt={user.name}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
            </div>

            <div className="mp-top1-ribbon absolute -bottom-1 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded text-[10px] font-black text-amber-200 tracking-wider whitespace-nowrap z-30">
              TOP 1
            </div>
          </div>
        </div>

        {/* Profile Info */}
        <div className="mt-4 flex flex-col items-center">
          <div className="flex items-center gap-2 max-w-full px-2">
            <h2 className="text-[19px] font-extrabold text-slate-900 tracking-tight text-center break-words">
              ❤️ {user.name} ❤️
            </h2>
            <span className="bg-sky-400 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-full shrink-0">
              {genderSymbol} {user.age ?? ""}
            </span>
          </div>

          {/* Level + Role badges */}
          <div className="flex items-center gap-2.5 mt-3">
            <span className="bg-[#8b5a2b] text-amber-100 text-[11px] font-bold px-3.5 py-1 rounded-full border border-amber-300/50 shadow-sm">
              💎 Lv.{user.level ?? 1}
            </span>
            {user.role && (
              <span className="bg-amber-500 text-white text-[11px] font-bold px-3.5 py-1 rounded-full shadow-sm">
                {user.role}
              </span>
            )}
          </div>

          {/* ID | Followers */}
          <p className="mt-2.5 text-[11px] text-slate-500 font-medium text-center break-all px-2">
            Id: {user.id} |{" "}
            <span className="font-semibold text-slate-700">
              {followers} Followers
            </span>
          </p>
        </div>

        {/* 4 Action Icons */}
        <div className="grid grid-cols-4 gap-2 mt-4 px-1">
          <button onClick={onProfile} className="flex flex-col items-center gap-1.5 group">
            <div className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center group-hover:scale-110 transition">
              <ProfileIcon />
            </div>
            <span className="text-[11px] font-semibold text-slate-700">Profile</span>
          </button>

          <button onClick={onChat} className="flex flex-col items-center gap-1.5 group">
            <div className="w-9 h-9 rounded-full bg-green-500/15 text-green-600 flex items-center justify-center group-hover:scale-110 transition">
              <ChatIcon />
            </div>
            <span className="text-[11px] font-semibold text-slate-700">Chat</span>
          </button>

          <button onClick={onOpenVoice} className="flex flex-col items-center gap-1.5 group">
            <div className="w-9 h-9 rounded-full bg-indigo-500/15 text-indigo-600 flex items-center justify-center group-hover:scale-110 transition">
              <VoiceIcon />
            </div>
            <span className="text-[11px] font-semibold text-slate-700">Open Voice</span>
          </button>

          <button onClick={onMention} className="flex flex-col items-center gap-1.5 group">
            <div className="w-9 h-9 rounded-full bg-amber-500/15 text-amber-600 flex items-center justify-center group-hover:scale-110 transition font-extrabold text-lg">
              @
            </div>
            <span className="text-[11px] font-semibold text-slate-700">Mention</span>
          </button>
        </div>

        {/* Bottom Buttons */}
        <div className="flex items-center gap-3 mt-4">
          <button
            onClick={toggleFollow}
            className={`flex-1 py-2.5 rounded-full border-2 font-extrabold text-sm flex items-center justify-center gap-1.5 transition active:scale-95 ${
              following
                ? "bg-emerald-500 text-white border-emerald-500"
                : "border-amber-500/80 bg-white text-amber-600 hover:bg-amber-50"
            }`}
          >
            <span>{following ? "✓" : "+"}</span>
            <span>{following ? "Following" : "Follow"}</span>
          </button>

          <button
            ref={giftBtnRef}
            onClick={handleGift}
            className="flex-[1.35] py-2.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-md shadow-amber-500/30 hover:brightness-105 transition active:scale-95"
          >
            <GiftIcon />
            <span>Send Gifts</span>
          </button>
        </div>

        {/* Bottom Indicator */}
        <div className="w-28 h-1 bg-slate-400/60 rounded-full mx-auto mt-3" />
      </div>

      {/* Floating gift emojis */}
      {floats.map(f => (
        <span
          key={f.id}
          className="gift-pop"
          style={{
            left: f.left,
            top: f.top,
            animationDelay: `${f.delay}s`,
          }}
        >
          {f.emoji}
        </span>
      ))}
    </div>
  );

  return createPortal(content, document.body);
}
