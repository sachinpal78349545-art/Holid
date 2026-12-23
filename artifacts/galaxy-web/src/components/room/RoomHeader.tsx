import React, { useState } from "react";
import {
  Wallet, Share2, Power, Trophy, Users, Settings,
  ChevronRight, ArrowLeft, X, Circle, CheckCircle2,
  UserRound, UserX, Lock, Image as ImageIcon
} from "lucide-react";
import { Room } from "./types";

interface RoomHeaderProps {
  room: Room;
  myRole: "owner" | "admin" | "user";
  liveCount: number;
  elapsed: string;
  hasControl: boolean;
  onOpenControlPanel: () => void;
  onShowUsersPanel: () => void;
  onShowCloseMenu: () => void;
  onLoadLeaderboard: () => void;
  onShare: () => void;
  onShowMoreMenu?: () => void;
}

type Tab = "profile" | "member" | "events";
type Page = "none" | "settings" | "theme" | "password" | "blocked";

const themes = [
  {
    name: "Cosmic Purple",
    bg: "linear-gradient(145deg,#17113d,#6629a4,#10152d)",
  },
  {
    name: "Ocean Blue",
    bg: "linear-gradient(145deg,#071c3c,#075985,#10152d)",
  },
  {
    name: "Dark Black",
    bg: "linear-gradient(145deg,#080808,#292929,#111111)",
  },
  {
    name: "Royal Gold",
    bg: "linear-gradient(145deg,#24150a,#67420e,#17100a)",
  },
  {
    name: "Rose Pink",
    bg: "linear-gradient(145deg,#3b102b,#9d2869,#1c1027)",
  },
  {
    name: "Emerald Green",
    bg: "linear-gradient(145deg,#062c24,#08745b,#101d1b)",
  },
];

export default function RoomHeader({
  room,
  myRole,
  liveCount,
  onShowCloseMenu,
  onShare,
  onLoadLeaderboard,
  onOpenControlPanel,
  onShowUsersPanel,
}: RoomHeaderProps) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("profile");
  const [page, setPage] = useState<Page>("none");

  const [roomName, setRoomName] = useState(room.name || "Nimo Chat Room");
  const [announcement, setAnnouncement] = useState(
    "🇮🇳 Welcome to join my party!"
  );
  const [welcomeNotice, setWelcomeNotice] = useState("");
  const [roomPhoto, setRoomPhoto] = useState(room.roomAvatar || "");
  const [micCount, setMicCount] = useState(20);
  const [micPickerOpen, setMicPickerOpen] = useState(false);
  const [micPermission, setMicPermission] = useState(true);
  const [roomPassword, setRoomPassword] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [selectedTheme, setSelectedTheme] = useState("Cosmic Purple");
  const [blockedUsers, setBlockedUsers] = useState<string[]>([]);
  const [toast, setToast] = useState("");

  const previewUsers = Object.values(room.roomUsers || {}).slice(0, 1);
  const avatarEmoji = room.coverEmoji || "🎵";
  const roomId = String(room.id || "").slice(5, 14).toUpperCase();

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const editName = () => {
    const value = window.prompt("Enter new room name:", roomName);
    if (value?.trim()) {
      setRoomName(value.trim());
      notify("Room name updated");
    }
  };

  const editAnnouncement = () => {
    const value = window.prompt("Enter announcement:", announcement);
    if (value?.trim()) {
      setAnnouncement(value.trim());
      notify("Announcement updated");
    }
  };

  const editWelcome = () => {
    const value = window.prompt("Enter welcome notice:", welcomeNotice);
    if (value !== null) {
      setWelcomeNotice(value.trim());
      notify("Welcome notice updated");
    }
  };

  const changePhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      notify("Please select an image");
      return;
    }
    setRoomPhoto(URL.createObjectURL(file));
    notify("Room photo updated");
  };

  const savePassword = () => {
    if (passwordInput.trim().length < 4) {
      notify("Password must be at least 4 characters");
      return;
    }
    setRoomPassword(passwordInput.trim());
    setPasswordInput("");
    setPage("none");
    notify("Room password saved");
  };

  const removePassword = () => {
    setRoomPassword("");
    setPasswordInput("");
    setPage("none");
    notify("Room password removed");
  };

  const selectTheme = (theme: (typeof themes)[number]) => {
    setSelectedTheme(theme.name);
    notify(theme.name + " theme selected");
  };

  const closeAll = () => {
    setPage("none");
    setMicPickerOpen(false);
  };

  const panelStyle: React.CSSProperties = {
    position: "fixed",
    left: "50%",
    bottom: 0,
    transform: "translateX(-50%)",
    width: "100%",
    maxWidth: 430,
    height: "78%",
    background: "#252526",
    borderRadius: "22px 22px 0 0",
    zIndex: 51,
    display: "flex",
    flexDirection: "column",
    color: "white",
    borderTop: "1px solid #ffffff18",
    overflow: "hidden",
  };

  const pageStyle: React.CSSProperties = {
    position: "fixed",
    inset: 0,
    left: "50%",
    transform: "translateX(-50%)",
    width: "100%",
    maxWidth: 430,
    height: "100dvh",
    background: "#1c1c1e",
    zIndex: 65,
    color: "white",
    display: "flex",
    flexDirection: "column",
    overflowY: "auto",
  };

  const rowStyle: React.CSSProperties = {
    width: "100%",
    padding: "17px 16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    color: "white",
    borderBottom: "1px solid #ffffff0d",
    textAlign: "left",
    fontSize: 14,
  };

  const sectionStyle: React.CSSProperties = {
    background: "#2c2c2e",
    borderRadius: 16,
    overflow: "hidden",
    marginBottom: 14,
  };

  const pageHeader = (title: string, back: () => void) => (
    <div
      style={{
        height: 58,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        borderBottom: "1px solid #ffffff0d",
        position: "relative",
        flexShrink: 0,
      }}
    >
      <button
        onClick={back}
        style={{ position: "absolute", left: 17, color: "white" }}
      >
        <ArrowLeft size={23} />
      </button>
      <strong style={{ fontSize: 17 }}>{title}</strong>
    </div>
  );

  return (
    <>
      {/* ORIGINAL ROOM HEADER */}
      <div
        style={{
          position: "absolute",
          zIndex: 2,
          top: 18,
          left: 14,
          right: 14,
          color: "white",
        }}
      >
        <button
          onClick={() => {
            setActiveTab("profile");
            setProfileOpen(true);
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            background: "#14283e9e",
            border: "1px solid #ffffff25",
            borderRadius: 28,
            padding: "8px 12px",
            width: "58%",
            backdropFilter: "blur(10px)",
            cursor: "pointer",
            color: "white",
            textAlign: "left",
          }}
        >
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: "50%",
              flexShrink: 0,
              border: "2px solid #ffffff55",
              overflow: "hidden",
              background: "linear-gradient(135deg,#7c3aed,#4c1d95)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 24,
            }}
          >
            {roomPhoto ? (
              <img
                src={roomPhoto}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : avatarEmoji}
          </div>

          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 20,
                fontWeight: "bold",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {roomName}
            </div>
            <div style={{ fontSize: 14, opacity: 0.8, marginTop: 4 }}>
              ID: {roomId}
            </div>
          </div>
        </button>

        {/* TOP ACTIONS */}
        <div
          style={{
            position: "absolute",
            right: 2,
            top: 18,
            display: "flex",
            gap: 20,
            alignItems: "center",
          }}
        >
          <Wallet size={24} strokeWidth={2} style={{ cursor: "pointer" }} />
          <Share2
            size={24}
            strokeWidth={2}
            style={{ cursor: "pointer" }}
            onClick={onShare}
          />
          <Power
            size={24}
            strokeWidth={2}
            style={{ cursor: "pointer", color: "#ff7a7a" }}
            onClick={onShowCloseMenu}
          />
        </div>

        {/* TROPHY BAR */}
        <button
          onClick={onLoadLeaderboard}
          style={{
            marginTop: 10,
            background: "#172b40a8",
            borderRadius: "0 30px 30px 0",
            padding: "10px 14px",
            width: 155,
            fontSize: 18,
            color: "#ffe64d",
            fontWeight: "bold",
            display: "flex",
            alignItems: "center",
            gap: 6,
            backdropFilter: "blur(8px)",
          }}
        >
          <Trophy size={18} strokeWidth={2.2} />
          {(liveCount * 0.95 + 7.23).toFixed(2)}K
        </button>

        {/* PEOPLE PILL */}
        <button
          onClick={onShowUsersPanel}
          style={{
            position: "absolute",
            right: 5,
            top: 88,
            display: "flex",
            alignItems: "center",
            gap: 8,
            background: "#ffffff20",
            padding: "5px 10px",
            borderRadius: 30,
            backdropFilter: "blur(8px)",
            color: "white",
          }}
        >
          {previewUsers.length > 0 && previewUsers[0]?.avatar ? (
            <img
              src={previewUsers[0].avatar}
              alt=""
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                objectFit: "cover",
              }}
            />
          ) : (
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: "50%",
                background: "#4c1d95",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Users size={16} />
            </div>
          )}
          <span style={{ fontSize: 16, fontWeight: "bold" }}>{liveCount}</span>
        </button>
      </div>

      {/* PROFILE BACKDROP */}
      {profileOpen && (
        <>
          <div
            onClick={() => setProfileOpen(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,.7)",
              zIndex: 50,
            }}
          />

          {/* PROFILE SHEET */}
          <div style={panelStyle}>
            <div style={{ display: "flex", justifyContent: "center", paddingTop: 12 }}>
              <div
                style={{
                  width: 40,
                  height: 4,
                  borderRadius: 10,
                  background: "#ffffff55",
                }}
              />
            </div>

            {/* ROOM INFO */}
            <div
              style={{
                padding: "17px 16px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 12,
                    background: "linear-gradient(135deg,#172554,#581c87)",
                    border: "1px solid #38bdf866",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    fontSize: 25,
                  }}
                >
                  {roomPhoto ? (
                    <img
                      src={roomPhoto}
                      alt=""
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    avatarEmoji
                  )}
                </div>

                <div>
                  <div style={{ fontSize: 19, fontWeight: 700 }}>{roomName}</div>
                  <div
                    style={{
                      display: "flex",
                      gap: 17,
                      marginTop: 8,
                      fontSize: 11,
                      color: "#999",
                    }}
                  >
                    <span>Member: {liveCount}</span>
                    <span>Followers: 1</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setPage("settings")}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "#3a3a3c",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <Settings size={22} />
              </button>
            </div>

            {/* TABS */}
            <div
              style={{
                display: "flex",
                gap: 32,
                padding: "0 24px",
                borderBottom: "1px solid #ffffff15",
              }}
            >
              {(["profile", "member", "events"] as Tab[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  style={{
                    position: "relative",
                    paddingBottom: 13,
                    color: activeTab === tab ? "#fbbf24" : "#999",
                    fontSize: 14,
                    fontWeight: activeTab === tab ? 600 : 400,
                    textTransform: "capitalize",
                  }}
                >
                  {tab}
                  {activeTab === tab && (
                    <span
                      style={{
                        position: "absolute",
                        bottom: 0,
                        left: "50%",
                        transform: "translateX(-50%)",
                        width: 28,
                        height: 4,
                        borderRadius: 8,
                        background: "#fbbf24",
                      }}
                    />
                  )}
                </button>
              ))}
            </div>

            {/* TAB CONTENT */}
            <div style={{ flex: 1, overflowY: "auto", padding: "22px 20px" }}>
              {activeTab === "profile" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 27 }}>
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>
                      <span style={{ color: "#fbbf24", marginRight: 9 }}>●</span>
                      Announcement
                    </div>
                    <p
                      style={{
                        paddingLeft: 14,
                        marginTop: 12,
                        fontSize: 13,
                        color: "#ccc",
                      }}
                    >
                      {announcement}
                    </p>
                  </div>

                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>
                      <span style={{ color: "#fbbf24", marginRight: 9 }}>●</span>
                      Country
                    </div>
                    <div
                      style={{
                        paddingLeft: 14,
                        marginTop: 12,
                        fontSize: 13,
                        color: "#ccc",
                      }}
                    >
                      🇮🇳 India
                    </div>
                  </div>

                  <button
                    onClick={() => notify("Top supporters list")}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      color: "white",
                      fontSize: 14,
                    }}
                  >
                    <span>
                      <span style={{ color: "#fbbf24", marginRight: 9 }}>●</span>
                      Supporters
                    </span>
                    <ChevronRight size={16} color="#888" />
                  </button>
                </div>
              )}

              {activeTab === "member" && (
                <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 17 }}>
                      <span style={{ color: "#fbbf24", marginRight: 9 }}>●</span>
                      Owner
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: "50%",
                          background: "linear-gradient(135deg,#1d4ed8,#7e22ce)",
                          display: "grid",
                          placeItems: "center",
                          fontWeight: 700,
                        }}
                      >
                        MA
                      </div>
                      <div>
                        <div style={{ fontSize: 13 }}>👑 Owner (You)</div>
                        <div style={{ fontSize: 11, color: "#888", marginTop: 5 }}>
                          ID: {roomId}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <div style={{ fontWeight: 600, marginBottom: 12 }}>
                      <span style={{ color: "#fbbf24", marginRight: 9 }}>●</span>
                      Admin (0)
                    </div>
                    <div style={{ fontSize: 12, color: "#888" }}>
                      No admins promoted yet.
                    </div>
                  </div>

                  <div style={{ fontWeight: 600 }}>
                    <span style={{ color: "#fbbf24", marginRight: 9 }}>●</span>
                    Room members (0)
                  </div>
                </div>
              )}

              {activeTab === "events" && (
                <div>
                  <div style={{ fontWeight: 600 }}>
                    <span style={{ color: "#fbbf24", marginRight: 9 }}>●</span>
                    Events
                  </div>
                  <p style={{ paddingLeft: 14, marginTop: 14, fontSize: 13, color: "#888" }}>
                    No active events in this room right now.
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* SETTINGS PAGE */}
      {page === "settings" && (
        <div style={pageStyle}>
          {pageHeader("Settings", () => setPage("none"))}

          <div style={{ padding: 13, overflowY: "auto" }}>
            <button
              onClick={() => document.getElementById("room-photo-input")?.click()}
              style={{
                ...rowStyle,
                ...sectionStyle,
                padding: 16,
                borderRadius: 16,
              }}
            >
              <span>Profile</span>
              <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {roomPhoto ? (
                  <img
                    src={roomPhoto}
                    alt=""
                    style={{ width: 44, height: 44, borderRadius: 9, objectFit: "cover" }}
                  />
                ) : (
                  <ImageIcon size={25} />
                )}
                <ChevronRight size={15} color="#888" />
              </span>
            </button>

            <input
              id="room-photo-input"
              type="file"
              accept="image/*"
              onChange={changePhoto}
              style={{ display: "none" }}
            />

            <div style={sectionStyle}>
              <button onClick={editName} style={rowStyle}>
                <span>Room name</span>
                <span style={{ color: "#aaa", display: "flex", gap: 8, alignItems: "center" }}>
                  {roomName} <ChevronRight size={14} />
                </span>
              </button>

              <button onClick={editAnnouncement} style={rowStyle}>
                <span>Announcement</span>
                <ChevronRight size={14} color="#888" />
              </button>

              <button onClick={editWelcome} style={rowStyle}>
                <span>Welcome notice</span>
                <ChevronRight size={14} color="#888" />
              </button>

              <button onClick={() => setPage("theme")} style={rowStyle}>
                <span>Theme</span>
                <ChevronRight size={14} color="#888" />
              </button>

              <button onClick={() => setPage("password")} style={rowStyle}>
                <span>Room password</span>
                <span style={{ display: "flex", alignItems: "center", gap: 8, color: "#aaa" }}>
                  {roomPassword ? "On" : "Off"} <ChevronRight size={14} />
                </span>
              </button>

              <button
                onClick={() => setMicPickerOpen(true)}
                style={{ ...rowStyle, borderBottom: "none" }}
              >
                <span>Mic Count</span>
                <span style={{ display: "flex", alignItems: "center", gap: 8, color: "#aaa" }}>
                  {micCount} <ChevronRight size={14} />
                </span>
              </button>
            </div>

            <div style={sectionStyle}>
              <div style={rowStyle}>
                <span>Mic permission</span>
                <button
                  onClick={() => {
                    setMicPermission(!micPermission);
                    notify(micPermission ? "Mic permission disabled" : "Mic permission enabled");
                  }}
                  style={{
                    width: 48,
                    height: 27,
                    borderRadius: 30,
                    background: micPermission ? "#10b981" : "#3a3a3c",
                    padding: 3,
                    display: "flex",
                    justifyContent: micPermission ? "flex-end" : "flex-start",
                    alignItems: "center",
                  }}
                >
                  <span
                    style={{
                      width: 21,
                      height: 21,
                      borderRadius: "50%",
                      background: "white",
                    }}
                  />
                </button>
              </div>

              <button
                onClick={() => setPage("blocked")}
                style={{ ...rowStyle, borderBottom: "none" }}
              >
                <span>Blocked list</span>
                <span style={{ display: "flex", alignItems: "center", gap: 8, color: "#aaa" }}>
                  {blockedUsers.length} <ChevronRight size={14} />
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THEME PAGE */}
      {page === "theme" && (
        <div style={pageStyle}>
          {pageHeader("Room Theme", () => setPage("settings"))}

          <div style={{ padding: 16 }}>
            <p style={{ color: "#999", fontSize: 13, marginBottom: 20 }}>
              Choose your room theme
            </p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 14,
              }}
            >
              {themes.map((theme) => (
                <button
                  key={theme.name}
                  onClick={() => selectTheme(theme)}
                  style={{
                    background: "#2c2c2e",
                    borderRadius: 15,
                    padding: 11,
                    border:
                      selectedTheme === theme.name
                        ? "2px solid #fbbf24"
                        : "2px solid transparent",
                    textAlign: "left",
                    color: "white",
                  }}
                >
                  <div
                    style={{
                      height: 75,
                      borderRadius: 11,
                      background: theme.bg,
                      marginBottom: 10,
                    }}
                  />
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: 12,
                    }}
                  >
                    {theme.name}
                    {selectedTheme === theme.name ? (
                      <CheckCircle2 size={17} color="#fbbf24" />
                    ) : (
                      <Circle size={17} color="#777" />
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* PASSWORD PAGE */}
      {page === "password" && (
        <div style={pageStyle}>
          {pageHeader("Room Password", () => setPage("settings"))}

          <div style={{ padding: 20 }}>
            <div
              style={{
                background: "#2c2c2e",
                borderRadius: 18,
                padding: 20,
              }}
            >
              <div style={{ textAlign: "center", marginBottom: 22 }}>
                <Lock size={34} color="#fbbf24" style={{ margin: "0 auto 12px" }} />
                <h3 style={{ fontWeight: 600 }}>Protect your room</h3>
                <p style={{ fontSize: 11, color: "#999", marginTop: 8 }}>
                  Users must enter this password before joining your room.
                </p>
              </div>

              <label style={{ fontSize: 13, color: "#ccc" }}>
                Set room password
              </label>
              <input
                type="password"
                maxLength={20}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter new password"
                style={{
                  width: "100%",
                  marginTop: 9,
                  padding: 15,
                  borderRadius: 12,
                  background: "#414144",
                  color: "white",
                  outline: "none",
                  border: "1px solid #ffffff15",
                }}
              />

              <button
                onClick={savePassword}
                style={{
                  width: "100%",
                  marginTop: 18,
                  padding: 13,
                  borderRadius: 12,
                  background: "#f59e0b",
                  color: "black",
                  fontWeight: 700,
                }}
              >
                Save Password
              </button>

              <button
                onClick={removePassword}
                style={{
                  width: "100%",
                  marginTop: 11,
                  padding: 13,
                  borderRadius: 12,
                  background: "#414144",
                }}
              >
                Remove Password
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BLOCKED LIST PAGE */}
      {page === "blocked" && (
        <div style={pageStyle}>
          {pageHeader("Blocked list", () => setPage("settings"))}

          <div style={{ padding: 16 }}>
            <p style={{ fontSize: 11, color: "#999", marginBottom: 18 }}>
              Members kicked by the room owner or admin appear here.
            </p>

            {blockedUsers.length === 0 ? (
              <div style={{ textAlign: "center", paddingTop: 65, color: "#888" }}>
                <UserX size={38} style={{ margin: "0 auto 15px" }} />
                <p style={{ fontSize: 13 }}>No blocked members</p>
                <p style={{ fontSize: 11, marginTop: 8 }}>
                  Kicked member IDs will appear here.
                </p>
              </div>
            ) : (
              blockedUsers.map((id) => (
                <div
                  key={id}
                  style={{
                    background: "#2c2c2e",
                    borderRadius: 12,
                    padding: 14,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 10,
                  }}
                >
                  <div>
                    <div style={{ fontSize: 13 }}>Member ID</div>
                    <div style={{ fontSize: 11, color: "#999", marginTop: 5 }}>
                      {id}
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setBlockedUsers((old) => old.filter((x) => x !== id));
                      notify("Member restored");
                    }}
                    style={{
                      background: "#059669",
                      padding: "9px 15px",
                      borderRadius: 8,
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  >
                    Restore
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MIC COUNT PICKER */}
      {micPickerOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setMicPickerOpen(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "#000b",
            zIndex: 90,
          }}
        >
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: "50%",
              transform: "translateX(-50%)",
              width: "100%",
              maxWidth: 430,
              background: "#252526",
              borderRadius: "22px 22px 0 0",
              padding: 20,
              borderTop: "1px solid #ffffff18",
            }}
          >
            <div
              style={{
                width: 40,
                height: 4,
                background: "#ffffff55",
                borderRadius: 8,
                margin: "0 auto 18px",
              }}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 7,
              }}
            >
              <h3 style={{ fontSize: 18, fontWeight: 600 }}>Mic Count</h3>
              <button
                onClick={() => setMicPickerOpen(false)}
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: "#3a3a3c",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <X size={17} />
              </button>
            </div>

            <p style={{ fontSize: 11, color: "#999", marginBottom: 16 }}>
              Select mic seats for your room
            </p>

            {[10, 15, 20].map((count) => (
              <button
                key={count}
                onClick={() => {
                  setMicCount(count);
                  setMicPickerOpen(false);
                  notify("Mic Count updated to " + count);
                }}
                style={{
                  width: "100%",
                  background: "#3a3a3c",
                  padding: 15,
                  borderRadius: 12,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 9,
                  fontSize: 14,
                }}
              >
                {count} Mics
                {micCount === count ? (
                  <CheckCircle2 size={19} color="#fbbf24" />
                ) : (
                  <Circle size={19} color="#999" />
                )}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div
          style={{
            position: "fixed",
            top: 32,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 100,
            background: "#080808ee",
            border: "1px solid #fbbf2466",
            borderRadius: 30,
            padding: "11px 20px",
            fontSize: 12,
            color: "#fde68a",
            whiteSpace: "nowrap",
          }}
        >
          {toast}
        </div>
      )}
    </>
  );
}
