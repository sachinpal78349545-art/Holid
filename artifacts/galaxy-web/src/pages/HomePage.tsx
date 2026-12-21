import { useState, useEffect, useMemo } from "react";
import { Home, Search, Bell, Crown, Users, HeartHandshake, Flame, Gamepad2, Play, Heart, Mic } from "lucide-react";
import { UserProfile } from "../lib/userService";
import { Room, subscribeRooms } from "../lib/roomService";
import BannerCarousel from "../components/home/BannerCarousel";
import RankingBoardPage from "../components/home/RankingBoardPage";
import CreateRoomSheet from "../components/home/CreateRoomSheet";

interface Props {
  user: UserProfile;
  onJoinRoom: (room: Room) => void;
  onCreateRoom?: () => void;
  onViewProfile?: (profile: UserProfile) => void;
  onOpenSubPage?: (pageId: string) => void;
  onCloseSubPage?: () => void;
  onUpdateUser?: (u: UserProfile) => void;
  onTaskAction?: (taskId: string) => void;
  onSearch?: () => void;
  onNotifications?: () => void;
  onOpenFamily?: () => void;
  unreadCount?: number;
}

type TopTab = "mine" | "popular";
type RoomFilter = "popular" | "game" | "music";

const FILTERS: { id: RoomFilter; label: string; icon: typeof Flame }[] = [
  { id: "popular", label: "Popular", icon: Flame },
  { id: "game", label: "Game", icon: Gamepad2 },
  { id: "music", label: "Video/Music", icon: Play },
];

function peopleIn(room: Room): number {
  const inRoom = room.roomUsers ? Object.keys(room.roomUsers).length : 0;
  return Math.max(inRoom, room.listeners || 0);
}

function isGameRoom(room: Room): boolean {
  return room.category === "Gaming" || !!room.initialGame;
}

import frameLion from "@/assets/galaxy/room-frame-lion.webp.asset.json";
import frameLock from "@/assets/galaxy/room-frame-lock.webp.asset.json";

function isImageUrl(v?: string): v is string {
  return !!v && (v.startsWith("http") || v.startsWith("/") || v.startsWith("data:"));
}

function RoomCard({ room, onOpen }: { room: Room; onOpen: () => void }) {
  const cover = isImageUrl(room.roomAvatar) ? room.roomAvatar : null;
  const game = isGameRoom(room);
  return (
    <button type="button" className="gh-room" onClick={onOpen} aria-label={`Open ${room.name}`}>
      <span className={`gh-room-frame ${room.password ? "gh-room-frame--lock" : "gh-room-frame--lion"}`}>
        <span className="gh-room-cover">
          {cover ? (
            <img src={cover} alt="" loading="lazy" />
          ) : (
            <span className="gh-room-emoji">{room.roomAvatar || room.coverEmoji || "🎤"}</span>
          )}
        </span>
        <span className="gh-room-level">{room.roomLevel || 1}</span>
        <span className="gh-room-count">
          {game ? <Gamepad2 size={15} /> : <Heart size={15} fill="currentColor" />}
          {peopleIn(room)}
        </span>
        <img className="gh-room-art" src={room.password ? frameLock.url : frameLion.url} alt="" draggable={false} />
        {room.password && <span className="gh-sr-only">Locked</span>}
      </span>
      <span className="gh-room-name">{room.name}</span>
    </button>
  );
}

export default function HomePage({
  user,
  onJoinRoom,
  onOpenSubPage,
  onCloseSubPage,
  onSearch,
  onNotifications,
  onOpenFamily,
  unreadCount = 0,
}: Props) {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [topTab, setTopTab] = useState<TopTab>("popular");
  const [filter, setFilter] = useState<RoomFilter>("popular");
  const [showRanking, setShowRanking] = useState(false);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    const unsub = subscribeRooms(r => { setRooms(r); setLoading(false); });
    return unsub;
  }, []);

  const myRoom = useMemo(() => rooms.find(r => r.hostId === user.uid) ?? null, [rooms, user.uid]);

  const visible = useMemo(() => {
    let list = rooms;
    if (topTab === "mine") {
      list = list.filter(r => r.hostId === user.uid || !!r.roomFollowers?.[user.uid]);
    }
    if (filter === "game") list = list.filter(isGameRoom);
    if (filter === "music") list = list.filter(r => r.category === "Music");
    return [...list].sort((a, b) => peopleIn(b) - peopleIn(a) || b.createdAt - a.createdAt);
  }, [rooms, topTab, filter, user.uid]);

  const openMyRoom = () => {
    if (myRoom) onJoinRoom(myRoom);
    else if (!loading) setShowCreate(true);
  };

  const openRanking = () => {
    if (onOpenSubPage) onOpenSubPage("ranking");
    setShowRanking(true);
  };

  return (
    <div className="hp-page gh-page">
      <div className="hp-content gh-content">
        <header className="gh-top">
          <button type="button" className="gh-top-btn" onClick={openMyRoom} aria-label={myRoom ? "Open my room" : "Create my room"}>
            <Home size={26} strokeWidth={2.3} />
          </button>
          <div className="gh-top-tabs" role="tablist">
            {(["mine", "popular"] as const).map(t => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={topTab === t}
                className={`gh-top-tab${topTab === t ? " active" : ""}`}
                onClick={() => setTopTab(t)}
              >
                {t === "mine" ? "Mine" : "Popular"}
              </button>
            ))}
          </div>
          <div className="gh-top-right">
            <button type="button" className="gh-top-btn" onClick={onNotifications} aria-label="Notifications">
              <Bell size={22} strokeWidth={2.3} />
              {unreadCount > 0 && <span className="gh-top-dot">{unreadCount > 9 ? "9+" : unreadCount}</span>}
            </button>
            <button type="button" className="gh-top-btn" onClick={onSearch} aria-label="Search">
              <Search size={25} strokeWidth={2.5} />
            </button>
          </div>
        </header>

        <div className="gh-banner">
          <BannerCarousel />
        </div>

        <div className="gh-trio">
          <button type="button" className="gh-trio-card gh-trio-card--rank" onClick={openRanking}>
            <span className="gh-trio-title"><Crown size={17} fill="currentColor" /> Ranking</span>
            <span className="gh-trio-art">🏆</span>
          </button>
          <button type="button" className="gh-trio-card gh-trio-card--family" onClick={onOpenFamily}>
            <span className="gh-trio-title"><Users size={17} fill="currentColor" /> Family</span>
            <span className="gh-trio-art">👑</span>
          </button>
          <button type="button" className="gh-trio-card gh-trio-card--cp" onClick={onSearch}>
            <span className="gh-trio-title"><HeartHandshake size={17} /> CP / Friend</span>
            <span className="gh-trio-art">💞</span>
          </button>
        </div>

        <div className="gh-filters">
          {FILTERS.map(f => (
            <button
              key={f.id}
              type="button"
              aria-pressed={filter === f.id}
              className={`gh-filter${filter === f.id ? " active" : ""}`}
              onClick={() => setFilter(f.id)}
            >
              <f.icon size={17} fill="currentColor" />
              {f.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="gh-grid">
            {[0, 1, 2, 3].map(i => <div key={i} className="gh-room-skeleton" />)}
          </div>
        ) : visible.length === 0 ? (
          <div className="gh-empty">
            <span className="gh-empty-icon"><Mic size={26} /></span>
            <p>{topTab === "mine" ? "You have no rooms here yet." : "No rooms are live right now."}</p>
            {!myRoom && (
              <button type="button" className="gh-empty-btn" onClick={() => setShowCreate(true)}>Create Room</button>
            )}
          </div>
        ) : (
          <div className="gh-grid">
            {visible.map(room => (
              <RoomCard key={room.id} room={room} onOpen={() => onJoinRoom(room)} />
            ))}
          </div>
        )}

        <div style={{ height: 110 }} />
      </div>

      {showCreate && (
        <CreateRoomSheet
          user={user}
          onClose={() => setShowCreate(false)}
          onCreated={room => { setShowCreate(false); onJoinRoom(room); }}
        />
      )}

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
