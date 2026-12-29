import { useState, useEffect, useRef } from "react";
import { onAuthStateChanged, User as FBUser, getRedirectResult, signOut } from "firebase/auth";
import { ref as dbRef, onValue } from "firebase/database";
import { auth, db } from "./lib/firebase";
import { ErrorBoundary } from "./components/ErrorBoundary";
import {
  UserProfile,
  initUser,
  subscribeUser,
  setupOnlinePresence,
  claimDailyReward,
  isUserBanned,
  getBanTimeRemaining,
  isSuperAdmin as checkSuperAdmin,
} from "./lib/userService";
import { Room, subscribeMaintenanceMode, getAutoEntryRoom, createRoom } from "./lib/roomService";
import { subscribeConversations, Conversation } from "./lib/chatService";
import {
  Notification,
  subscribeNotifications,
  GlobalAlert,
  subscribeGlobalAlerts,
} from "./lib/notificationService";
import { ToastProvider, useToast } from "./lib/toastContext";
import AuthPage from "./pages/AuthPage";
import HomePage from "./pages/HomePage";
import RoomsPage from "./pages/RoomsPage";
import VoiceRoomPage from "./pages/VoiceRoomPage";
import ChatsPage from "./pages/ChatsPage";
import ProfilePage from "./pages/ProfilePage";
import EditProfilePage from "./pages/EditProfilePage";
import NotificationPage from "./pages/NotificationPage";
import SearchPage from "./pages/SearchPage";
import ExplorePage from "./pages/ExplorePage";
import RechargePage from "./pages/RechargePage";
import AdminRechargePage from "./pages/AdminRechargePage";
import UserSetupPage from "./pages/UserSetupPage";
import "./index.css";

type NavPage =
  | "home"
  | "rooms"
  | "chats"
  | "moment"
  | "mine"
  | "notifications"
  | "search"
  | "explore"
  | "recharge"
  | "admin-recharge";

// ✅ Exact filenames from public/ folder (.jpg, case-sensitive)
const NAV = [
  { id: "home", img: "/Home.icon.png", label: "Home" },
  { id: "explore", img: "/Explore.Icon.png", label: "Explore" },
  { id: "rooms", img: "", label: "" },
  { id: "chats", img: "/Chat.icon.png", label: "Chat" },
  { id: "mine", img: "/Mine.icon.png", label: "Mine" },
] as const;

function makeFallbackProfile(u: FBUser): UserProfile {
  return {
    uid: u.uid,
    name: u.displayName || "User",
    avatar: u.photoURL || "👤",
    email: u.email || "",
    level: 1,
    xp: 0,
    coins: 0,
    profileCompleted: true,
  } as unknown as UserProfile;
}

function AppInner() {
  const [fbUser, setFbUser] = useState<FBUser | null | undefined>(undefined);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [page, setPage] = useState<NavPage>("home");
  const [chatTargetUid, setChatTargetUid] = useState<string | null>(null);
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [passwordPrompt, setPasswordPrompt] = useState<{ room: Room; pwd: string } | null>(null);
  const [chatActive, setChatActive] = useState(false);
  const [globalAlerts, setGlobalAlerts] = useState<GlobalAlert[]>([]);
  const [maintenance, setMaintenance] = useState<{ enabled: boolean; message: string } | null>(null);
  const [subPage, setSubPage] = useState<string | null>(null);
  const [viewedProfile, setViewedProfile] = useState<UserProfile | null>(null);

  const [loadingStage, setLoadingStage] = useState("Checking account...");
  const [showStuckHelp, setShowStuckHelp] = useState(false);

  const presenceCleanup = useRef<(() => void) | null>(null);
  const userSubCleanup = useRef<(() => void) | null>(null);
  const notifSubCleanup = useRef<(() => void) | null>(null);
  const alertSubCleanup = useRef<(() => void) | null>(null);
  const maintSubCleanup = useRef<(() => void) | null>(null);
  const isInitialized = useRef(false);
  const pageHistoryRef = useRef<NavPage[]>(["home"]);

  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [isPipMode, setIsPipMode] = useState(false);
  const { showToast } = useToast();

  useEffect(() => {
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "#EAE6FF");
  }, []);

  useEffect(() => {
    getRedirectResult(auth).catch(console.error);
  }, []);

  // Connection with grace period
  useEffect(() => {
    let mounted = true;
    let unsub: (() => void) | null = null;
    let graceTimer: ReturnType<typeof setTimeout> | null = null;

    const clearGrace = () => {
      if (graceTimer) {
        clearTimeout(graceTimer);
        graceTimer = null;
      }
    };
    const handleOnline = () => {
      clearGrace();
      if (mounted) setIsOnline(true);
    };
    const handleOffline = () => {
      clearGrace();
      if (mounted) setIsOnline(false);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const connRef = dbRef(db, ".info/connected");
    unsub = onValue(connRef, (snap) => {
      if (!mounted) return;
      if (snap.val() === true) {
        clearGrace();
        setIsOnline(true);
      } else {
        const navOnline = typeof navigator === "undefined" ? true : navigator.onLine !== false;
        if (!navOnline) {
          clearGrace();
          setIsOnline(false);
        } else if (!graceTimer) {
          graceTimer = setTimeout(() => {
            if (mounted) setIsOnline(false);
            graceTimer = null;
          }, 6000);
        }
      }
    });

    return () => {
      mounted = false;
      clearGrace();
      if (unsub) unsub();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Browser back handler
  useEffect(() => {
    window.history.pushState({ page: "home" }, "");
    const handlePop = () => {
      const hist = pageHistoryRef.current;
      if (hist.length > 1) {
        hist.pop();
        const prev = hist[hist.length - 1];
        setPage(prev);
        setSubPage(null);
        setViewedProfile(null);
        if (prev !== "chats") {
          setChatTargetUid(null);
          setChatActive(false);
        }
      }
      window.history.pushState({ page: hist[hist.length - 1] ?? "home" }, "");
    };
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, []);

  // AUTH FLOW
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setFbUser(u);
        setLoadingStage("Loading your profile...");
        const helpTimer = setTimeout(() => setShowStuckHelp(true), 12000);

        if (isInitialized.current) {
          setAuthLoading(false);
          clearTimeout(helpTimer);
          return;
        }
        isInitialized.current = true;

        userSubCleanup.current?.();
        userSubCleanup.current = subscribeUser(u.uid, (up) => {
          if (up) {
            setProfile(up);
            setAuthLoading(false);
            setLoadingStage("Ready!");
            clearTimeout(helpTimer);
          }
        });
        presenceCleanup.current = setupOnlinePresence(u.uid);
        notifSubCleanup.current = subscribeNotifications(u.uid, setNotifications);
        alertSubCleanup.current?.();
        alertSubCleanup.current = subscribeGlobalAlerts(setGlobalAlerts);
        maintSubCleanup.current?.();
        maintSubCleanup.current = subscribeMaintenanceMode(setMaintenance);

        const safetyTimeout = setTimeout(() => {
          setProfile((prev) => prev || makeFallbackProfile(u));
          setAuthLoading(false);
          setLoadingStage("Connected (offline)");
          showToast("Connection slow — using offline profile", "info");
        }, 8000);

        initUser(u.uid, u.displayName || "Space Traveler", u.email || "", u.photoURL || "\u{1F30C}")
          .then((p) => {
            clearTimeout(safetyTimeout);
            clearTimeout(helpTimer);
            setProfile(p);
            setAuthLoading(false);
            setLoadingStage("Ready!");

            claimDailyReward(u.uid, p)
              .then((reward) => {
                if (reward) {
                  showToast(
                    `Daily reward: +${reward.coins} coins! (Day ${reward.streak} streak)`,
                    "success",
                    "\u{1F381}"
                  );
                }
              })
              .catch(() => {});

            try {
              if (checkSuperAdmin(p)) {
                import("./lib/roomService")
                  .then(({ wipeDummyRooms }) => wipeDummyRooms().catch(console.error))
                  .catch(() => {});
              }
            } catch {}

            getAutoEntryRoom()
              .then(async (autoRoom) => {
                if (autoRoom) {
                  try {
                    const { ref, get } = await import("firebase/database");
                    const roomSnap = await get(ref(db, `rooms/${autoRoom}`));
                    if (roomSnap.exists()) {
                      const room = { ...roomSnap.val(), id: autoRoom } as Room;
                      setActiveRoom(room);
                      setPage("rooms");
                    }
                  } catch {}
                }
              })
              .catch(() => {});
          })
          .catch(() => {
            clearTimeout(safetyTimeout);
            clearTimeout(helpTimer);
            setProfile((prev) => prev || makeFallbackProfile(u));
            setAuthLoading(false);
            setLoadingStage("Connected (offline)");
            showToast("Connection error — using offline profile", "info");
          });
      } else {
        isInitialized.current = false;
        setFbUser(null);
        setProfile(null);
        setAuthLoading(false);
        setLoadingStage("Checking account...");
        setShowStuckHelp(false);

        userSubCleanup.current?.();
        userSubCleanup.current = null;
        presenceCleanup.current?.();
        notifSubCleanup.current?.();
        notifSubCleanup.current = null;
        alertSubCleanup.current?.();
        alertSubCleanup.current = null;
        maintSubCleanup.current?.();
        maintSubCleanup.current = null;
      }
    });

    return () => {
      unsub();
      userSubCleanup.current?.();
      presenceCleanup.current?.();
      notifSubCleanup.current?.();
      alertSubCleanup.current?.();
      maintSubCleanup.current?.();
    };
  }, []);

  const unreadNotifCount = notifications.filter((n) => !n.read).length;

  const handleCreateRoom = async () => {
    if (!profile) return;
    try {
      showToast("Creating room...", "info", "🎙️");
      const room = await createRoom(
        profile.uid,
        profile.name || "User",
        profile.avatar || "🎙️",
        `${profile.name || "User"}'s Room`,
        "Music"
      );
      setActiveRoom(room);
      setIsPipMode(false);
    } catch (err: any) {
      if (err?.message === "ALREADY_HAS_ROOM") {
        showToast("You already have an active room!", "info", "🎙️");
        changePage("rooms");
      } else {
        showToast("Couldn't create room. Try again!", "error");
      }
    }
  };

  const changePage = (p: NavPage) => {
    if (p === page && !subPage && !viewedProfile) return;
    if (p !== "chats") {
      setChatTargetUid(null);
      setChatActive(false);
    }
    setSubPage(null);
    setViewedProfile(null);
    setPage(p);
    pageHistoryRef.current.push(p);
    window.history.pushState({ page: p }, "");
  };

  const handleTaskAction = (taskId: string) => {
    switch (taskId) {
      case "send_messages":
        changePage("chats");
        break;
      case "join_room":
      case "send_gift":
        changePage("rooms");
        break;
      case "login_daily":
        showToast("Daily login is completed automatically.", "info");
        break;
      default:
        showToast("Complete this action in the app to earn the reward.", "info");
    }
  };

  const bgStyle: React.CSSProperties = {
    background: `linear-gradient(rgba(255,255,255,0.35), rgba(246,243,255,0.45)), url('/login-bg.jpg') center/cover no-repeat fixed`,
    backgroundColor: "#EAE6FF",
  };

  if (authLoading) {
    return (
      <div className="app-wrapper" style={bgStyle}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 16,
            color: "#5b21b6",
            justifyContent: "center",
            minHeight: "100vh",
            padding: "0 24px",
            textAlign: "center",
          }}
        >
          <img
            src="/nimo-logo.png"
            alt="Galaxy Voice chat"
            style={{
              width: 92,
              height: 92,
              borderRadius: 24,
              objectFit: "cover",
              border: "2px solid rgba(255,255,255,0.85)",
              boxShadow: "0 14px 34px rgba(80,40,160,0.25)",
            }}
          />
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 17,
              border: "3px solid rgba(124,58,237,0.2)",
              borderTopColor: "#7c3aed",
              animation: "spin 0.8s linear infinite",
            }}
          />
          <p style={{ fontSize: 13, fontWeight: 700, margin: 0 }}>Loading Galaxy Voice chat...</p>
          <p style={{ fontSize: 11, fontWeight: 600, color: "#7c3aed", opacity: 0.8, margin: 0 }}>
            {loadingStage}
          </p>

          {showStuckHelp && (
            <div
              style={{
                marginTop: 16,
                background: "rgba(255,255,255,0.9)",
                border: "1px solid rgba(124,58,237,0.3)",
                borderRadius: 16,
                padding: 16,
                maxWidth: 320,
              }}
            >
              <p style={{ fontSize: 12, color: "#4c1d95", fontWeight: 700, margin: "0 0 10px 0" }}>
                ⚠️ Loading is taking longer than usual.
              </p>
              <div style={{ display: "flex", gap: 8, flexDirection: "column" }}>
                <button
                  onClick={() => {
                    if (fbUser) {
                      setProfile(makeFallbackProfile(fbUser));
                      setAuthLoading(false);
                      showToast("Continuing in offline mode", "info");
                    }
                  }}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 12,
                    border: "none",
                    background: "linear-gradient(135deg, #7c3aed, #db2777)",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Continue in Offline Mode
                </button>
                <button
                  onClick={() => window.location.reload()}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 12,
                    border: "1px solid rgba(124,58,237,0.3)",
                    background: "rgba(255,255,255,0.6)",
                    color: "#5b21b6",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Reload Page
                </button>
                <button
                  onClick={async () => {
                    await signOut(auth);
                    isInitialized.current = false;
                    window.location.reload();
                  }}
                  style={{
                    padding: "10px 14px",
                    borderRadius: 12,
                    border: "1px solid rgba(239,68,68,0.3)",
                    background: "rgba(239,68,68,0.08)",
                    color: "#dc2626",
                    fontWeight: 700,
                    fontSize: 13,
                    cursor: "pointer",
                  }}
                >
                  Sign Out & Retry
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (!fbUser || !profile) {
    return (
      <div className="app-wrapper" style={bgStyle}>
        <div className="app-container">
          <AuthPage onDone={() => {}} />
        </div>
      </div>
    );
  }

  if (isUserBanned(profile)) {
    const banRemaining = getBanTimeRemaining(profile);
    return (
      <div className="app-wrapper" style={bgStyle}>
        <div
          className="app-container"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
            padding: 32,
            textAlign: "center",
          }}
        >
          <div
            style={{
              background: "rgba(255,255,255,0.9)",
              border: "2px solid rgba(255,60,60,0.3)",
              borderRadius: 24,
              padding: "40px 28px",
              maxWidth: 360,
              width: "100%",
              color: "#1B1638",
            }}
          >
            <div style={{ fontSize: 56, marginBottom: 16 }}>🚫</div>
            <h2 style={{ fontSize: 22, fontWeight: 900, color: "#dc2626", marginBottom: 8 }}>
              Account Suspended
            </h2>
            <p style={{ fontSize: 13, color: "rgba(27,22,56,0.7)", lineHeight: 1.6, marginBottom: 20 }}>
              Your account has been suspended due to a violation of our community guidelines.
            </p>
            {banRemaining && (
              <div
                style={{
                  background: "rgba(255,60,60,0.08)",
                  border: "1px solid rgba(255,60,60,0.2)",
                  borderRadius: 12,
                  padding: "12px 16px",
                  marginBottom: 20,
                }}
              >
                <p style={{ fontSize: 11, color: "#dc2626", marginBottom: 4 }}>Ban Duration</p>
                <p style={{ fontSize: 15, fontWeight: 700, color: "#dc2626" }}>{banRemaining}</p>
              </div>
            )}
            <button
              className="btn"
              onClick={() => signOut(auth)}
              style={{
                width: "100%",
                padding: "14px 0",
                borderRadius: 14,
                background: "rgba(255,60,60,0.15)",
                border: "1px solid rgba(255,60,60,0.3)",
                color: "#dc2626",
                fontWeight: 700,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (maintenance?.enabled && !checkSuperAdmin(profile)) {
    return (
      <div className="app-wrapper" style={bgStyle}>
        <div
          className="app-container"
          style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh" }}
        >
          <div style={{ textAlign: "center", padding: 32 }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🛠️</div>
            <h2 style={{ fontSize: 22, fontWeight: 900, color: "#6C5CE7", marginBottom: 8 }}>
              Under Maintenance
            </h2>
            <p style={{ fontSize: 14, color: "#4c1d95", lineHeight: 1.6 }}>
              {maintenance.message}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (profile.profileCompleted === false) {
    return (
      <div className="app-wrapper" style={bgStyle}>
        <UserSetupPage
          user={fbUser}
          onComplete={() => setProfile((prev) => (prev ? { ...prev, profileCompleted: true } : prev))}
        />
      </div>
    );
  }

  if (showEdit) {
    return (
      <div className="app-wrapper" style={bgStyle}>
        <div className="app-container">
          <EditProfilePage user={profile} onUpdate={setProfile} onBack={() => setShowEdit(false)} />
        </div>
      </div>
    );
  }

  const handleRoomLeave = () => {
    setActiveRoom(null);
    setIsPipMode(false);
    changePage("rooms");
  };

  if (activeRoom && !isPipMode) {
    return (
      <div className="app-wrapper">
        <ErrorBoundary
          fallback={
            <div
              style={{
                minHeight: "100vh",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                background: "linear-gradient(135deg,#0d001a,#1a0030)",
                color: "#fff",
                textAlign: "center",
                padding: 24,
              }}
            >
              <div style={{ fontSize: 52, marginBottom: 12 }}>🎙️</div>
              <h2 style={{ fontSize: 20, fontWeight: 700, color: "#a78bfa", marginBottom: 8 }}>
                Room error — connection lost
              </h2>
              <button
                onClick={handleRoomLeave}
                style={{
                  background: "linear-gradient(135deg,#7c3aed,#a855f7)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 24,
                  padding: "12px 28px",
                  fontSize: 14,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Back to Rooms
              </button>
            </div>
          }
        >
          <VoiceRoomPage
            roomId={activeRoom.id}
            user={profile}
            onLeave={handleRoomLeave}
            onMinimize={() => setIsPipMode(true)}
            enteredPassword={(activeRoom as any)._enteredPassword}
            onMessage={(uid) => {
              setActiveRoom(null);
              setChatTargetUid(uid);
              changePage("chats");
            }}
          />
        </ErrorBoundary>
      </div>
    );
  }

  const joinRoom = (room: Room) => {
    if (checkSuperAdmin(profile)) {
      setActiveRoom(room);
      return;
    }
    if (
      room.password &&
      room.password !== "" &&
      room.hostId !== profile.uid &&
      !(room.adminIds || []).includes(profile.uid)
    ) {
      if ((room as any)._enteredPassword) {
        setActiveRoom(room);
      } else {
        setPasswordPrompt({ room, pwd: "" });
      }
    } else {
      setActiveRoom(room);
    }
  };

  const browserOffline =
    typeof navigator !== "undefined" ? navigator.onLine === false : false;

  const isMainTab = ["home", "explore", "rooms", "chats", "mine"].includes(page);
  const showBottomNav = !chatActive && isMainTab && !subPage;

  return (
    <div className="app-wrapper" style={bgStyle}>
      {/* ✅ Fixed: move bottom spacing to scrollable pages, not the tab wrapper */}
      <style>{`
        .page-scroll {
          padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px)) !important;
        }
      `}</style>

      <div
        className="app-container"
        style={{
          paddingTop: "env(safe-area-inset-top, 0px)",
          background: "transparent",
        }}
      >
        {!isOnline && (
          <div
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 9999,
              background: "linear-gradient(90deg, #4c1d95, #6d28d9)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "8px 16px",
              paddingTop: "calc(8px + env(safe-area-inset-top, 0px))",
              maxWidth: 400,
              margin: "0 auto",
              pointerEvents: "none",
              borderRadius: "0 0 14px 14px",
            }}
          >
            <span style={{ fontSize: 14 }}>{browserOffline ? "📡" : "🔄"}</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>
              {browserOffline ? "No internet connection — reconnecting…" : "Reconnecting to server…"}
            </span>
          </div>
        )}

        {page === "rooms" && (
          <div
            className="global-top-tools"
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              right: 0,
              maxWidth: 400,
              margin: "0 auto",
              zIndex: 100,
              display: "flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 12px",
              background: "linear-gradient(180deg, rgba(244,238,255,0.92) 60%, transparent)",
            }}
          >
            <button
              onClick={() => changePage("search")}
              className="btn btn-ghost btn-sm"
              style={{ width: 38, height: 38, padding: 0, borderRadius: 12, fontSize: 17 }}
            >
              🔍
            </button>
            <div style={{ flex: 1 }} />
            <button
              onClick={() => changePage("notifications")}
              className="btn btn-ghost btn-sm"
              style={{ width: 38, height: 38, padding: 0, borderRadius: 12, fontSize: 17, position: "relative" }}
            >
              🔔
              {unreadNotifCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: -3,
                    right: -3,
                    minWidth: 18,
                    height: 18,
                    borderRadius: 9,
                    background: "#ff6482",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 9,
                    fontWeight: 800,
                    padding: "0 4px",
                    border: "2px solid #fff",
                    color: "#fff",
                  }}
                >
                  {unreadNotifCount > 9 ? "9+" : unreadNotifCount}
                </span>
              )}
            </button>
          </div>
        )}

        {globalAlerts.length > 0 && (
          <div className="global-alert-bar">
            <span className="global-alert-icon">📢</span>
            <div className="global-alert-scroll-wrap">
              <div className="global-alert-scroll">
                {globalAlerts.map((a) => (
                  <span key={a.id} className="global-alert-text">
                    {a.message}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ✅ Persistent main tabs — NO paddingBottom here (fixes raised bar/cutoff) */}
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <div
            style={{
              flex: 1,
              display: page === "home" ? "flex" : "none",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <HomePage
              user={profile}
              onJoinRoom={joinRoom}
              onCreateRoom={handleCreateRoom}
              onViewProfile={(p) => setViewedProfile(p)}
              onOpenSubPage={(sub) => {
                if (sub === "notifications") changePage("notifications");
                else if (sub === "search") changePage("search");
                else setSubPage(sub);
              }}
              onCloseSubPage={() => setSubPage(null)}
              onTaskAction={handleTaskAction}
            />
          </div>

          <div
            style={{
              flex: 1,
              display: page === "explore" ? "flex" : "none",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <ExplorePage
              user={profile}
              onMessage={(uid) => {
                setChatTargetUid(uid);
                changePage("chats");
              }}
              onNavigate={(p) => changePage(p as NavPage)}
            />
          </div>

          <div
            style={{
              flex: 1,
              display: page === "rooms" ? "flex" : "none",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <RoomsPage user={profile} onJoinRoom={joinRoom} />
          </div>

          <div
            style={{
              flex: 1,
              display: page === "chats" ? "flex" : "none",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <ChatsPage
              user={profile}
              initialChatUid={chatTargetUid}
              onChatActive={setChatActive}
              onInitialChatHandled={() => setChatTargetUid(null)}
              onNewChat={() => changePage("search")}
              onExploreRooms={() => changePage("rooms")}
            />
          </div>

          <div
            style={{
              flex: 1,
              display: page === "mine" ? "flex" : "none",
              flexDirection: "column",
              overflow: "hidden",
            }}
          >
            <ProfilePage
              user={profile}
              onUpdate={setProfile}
              onLogout={() => {
                setFbUser(null);
                setProfile(null);
              }}
              onEditProfile={() => setShowEdit(true)}
              onMessage={(uid) => {
                setChatTargetUid(uid);
                changePage("chats");
              }}
              onRecharge={() => changePage("recharge")}
              onAdminRecharge={() => changePage("admin-recharge")}
              onOpenSubPage={(sub: string) => setSubPage(sub)}
              onCloseSubPage={() => setSubPage(null)}
              onTaskAction={handleTaskAction}
            />
          </div>

          {page === "moment" && <div>Moments Page (Coming Soon)</div>}
          {page === "notifications" && (
            <NotificationPage
              user={profile}
              notifications={notifications}
              onMessage={(uid) => {
                setChatTargetUid(uid);
                changePage("chats");
              }}
              onFollowBack={() => {}}
            />
          )}
          {page === "search" && (
            <SearchPage
              user={profile}
              onMessage={(uid) => {
                setChatTargetUid(uid);
                changePage("chats");
              }}
              onBack={() => changePage("home")}
            />
          )}
          {page === "recharge" && (
            <RechargePage
              user={profile}
              onBack={() => {
                changePage("mine");
                setSubPage(null);
              }}
            />
          )}
          {page === "admin-recharge" && (
            <AdminRechargePage
              user={profile}
              onBack={() => {
                changePage("mine");
                setSubPage(null);
              }}
            />
          )}
        </div>

        {/* Clean white frosted bottom nav */}
        {showBottomNav && (
          <nav
            className="bottom-nav"
            style={{
              position: "fixed",
              bottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
              left: 14,
              right: 14,
              maxWidth: 400,
              margin: "0 auto",
              height: 72,
              padding: "0 14px",
              borderRadius: 36,
              background: "rgba(255,255,255,0.84)",
              backdropFilter: "blur(18px)",
              WebkitBackdropFilter: "blur(18px)",
              border: "1.5px solid rgba(255,255,255,0.95)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-around",
              zIndex: 900,
              boxShadow: "0 10px 30px rgba(108,92,231,0.22)",
              overflow: "visible",
            }}
          >
            {NAV.map((item) => {
              const active = page === item.id;
              const isCenter = item.id === "rooms";

              if (isCenter) {
                return (
                  <button
                    key={item.id}
                    onClick={handleCreateRoom}
                    aria-label="Create Room"
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: "50%",
                      border: "3px solid rgba(255,255,255,0.95)",
                      background:
                        "radial-gradient(circle at 35% 30%, #93c5fd 0%, #3b82f6 55%, #4f46e5 100%)",
                      boxShadow:
                        "0 0 18px rgba(59,130,246,0.75), 0 0 34px rgba(99,102,241,0.5)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      cursor: "pointer",
                      marginTop: -28,
                      flexShrink: 0,
                      padding: 0,
                    }}
                  >
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
                      <path d="M12 15a3 3 0 0 0 3-3V7a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Z" fill="#fff" />
                      <path
                        d="M19 11a7 7 0 0 1-14 0M12 18v3M8.5 21h7"
                        stroke="#fff"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>
                );
              }

              return (
                <button
                  key={item.id}
                  onClick={() => changePage(item.id as NavPage)}
                  aria-label={item.label}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 4,
                    transform: active ? "scale(1.08)" : "scale(1)",
                    transition: "transform 0.18s ease",
                    position: "relative",
                  }}
                >
                  <div style={{ position: "relative", width: 44, height: 44 }}>
                    <img
                      src={item.img}
                      alt={item.label}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "contain",
                        filter: active
                          ? "drop-shadow(0 0 8px rgba(108,92,231,0.85))"
                          : "drop-shadow(0 2px 4px rgba(0,0,0,0.18))",
                        opacity: active ? 1 : 0.85,
                      }}
                    />
                    {item.id === "chats" && profile && <ChatBadge uid={profile.uid} />}
                  </div>
                </button>
              );
            })}
          </nav>
        )}

        {viewedProfile && (
          <ProfileViewModal
            profile={viewedProfile}
            currentUser={profile}
            onClose={() => setViewedProfile(null)}
            onMessage={(uid) => {
              setViewedProfile(null);
              setChatTargetUid(uid);
              changePage("chats");
            }}
          />
        )}

        {passwordPrompt && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(5,1,18,0.85)",
              backdropFilter: "blur(10px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 200,
            }}
            onClick={() => setPasswordPrompt(null)}
          >
            <div
              style={{
                width: 300,
                padding: 24,
                background: "rgba(15,15,26,0.95)",
                borderRadius: 20,
                border: "1px solid rgba(108,92,231,0.2)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <h3 style={{ fontSize: 16, fontWeight: 900, marginBottom: 4, textAlign: "center", color: "#fff" }}>
                🔒 Password Required
              </h3>
              <p style={{ fontSize: 12, color: "rgba(162,155,254,0.5)", textAlign: "center", marginBottom: 16 }}>
                Enter the password to join "{passwordPrompt.room.name}"
              </p>
              <input
                className="input-field"
                type="password"
                placeholder="Room password"
                value={passwordPrompt.pwd}
                onChange={(e) => setPasswordPrompt({ ...passwordPrompt, pwd: e.target.value })}
                style={{ marginBottom: 12 }}
                autoFocus
              />
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  className="btn btn-ghost"
                  style={{ flex: 1, padding: "10px 0" }}
                  onClick={() => setPasswordPrompt(null)}
                >
                  Cancel
                </button>
                <button
                  className="btn btn-primary"
                  style={{ flex: 1, padding: "10px 0" }}
                  disabled={!passwordPrompt.pwd.trim()}
                  onClick={() => {
                    setActiveRoom({
                      ...passwordPrompt.room,
                      _enteredPassword: passwordPrompt.pwd.trim(),
                    } as any);
                    setPasswordPrompt(null);
                  }}
                >
                  Join
                </button>
              </div>
            </div>
          </div>
        )}

        {activeRoom && isPipMode && (
          <>
            <div
              style={{
                position: "fixed",
                left: "-200vw",
                top: 0,
                width: 400,
                height: "100vh",
                zIndex: -1,
                pointerEvents: "none",
                opacity: 0,
              }}
            >
              <VoiceRoomPage
                roomId={activeRoom.id}
                user={profile}
                onLeave={handleRoomLeave}
                onMinimize={() => {}}
                enteredPassword={(activeRoom as any)._enteredPassword}
                onMessage={(uid) => {
                  setActiveRoom(null);
                  setIsPipMode(false);
                  setChatTargetUid(uid);
                  changePage("chats");
                }}
              />
            </div>
            <div
              onClick={() => setIsPipMode(false)}
              style={{
                position: "fixed",
                bottom: 96,
                right: 16,
                zIndex: 998,
                background: "linear-gradient(135deg,#2d1b69,#1a0d36)",
                border: "2px solid rgba(108,92,231,0.6)",
                borderRadius: 20,
                padding: "10px 14px",
                display: "flex",
                alignItems: "center",
                gap: 10,
                boxShadow: "0 4px 24px rgba(108,92,231,0.45)",
                cursor: "pointer",
                minWidth: 140,
                maxWidth: 200,
              }}
            >
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 12,
                  flexShrink: 0,
                  background: "rgba(108,92,231,0.2)",
                  border: "1.5px solid rgba(108,92,231,0.4)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 20,
                }}
              >
                {activeRoom.coverEmoji || "🎙️"}
              </div>
              <div style={{ minWidth: 0 }}>
                <p
                  style={{
                    margin: 0,
                    fontSize: 11,
                    fontWeight: 800,
                    color: "#fff",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {activeRoom.name}
                </p>
                <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                  <div style={{ width: 6, height: 6, borderRadius: 3, background: "#2ecc71" }} />
                  <span style={{ fontSize: 10, color: "rgba(162,155,254,0.8)", fontWeight: 600 }}>
                    Live — tap to return
                  </span>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function ChatBadge({ uid }: { uid: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const unsub = subscribeConversations(uid, (convs: Conversation[]) => {
      const total = convs.reduce((sum: number, c) => sum + ((c.unread || {})[uid] || 0), 0);
      setCount(total);
    });
    return unsub;
  }, [uid]);
  if (count <= 0) return null;
  return (
    <span
      style={{
        position: "absolute",
        top: -4,
        right: -4,
        minWidth: 15,
        height: 15,
        borderRadius: 8,
        background: "#ff6482",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 8,
        fontWeight: 800,
        padding: "0 3px",
        border: "1.5px solid #fff",
        color: "#fff",
      }}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

// ✅ Fallback ProfileViewModal (was missing in your file)
function ProfileViewModal({
  profile,
  currentUser,
  onClose,
  onMessage,
}: {
  profile: UserProfile;
  currentUser: UserProfile;
  onClose: () => void;
  onMessage: (uid: string) => void;
}) {
  const avatar = String(profile.avatar || "");
  const isImg = avatar.startsWith("http") || avatar.startsWith("/") || avatar.startsWith("data:");

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2100,
        background: "rgba(5,1,18,0.78)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          maxWidth: 360,
          borderRadius: 22,
          padding: 20,
          background: `linear-gradient(rgba(255,255,255,0.88), rgba(246,243,255,0.94)), url('/login-bg.jpg') center/cover`,
          color: "#1B1638",
          border: "1.5px solid rgba(255,255,255,0.95)",
          boxShadow: "0 20px 50px rgba(35,20,80,0.35)",
          textAlign: "center",
        }}
      >
        <div style={{ display: "flex", justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", fontSize: 18, cursor: "pointer", color: "#1B1638" }}
          >
            ✕
          </button>
        </div>

        <div
          style={{
            width: 76,
            height: 76,
            borderRadius: "50%",
            margin: "0 auto 10px",
            background: "rgba(108,92,231,0.15)",
            border: "2px solid rgba(108,92,231,0.35)",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 32,
          }}
        >
          {isImg ? (
            <img src={avatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            avatar || "👤"
          )}
        </div>

        <h3 style={{ margin: "0 0 4px", fontSize: 18, fontWeight: 900 }}>{profile.name || "User"}</h3>
        <p style={{ margin: "0 0 14px", fontSize: 12, color: "rgba(27,22,56,0.6)" }}>
          Level {profile.level || 1} · ID: {String((profile as any).userId || profile.uid).slice(0, 9)}
        </p>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            onClick={() => {
              onClose();
              onMessage(profile.uid);
            }}
            style={{
              flex: 1,
              padding: "11px 0",
              borderRadius: 14,
              border: "none",
              background: "linear-gradient(135deg, #6C5CE7, #8B7CF6)",
              color: "#fff",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            💬 Message
          </button>
          <button
            onClick={onClose}
            style={{
              flex: 1,
              padding: "11px 0",
              borderRadius: 14,
              border: "1px solid rgba(108,92,231,0.25)",
              background: "rgba(255,255,255,0.8)",
              color: "#1B1638",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AppInner />
    </ToastProvider>
  );
}
