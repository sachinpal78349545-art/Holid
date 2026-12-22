// src/pages/HomePage.tsx – Nimo Chat Home (Only Rooms + Frame on Top + Safe Data)
import { useState, useEffect } from "react";
import { ref, onValue, off, query, limitToLast } from "firebase/database";
import { db } from "../lib/firebase";
import { UserProfile } from "../lib/userService";
import { Room, subscribeRoom } from "../lib/roomService";
import TasksPanel from "../components/TasksPanel";
import RankingBoardPage from "../components/home/RankingBoardPage";

interface Props {
  user: UserProfile;
  onJoinRoom: (room: Room) => void;
  onCreateRoom?: () => void;
  onViewProfile?: (profile: UserProfile) => void;
  onOpenSubPage?: (pageId: string) => void;
  onCloseSubPage?: () => void;
  onUpdateUser?: (u: UserProfile) => void;
  onTaskAction?: (taskId: string) => void;
}

// 🛡️ React Error #31 से बचाव: सिर्फ string/number render करें
function safeStr(v: any, fallback = ""): string {
  if (typeof v === "string" && v.trim() !== "") return v;
  if (typeof v === "number" && !Number.isNaN(v)) return String(v);
  return fallback;
}

function safeNum(v: any, fallback = 1): number {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) {
    return Number(v);
  }
  return fallback;
}

function isImageUrl(v: any): v is string {
  return (
    typeof v === "string" &&
    (v.startsWith("http") || v.startsWith("/") || v.startsWith("data:"))
  );
}

export default function HomePage({
  user,
  onJoinRoom,
  onOpenSubPage,
  onCloseSubPage,
  onUpdateUser,
  onTaskAction,
}: Props) {
  const [myRoom, setMyRoom] = useState<Room | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [showTasks, setShowTasks] = useState(false);
  const [showRanking, setShowRanking] = useState(false);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [activeCat, setActiveCat] = useState("popular");
  const [topTab, setTopTab] = useState<"popular" | "mine">("popular");

  // मेरा रूम
  useEffect(() => {
    if (user.hasRoom && user.myRoomId) {
      const unsub = subscribeRoom(user.myRoomId, r => setMyRoom(r));
      return unsub;
    }
    setMyRoom(null);
    return undefined;
  }, [user.hasRoom, user.myRoomId]);

  // सभी रूम
  useEffect(() => {
    const roomsRef = query(ref(db, "rooms"), limitToLast(50));
    onValue(roomsRef, snap => {
      if (!snap.exists()) {
        setRooms([]);
        return;
      }
      const val = snap.val();
      const list: Room[] = Object.keys(val).map(id => ({
        ...val[id],
        id,
      }));
      setRooms(list);
    });
    return () => off(roomsRef);
  }, []);

  // बैनर ऑटो स्लाइड
  useEffect(() => {
    const t = setInterval(() => setBannerIdx(i => (i + 1) % 3), 3500);
    return () => clearInterval(t);
  }, []);

  const bannerImages = ["/banner1.png", "/banner2.png", "/banner3.png"];

  // मेरा रूम + सभी रूम (डुप्लीकेट हटाकर)
  const roomMap = new Map<string, Room>();
  if (myRoom) roomMap.set(myRoom.id, myRoom);
  rooms.forEach(r => {
    if (!roomMap.has(r.id)) roomMap.set(r.id, r);
  });
  let allRooms = Array.from(roomMap.values());

  if (topTab === "mine") {
    allRooms = allRooms.filter(r => r.hostId === user.uid);
  }

  const filteredRooms = allRooms.filter(r => {
    if (activeCat === "popular") return true;
    const cat = safeStr((r as any).category, "").toLowerCase();
    if (activeCat === "game") return cat.includes("game");
    if (activeCat === "video")
      return cat.includes("music") || cat.includes("video");
    return true;
  });

  return (
    <div
      style={{
        flex: 1,
        overflowY: "auto",
        background:
          "linear-gradient(180deg, #F4EEFF 0%, #F8F4FF 45%, #FDF2FA 100%)",
        paddingBottom: 110,
        fontFamily: "system-ui, -apple-system, 'Poppins', sans-serif",
        color: "#1f2937",
      }}
    >
      <style>{`
        .nimo-room-frame {
          position: relative;
          aspect-ratio: 1 / 1.05;
          border-radius: 18px;
          overflow: hidden;
          box-shadow: 0 10px 24px rgba(120, 70, 20, 0.25);
          background: #1e103a;
        }
        .nimo-room-cover {
          position: absolute;
          inset: 9px;
          border-radius: 12px;
          overflow: hidden;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(180deg, #8b5cf6 0%, #d946ef 55%, #ec4899 100%);
          z-index: 1;
        }
        .nimo-room-cover img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .nimo-room-frame-overlay {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: fill;
          pointer-events: none;
          z-index: 5;
        }
        .nimo-scroll-x::-webkit-scrollbar { display: none; }
      `}</style>

      {/* ================= TOP HEADER ================= */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "16px 18px 10px",
          position: "sticky",
          top: 0,
          zIndex: 20,
          background: "rgba(244,238,255,0.9)",
          backdropFilter: "blur(10px)",
        }}
      >
        <button
          onClick={() => setShowTasks(true)}
          aria-label="Home / Tasks"
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            color: "#1f2937",
            display: "flex",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 22 }}>🏠</span>
        </button>

        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <button
            onClick={() => setTopTab("mine")}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: 18,
              fontWeight: 600,
              color: topTab === "mine" ? "#111827" : "#9ca3af",
              padding: 0,
            }}
          >
            Mine
          </button>
          <button
            onClick={() => setTopTab("popular")}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              fontSize: 21,
              fontWeight: 900,
              color: "#111827",
              padding: 0,
              position: "relative",
            }}
          >
            Popular
            <span
              style={{
                position: "absolute",
                bottom: -6,
                left: 2,
                right: 2,
                height: 4,
                borderRadius: 4,
                background: topTab === "popular" ? "#14b8a6" : "transparent",
              }}
            />
          </button>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <button
            onClick={() => onOpenSubPage?.("notifications")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#1f2937", fontSize: 20 }}
          >
            🔔
          </button>
          <button
            onClick={() => onOpenSubPage?.("search")}
            style={{ background: "none", border: "none", cursor: "pointer", color: "#1f2937", fontSize: 20 }}
          >
            🔍
          </button>
        </div>
      </div>

      {/* ================= WELCOME BANNER ================= */}
      <div style={{ padding: "4px 14px 0" }}>
        <div
          style={{
            position: "relative",
            width: "100%",
            height: 148,
            borderRadius: 20,
            overflow: "hidden",
            background: "#1e103a",
            boxShadow: "0 8px 22px rgba(90,40,160,0.22)",
          }}
        >
          <img
            src={bannerImages[bannerIdx]}
            alt="Welcome"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
            onError={e => {
              (e.target as HTMLImageElement).style.display = "none";
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(180deg, rgba(10,5,25,0.15) 0%, rgba(10,5,25,0.78) 100%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 16,
              left: 14,
              background: "#FACC15",
              color: "#1f2937",
              fontSize: 10,
              fontWeight: 900,
              padding: "3px 9px",
              borderRadius: 6,
              letterSpacing: 0.4,
            }}
          >
            NEW
          </div>
          <div
            style={{
              position: "absolute",
              left: 14,
              right: 14,
              bottom: 14,
              color: "#fff",
            }}
          >
            <div
              style={{
                fontSize: 21,
                fontWeight: 900,
                lineHeight: 1.15,
                textShadow: "0 2px 8px rgba(0,0,0,0.7)",
              }}
            >
              Welcome {safeStr(user.name, "User")}!
            </div>
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "rgba(255,255,255,0.85)",
                marginTop: 2,
              }}
            >
              Discover magical voice rooms
            </div>
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 8 }}>
          {[0, 1, 2].map(i => (
            <span
              key={i}
              onClick={() => setBannerIdx(i)}
              style={{
                width: i === bannerIdx ? 18 : 7,
                height: 6,
                borderRadius: 4,
                background: i === bannerIdx ? "#f59e0b" : "#d1d5db",
                cursor: "pointer",
                transition: "all 0.2s",
              }}
            />
          ))}
        </div>
      </div>

      {/* ================= 3 FEATURE CARDS ================= */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 10,
          padding: "12px 14px 0",
        }}
      >
        <button
          onClick={() => setShowRanking(true)}
          style={{
            height: 110,
            borderRadius: 16,
            border: "none",
            cursor: "pointer",
            background: "linear-gradient(160deg, #10b981 0%, #34d399 100%)",
            boxShadow: "0 6px 16px rgba(16,185,129,0.28)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 6px 12px",
            color: "#fff",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800 }}>
            👑 <span>Ranking</span>
          </div>
          <span style={{ fontSize: 40, lineHeight: 1 }}>🏆</span>
        </button>

        <button
          onClick={() => onOpenSubPage?.("family")}
          style={{
            height: 110,
            borderRadius: 16,
            border: "none",
            cursor: "pointer",
            background: "linear-gradient(160deg, #3b82f6 0%, #60a5fa 100%)",
            boxShadow: "0 6px 16px rgba(59,130,246,0.28)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 6px 12px",
            color: "#fff",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800 }}>
            👥 <span>Family</span>
          </div>
          <span style={{ fontSize: 38, lineHeight: 1 }}>👑</span>
        </button>

        <button
          onClick={() => onOpenSubPage?.("cp")}
          style={{
            height: 110,
            borderRadius: 16,
            border: "none",
            cursor: "pointer",
            background: "linear-gradient(160deg, #f43f5e 0%, #fb7185 100%)",
            boxShadow: "0 6px 16px rgba(244,63,94,0.28)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "10px 6px 12px",
            color: "#fff",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, fontWeight: 800 }}>
            💖 <span>CP / Friend</span>
          </div>
          <span style={{ fontSize: 36, lineHeight: 1 }}>💕</span>
        </button>
      </div>

      {/* ================= CATEGORY PILLS ================= */}
      <div
        className="nimo-scroll-x"
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "14px 14px 4px",
          overflowX: "auto",
          scrollbarWidth: "none",
        }}
      >
        {[
          { id: "popular", label: "Popular", icon: "🔥" },
          { id: "game", label: "Game", icon: "🎮" },
          { id: "video", label: "Video/Music", icon: "▶" },
        ].map(cat => {
          const active = activeCat === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                borderRadius: 999,
                border: "none",
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 800,
                whiteSpace: "nowrap",
                background: active
                  ? "linear-gradient(90deg, #fde047 0%, #f59e0b 100%)"
                  : "#EAE4F8",
                color: active ? "#111827" : "#374151",
                boxShadow: active ? "0 4px 12px rgba(245,158,11,0.3)" : "none",
              }}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* ================= ROOM CARDS GRID (Only Rooms, No Create Card) ================= */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          gap: 14,
          padding: "14px 14px 20px",
        }}
      >
        {filteredRooms.map(room => {
          const hasImg = isImageUrl((room as any).roomAvatar);
          const coverImg = hasImg ? ((room as any).roomAvatar as string) : "";
          const coverEmoji = safeStr((room as any).coverEmoji, "🎵");
          const roomName = safeStr(room.name, "Room");
          const roomLevel = safeNum((room as any).roomLevel, 1);
          const listeners = safeNum((room as any).listeners, 1);
          const isLocked = !!(room as any).password;

          return (
            <div
              key={room.id}
              onClick={() => onJoinRoom(room)}
              style={{ cursor: "pointer" }}
            >
              <div className="nimo-room-frame">
                {/* Cover Image / Emoji */}
                <div className="nimo-room-cover">
                  {hasImg ? (
                    <img
                      src={coverImg}
                      alt={roomName}
                      onError={e => {
                        (e.target as HTMLImageElement).style.display = "none";
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: 64, opacity: 0.55 }}>
                      {coverEmoji}
                    </span>
                  )}
                </div>

                {/* Frame Overlay (Roomframe.png / RoomLock.jpg) सबसे ऊपर */}
                <img
                  className="nimo-room-frame-overlay"
                  src={isLocked ? "/RoomLock.jpg" : "/Roomframe.jpg"}
                  alt=""
                  draggable={false}
                  onError={e => {
                    (e.target as HTMLImageElement).style.display = "none";
                  }}
                />

                {/* Level badge */}
                <div
                  style={{
                    position: "absolute",
                    top: 14,
                    right: 14,
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    background: "linear-gradient(135deg,#7c3aed,#a855f7)",
                    border: "2px solid #fde047",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 12,
                    fontWeight: 900,
                    color: "#fff",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.4)",
                    zIndex: 6,
                  }}
                >
                  {roomLevel}
                </div>

                {/* Listeners */}
                <div
                  style={{
                    position: "absolute",
                    bottom: 14,
                    left: 14,
                    background: "rgba(0,0,0,0.55)",
                    backdropFilter: "blur(4px)",
                    borderRadius: 999,
                    padding: "3px 8px",
                    display: "flex",
                    alignItems: "center",
                    gap: 4,
                    fontSize: 11,
                    fontWeight: 800,
                    color: "#fff",
                    zIndex: 6,
                  }}
                >
                  🤍 {listeners}
                </div>
              </div>

              <div
                style={{
                  marginTop: 8,
                  fontSize: 14,
                  fontWeight: 800,
                  color: "#1f2937",
                  paddingLeft: 2,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {roomName}
              </div>
            </div>
          );
        })}

        {/* अगर कोई रूम नहीं है */}
        {filteredRooms.length === 0 && (
          <div
            style={{
              gridColumn: "1 / -1",
              textAlign: "center",
              padding: "40px 16px",
              color: "#6b7280",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {topTab === "mine"
              ? "आपका कोई रूम नहीं है।"
              : "अभी कोई रूम लाइव नहीं है।"}
          </div>
        )}
      </div>

      {/* ================= TASKS PANEL ================= */}
      {showTasks && (
        <TasksPanel
          user={user}
          onUpdate={updatedUser => {
            if (onUpdateUser) onUpdateUser(updatedUser);
          }}
          onTaskAction={onTaskAction}
          onClose={() => {
            setShowTasks(false);
            if (onCloseSubPage) onCloseSubPage();
          }}
        />
      )}

      {/* ================= RANKING BOARD ================= */}
      {showRanking && (
        <RankingBoardPage
          user={user}
          onBack={() => {
            setShowRanking(false);
            if (onCloseSubPage) onCloseSubPage();
          }}
        />
      )}
    </div>
  );
}
