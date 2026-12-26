import React from "react";
import { Wallet, Share2, Power, Trophy, Users, Settings, UserPlus, UserMinus } from "lucide-react";
import { Room } from "../../lib/roomService";

function getSafeAvatarUrl(val: any): string {
  if (typeof val === "string") return val.trim();
  if (val && typeof val === "object") {
    return (val.url || val.secure_url || val.downloadURL || "").trim();
  }
  return "";
}

function isValidUrl(u: string): boolean {
  return u.startsWith("http") || u.startsWith("/") || u.startsWith("data:");
}

/**
 * Owner ka numeric ID (userId) resolve karo:
 * 1) prop (parent se direct)
 * 2) room.hostUserId
 * 3) room.roomUsers[hostId].userId
 * 4) room.id slice (fallback for old rooms)
 */
function resolveOwnerNumericId(room: Room, ownerNumericId?: string): string {
  if (ownerNumericId && String(ownerNumericId).trim()) {
    return String(ownerNumericId).trim();
  }
  const hostUserId = (room as any).hostUserId;
  if (hostUserId && String(hostUserId).trim()) {
    return String(hostUserId).trim();
  }
  const ownerUid = room.hostId || "";
  const ownerRu: any = (room.roomUsers as any)?.[ownerUid];
  if (ownerRu?.userId && String(ownerRu.userId).trim()) {
    return String(ownerRu.userId).trim();
  }
  // last fallback — old room id slice
  const id = room.id || "";
  return id.startsWith("room_") ? id.slice(5, 14) : id.slice(0, 9);
}

interface Props {
  room: Room;
  liveCount: number;
  hasControl: boolean;
  isFollowing: boolean;
  /** 🆕 Parent se direct owner ka numeric userId (e.g. "306623582") */
  ownerNumericId?: string;
  onOpenControlPanel: () => void;
  onFollow: () => void;
  onUnfollow: () => void;
  onShowUsersPanel: () => void;
  onShowCloseMenu: () => void;
  onShare: () => void;
  onWalletClick?: () => void;
}

export default function RoomHeader({
  room,
  liveCount,
  hasControl,
  isFollowing,
  ownerNumericId,
  onOpenControlPanel,
  onFollow,
  onUnfollow,
  onShowUsersPanel,
  onShowCloseMenu,
  onShare,
  onWalletClick,
}: Props) {
  const previewUsers = Object.values(room.roomUsers || {}).slice(0, 1);
  const avatarEmoji = room.coverEmoji || "🎵";
  const avatarSrc = getSafeAvatarUrl(room.roomAvatar);

  // 🆕 Owner ka numeric ID (same as Main Profile)
  const roomIdText = resolveOwnerNumericId(room, ownerNumericId);

  return (
    <div
      style={{
        position: "relative",
        zIndex: 10,
        flexShrink: 0,
        padding: "10px 14px 2px",
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        {/* Room DP Pill */}
        <div
          onClick={hasControl ? onOpenControlPanel : undefined}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(20,40,62,0.62)",
            border: "1px solid rgba(255,255,255,0.18)",
            borderRadius: 28,
            padding: "5px 10px 5px 5px",
            backdropFilter: "blur(10px)",
            cursor: hasControl ? "pointer" : "default",
            minWidth: 0,
            flex: 1,
            maxWidth: "64%",
          }}
        >
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              flexShrink: 0,
              border: "2px solid rgba(255,255,255,0.35)",
              overflow: "hidden",
              background: "linear-gradient(135deg,#7c3aed,#4c1d95)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
            }}
          >
            {isValidUrl(avatarSrc) ? (
              <img
                src={avatarSrc}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              avatarEmoji
            )}
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 14,
                fontWeight: "bold",
                color: "#fff",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                lineHeight: 1.1,
              }}
            >
              {room.name}
            </div>
            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.75)", marginTop: 2 }}>
              ID: {roomIdText}
            </div>
          </div>

          {/* Owner/Admin -> Settings Box | Normal User -> Follow/Unfollow */}
          {hasControl ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenControlPanel();
              }}
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                background: "rgba(108,92,231,0.35)",
                border: "1px solid rgba(162,155,254,0.6)",
                color: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                flexShrink: 0,
                padding: 0,
              }}
              title="Room Settings"
            >
              <Settings size={16} />
            </button>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (isFollowing) onUnfollow();
                else onFollow();
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 4,
                padding: "5px 8px",
                borderRadius: 14,
                background: isFollowing ? "rgba(255,255,255,0.12)" : "#10b981",
                border: isFollowing ? "1px solid rgba(255,255,255,0.28)" : "none",
                color: "#fff",
                fontSize: 10,
                fontWeight: 800,
                cursor: "pointer",
                flexShrink: 0,
                whiteSpace: "nowrap",
              }}
            >
              {isFollowing ? <UserMinus size={12} /> : <UserPlus size={12} />}
              {isFollowing ? "Unfollow" : "Follow"}
            </button>
          )}
        </div>

        {/* Top Right Actions */}
        <div style={{ display: "flex", gap: 14, alignItems: "center", flexShrink: 0 }}>
          <button aria-label="Wallet" onClick={onWalletClick} style={iconBtnStyle}>
            <Wallet size={21} strokeWidth={2} color="#fff" />
          </button>
          <button aria-label="Share" onClick={onShare} style={iconBtnStyle}>
            <Share2 size={21} strokeWidth={2} color="#fff" />
          </button>
          <button aria-label="Close Room" onClick={onShowCloseMenu} style={iconBtnStyle}>
            <Power size={21} strokeWidth={2.2} color="#ff7a7a" />
          </button>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div
          style={{
            background: "rgba(23,43,64,0.65)",
            borderRadius: 30,
            padding: "4px 12px",
            fontSize: 13,
            color: "#ffe64d",
            fontWeight: "bold",
            display: "flex",
            alignItems: "center",
            gap: 6,
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,230,77,0.25)",
          }}
        >
          <Trophy size={15} strokeWidth={2.2} color="#ffe64d" />
          {(liveCount * 0.95 + 7.23).toFixed(2)}K
        </div>

        <div
          onClick={onShowUsersPanel}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 6,
            background: "rgba(255,255,255,0.14)",
            padding: "3px 10px 3px 4px",
            borderRadius: 30,
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(255,255,255,0.18)",
            cursor: "pointer",
          }}
        >
          {previewUsers.length > 0 && isValidUrl(getSafeAvatarUrl(previewUsers[0].avatar)) ? (
            <img
              src={getSafeAvatarUrl(previewUsers[0].avatar)}
              alt=""
              style={{ width: 24, height: 24, borderRadius: "50%", objectFit: "cover" }}
            />
          ) : (
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: "50%",
                background: "#4c1d95",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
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
  background: "none",
  border: "none",
  padding: 4,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
  filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.8))",
};
