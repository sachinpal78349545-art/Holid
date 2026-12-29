// ProfilePage.tsx – Clean, Unified Quick Actions, Full Admin Panel, Moderation Restored
import React, { useState, useEffect, useCallback } from "react";
import { signOut } from "firebase/auth";
import { auth } from "../lib/firebase";
import {
  Backpack,
  ChevronRight,
  Copy,
  Crown,
  Gem,
  HandCoins,
  HelpCircle,
  Settings,
  Sparkles,
  Store,
  Trophy,
  UsersRound,
  Gift,
  Shield,
} from "lucide-react";
import {
  UserProfile,
  blockUser,
  unblockUser,
  getUser,
  subscribeFriendRequests,
  respondFriendRequest,
  FriendRequest,
  sendFriendRequest,
  removeFriend,
  searchUsers,
  isSuperAdmin,
  setOfficialRole,
  removeOfficialRole,
  getUserByUserId,
  ensureSuperAdmin,
  followUser,
  banUser,
  unbanUser,
  isUserBanned,
  deleteUserAvatar,
  resetUserName,
  setUserCoins,
} from "../lib/userService";
import { sendGlobalAlert, clearGlobalAlerts } from "../lib/notificationService";
import {
  updateRoomSettings,
  setRoomSeatCount,
  setAutoEntryRoom,
  getAutoEntryRoom,
  ensureOfficialRoom,
  ROOM_THEMES,
} from "../lib/roomService";
import { Report, getReportQueue, reviewReport } from "../lib/reportService";
import { HELP_ARTICLES } from "../lib/supportService";
import { getOrCreateConversation } from "../lib/chatService";
import { useToast } from "../lib/toastContext";
import TasksPanel from "../components/TasksPanel";
import SuperAdminAvatar from "../components/SuperAdminAvatar";
import FantasyFrame from "../components/frames/FantasyFrame";
import OfficialBadge from "../components/OfficialBadge";
import SettingsPage from "./SettingsPage";
import StorePage from "./StorePage";
import AchievementsPage from "./profile/AchievementsPage";
import BackpackPage from "./profile/BackpackPage";
import ReportPage from "./profile/ReportPage";
import FeedbackPage from "./profile/FeedbackPage";
import PrivacyPolicyPage from "./profile/PrivacyPolicyPage";

interface Props {
  user: UserProfile;
  onUpdate: (u: UserProfile) => void;
  onLogout: () => void;
  onEditProfile: () => void;
  onMessage?: (uid: string) => void;
  onRecharge?: () => void;
  onAdminRecharge?: () => void;
  onOpenSubPage?: (pageId: string) => void;
  onCloseSubPage?: () => void;
  onTaskAction?: (taskId: string) => void;
}

/* ================= SAFE HELPERS ================= */
function safeStr(v: any, fallback = ""): string {
  if (typeof v === "string") return v;
  if (typeof v === "number" && !Number.isNaN(v)) return String(v);
  return fallback;
}
function safeNum(v: any, fallback = 0): number {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) return Number(v);
  return fallback;
}
function safeCount(val: any): number {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (typeof val === "string" && val.trim() !== "" && !Number.isNaN(Number(val))) return Number(val);
  if (Array.isArray(val)) return val.length;
  if (val && typeof val === "object") return Object.keys(val).length;
  return 0;
}
function safeList(val: any): string[] {
  if (Array.isArray(val)) {
    return val.map((x) => (typeof x === "string" ? x : x?.uid || x?.id || "")).filter(Boolean);
  }
  if (val && typeof val === "object") return Object.keys(val);
  return [];
}
function getProfileAge(birthday: string): string {
  const b = safeStr(birthday);
  if (!b) return "—";
  const birthDate = new Date(b);
  if (Number.isNaN(birthDate.getTime())) return "—";
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDelta = today.getMonth() - birthDate.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < birthDate.getDate())) age -= 1;
  return age >= 0 ? String(age) : "—";
}

/* ================= LIGHT BOTTOM SHEET ================= */
function BottomSheet({
  title,
  children,
  onClose,
}: {
  title?: string;
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="profile-sheet-light"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1100,
        background: `linear-gradient(rgba(255,255,255,0.35), rgba(246,243,255,0.45)), url("${import.meta.env.BASE_URL}login-bg.jpg") center/cover no-repeat fixed`,
        backgroundColor: "#EAE6FF",
        display: "flex",
        flexDirection: "column",
        maxWidth: 430,
        margin: "0 auto",
        paddingTop: "env(safe-area-inset-top, 12px)",
        fontFamily: "'Poppins', 'Inter', sans-serif",
        color: "#1B1638",
      }}
    >
      <style>{`
        .profile-sheet-light .card {
          background: rgba(255,255,255,0.82) !important;
          border: 1px solid rgba(255,255,255,0.95) !important;
          backdrop-filter: blur(12px);
          color: #1B1638 !important;
          box-shadow: 0 6px 20px rgba(108,92,231,0.1);
        }
        .profile-sheet-light .btn-ghost {
          background: rgba(255,255,255,0.8) !important;
          color: #1B1638 !important;
          border: 1px solid rgba(108,92,231,0.25) !important;
        }
        .profile-sheet-light .btn-primary {
          background: linear-gradient(135deg, #6C5CE7, #8B7CF6) !important;
          color: #fff !important;
          border: none !important;
        }
        .profile-sheet-light .input-field {
          background: rgba(255,255,255,0.92) !important;
          color: #1B1638 !important;
          border: 1px solid rgba(108,92,231,0.25) !important;
        }
      `}</style>

      {title && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 16px 10px",
            borderBottom: "1px solid rgba(255,255,255,0.8)",
            background: "rgba(255,255,255,0.72)",
            backdropFilter: "blur(12px)",
          }}
        >
          <h2 style={{ fontSize: 17, fontWeight: 900, margin: 0, color: "#1B1638" }}>{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            style={{
              width: 34,
              height: 34,
              borderRadius: 12,
              background: "rgba(255,255,255,0.9)",
              border: "1px solid rgba(108,92,231,0.2)",
              cursor: "pointer",
              fontSize: 16,
              color: "#1B1638",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            ✕
          </button>
        </div>
      )}

      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "14px 16px calc(40px + env(safe-area-inset-bottom, 16px))",
        }}
      >
        {children}
      </div>
    </div>
  );
}

/* ================= MAIN PROFILE PAGE ================= */
export default function ProfilePage({
  user,
  onUpdate,
  onLogout,
  onEditProfile,
  onMessage,
  onRecharge,
  onAdminRecharge,
  onOpenSubPage,
  onCloseSubPage,
  onTaskAction,
}: Props) {
  const [showTasksPanel, setShowTasksPanel] = useState(false);
  const [showStorePage, setShowStorePage] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showBlocked, setShowBlocked] = useState(false);
  const [showFriendRequests, setShowFriendRequests] = useState(false);
  const [showFriendsList, setShowFriendsList] = useState(false);
  const [showFollowersList, setShowFollowersList] = useState(false);
  const [showFollowingList, setShowFollowingList] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHelpArticle, setShowHelpArticle] = useState<string | null>(null);
  const [showBackpack, setShowBackpack] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showOfficialRules, setShowOfficialRules] = useState(false);

  const [adminPromoteId, setAdminPromoteId] = useState("");
  const [adminLookupResult, setAdminLookupResult] = useState<UserProfile | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);

  const [walletEditId, setWalletEditId] = useState("");
  const [walletNewCoins, setWalletNewCoins] = useState("");
  const [walletLoading, setWalletLoading] = useState(false);

  const [globalAlertText, setGlobalAlertText] = useState("");
  const [alertSending, setAlertSending] = useState(false);

  const [reportQueue, setReportQueue] = useState<Report[]>([]);
  const [reportQueueFilter, setReportQueueFilter] = useState<string>("pending");

  const [ormRoomName, setOrmRoomName] = useState("");
  const [ormTheme, setOrmTheme] = useState("galaxy");
  const [ormSeatCount, setOrmSeatCount] = useState("12");
  const [ormOfficialOnly, setOrmOfficialOnly] = useState(false);
  const [ormAutoEntry, setOrmAutoEntry] = useState(false);
  const [ormLoading, setOrmLoading] = useState(false);
  const [ormLoaded, setOrmLoaded] = useState(false);

  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendProfiles, setFriendProfiles] = useState<UserProfile[]>([]);
  const [blockedProfiles, setBlockedProfiles] = useState<UserProfile[]>([]);
  const [followerProfiles, setFollowerProfiles] = useState<UserProfile[]>([]);
  const [followingProfiles, setFollowingProfiles] = useState<UserProfile[]>([]);
  const [followerLoading, setFollowerLoading] = useState(false);
  const [followingLoading, setFollowingLoading] = useState(false);

  const [viewingProfile, setViewingProfile] = useState<UserProfile | null>(null);
  const [showBanMenu, setShowBanMenu] = useState(false);
  const [banLoading, setBanLoading] = useState(false);
  const [modLoading, setModLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);

  const { showToast } = useToast();
  const isAdmin = isSuperAdmin(user);

  const anySheetOpen =
    showSettings ||
    showStorePage ||
    showTasksPanel ||
    showAchievements ||
    showPrivacyPolicy ||
    showBlocked ||
    showFriendRequests ||
    showFriendsList ||
    showFollowersList ||
    showFollowingList ||
    showReport ||
    showSearch ||
    showFeedback ||
    showHelp ||
    showBackpack ||
    showAdminPanel ||
    showOfficialRules ||
    !!viewingProfile;

  useEffect(() => {
    if (anySheetOpen) onOpenSubPage?.("profile-sheet");
    else onCloseSubPage?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anySheetOpen]);

  useEffect(() => {
    if (isAdmin) ensureSuperAdmin(user.uid).catch(console.error);
  }, [isAdmin, user.uid]);

  useEffect(() => {
    const unsub = subscribeFriendRequests(user.uid, setFriendRequests);
    return unsub;
  }, [user.uid]);

  useEffect(() => {
    if (isAdmin && !ormLoaded) {
      (async () => {
        try {
          const room = await ensureOfficialRoom(user.uid, user.name, user.avatar);
          setOrmRoomName(room.name || "New Friends Zone");
          setOrmTheme(room.theme || "galaxy");
          setOrmSeatCount(String(room.seats?.length || 12));
          setOrmOfficialOnly(room.micPermission === "admin_only");
          const autoRoom = await getAutoEntryRoom();
          setOrmAutoEntry(autoRoom === room.id);
          setOrmLoaded(true);
        } catch (e) {
          console.error("ORM load error:", e);
        }
      })();
    }
  }, [isAdmin, user.uid, user.name, user.avatar, ormLoaded]);

  const openSubPage = useCallback((id: string) => onOpenSubPage?.(id), [onOpenSubPage]);
  const closeSubPage = useCallback(() => onCloseSubPage?.(), [onCloseSubPage]);

  const loadFriends = async () => {
    const ids = safeList((user as any).friendsList || (user as any).friends).slice(0, 50);
    const profiles = (await Promise.all(ids.map((id) => getUser(id).catch(() => null)))).filter(
      Boolean
    ) as UserProfile[];
    setFriendProfiles(profiles);
  };

  const loadFollowers = async () => {
    setFollowerLoading(true);
    try {
      const fresh = await getUser(user.uid);
      const ids = safeList(
        (fresh as any)?.followersList || (fresh as any)?.followers
      ).slice(0, 50);
      const profiles = (await Promise.all(ids.map((id) => getUser(id).catch(() => null)))).filter(
        Boolean
      ) as UserProfile[];
      setFollowerProfiles(profiles);
    } catch {
      showToast("Failed to load followers", "error");
    } finally {
      setFollowerLoading(false);
    }
  };

  const loadFollowing = async () => {
    setFollowingLoading(true);
    try {
      const fresh = await getUser(user.uid);
      const ids = safeList(
        (fresh as any)?.followingList || (fresh as any)?.following
      ).slice(0, 50);
      const profiles = (await Promise.all(ids.map((id) => getUser(id).catch(() => null)))).filter(
        Boolean
      ) as UserProfile[];
      setFollowingProfiles(profiles);
    } catch {
      showToast("Failed to load following", "error");
    } finally {
      setFollowingLoading(false);
    }
  };

  const loadBlocked = async () => {
    const ids = safeList((user as any).blockedList).slice(0, 50);
    const profiles = (await Promise.all(ids.map((id) => getUser(id).catch(() => null)))).filter(
      Boolean
    ) as UserProfile[];
    setBlockedProfiles(profiles);
  };

  const handleCopyId = async () => {
    try {
      const id = safeStr((user as any).userId || user.uid);
      await navigator.clipboard.writeText(id);
      showToast("Copied to Clipboard", "success", "✅");
    } catch {
      showToast("Copy failed", "error");
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.error("Logout error:", err);
    }
    onLogout();
  };

  const handleFriendResponse = async (reqId: string, accept: boolean) => {
    const req = friendRequests.find((r) => r.id === reqId);
    await respondFriendRequest(user.uid, reqId, accept);
    setFriendRequests((prev) => prev.filter((r) => r.id !== reqId));
    if (accept && req) {
      showToast(`${safeStr(req.fromName)} added as friend!`, "success");
      try {
        await getOrCreateConversation(user.uid, req.fromUid);
      } catch {}
    } else {
      showToast("Request declined", "info");
    }
  };

  const handleFriendBlock = async (req: FriendRequest) => {
    await respondFriendRequest(user.uid, req.id, false);
    await blockUser(user.uid, req.fromUid);
    setFriendRequests((prev) => prev.filter((r) => r.id !== req.id));
    showToast(`${safeStr(req.fromName)} blocked`, "info");
  };

  const handleUnblock = async (uid: string) => {
    await unblockUser(user.uid, uid);
    setBlockedProfiles((prev) => prev.filter((p) => p.uid !== uid));
    showToast("User unblocked", "info");
  };

  const handleRemoveFriend = async (uid: string) => {
    await removeFriend(user.uid, uid);
    setFriendProfiles((prev) => prev.filter((p) => p.uid !== uid));
    showToast("Friend removed", "info");
  };

  const handleSearch = async () => {
    if (searchQuery.trim().length < 2) return;
    const results = await searchUsers(searchQuery.trim());
    setSearchResults(results.filter((u) => u.uid !== user.uid));
  };

  const handleAddFriend = async (target: UserProfile) => {
    await sendFriendRequest(user.uid, safeStr(user.name), safeStr(user.avatar), target.uid);
    showToast(`Friend request sent to ${safeStr(target.name)}!`, "success");
  };

  const handleAdminLookup = async () => {
    if (!adminPromoteId.trim()) return;
    setAdminLoading(true);
    try {
      const found = await getUserByUserId(adminPromoteId.trim());
      setAdminLookupResult(found);
      if (!found) showToast("User not found", "warning");
    } catch {
      showToast("Lookup failed", "error");
    }
    setAdminLoading(false);
  };

  const handlePromoteOfficial = async () => {
    if (!adminLookupResult) return;
    setAdminLoading(true);
    try {
      await setOfficialRole(adminLookupResult.uid);
      showToast(`${safeStr(adminLookupResult.name)} promoted!`, "success");
      setAdminLookupResult({ ...adminLookupResult, globalRole: "official" });
    } catch {
      showToast("Failed", "error");
    }
    setAdminLoading(false);
  };

  const handleDemoteOfficial = async () => {
    if (!adminLookupResult) return;
    setAdminLoading(true);
    try {
      await removeOfficialRole(adminLookupResult.uid);
      showToast(`${safeStr(adminLookupResult.name)} demoted`, "info");
      setAdminLookupResult({ ...adminLookupResult, globalRole: "user" });
    } catch {
      showToast("Failed", "error");
    }
    setAdminLoading(false);
  };

  const handleMenu = (action: string) => {
    if (action === "edit") onEditProfile();
    if (action === "wallet") {
      onRecharge?.();
      return;
    }
    if (action === "achievements") setShowAchievements(true);
    if (action === "daily") setShowTasksPanel(true);
    if (action === "privacyPolicy") setShowPrivacyPolicy(true);
    if (action === "blocked") {
      setShowBlocked(true);
      loadBlocked();
    }
    if (action === "friendRequests") setShowFriendRequests(true);
    if (action === "friendsList") {
      setShowFriendsList(true);
      loadFriends();
    }
    if (action === "store") setShowStorePage(true);
    if (action === "backpack") setShowBackpack(true);
    if (action === "report") setShowReport(true);
    if (action === "search") setShowSearch(true);
    if (action === "feedback") setShowFeedback(true);
    if (action === "help") setShowHelp(true);
    if (action === "admin") {
      setShowAdminPanel(true);
      setAdminPromoteId("");
      setAdminLookupResult(null);
    }
  };

  const QUICK_ACTIONS = [
    { label: "My Store", icon: Store, tone: "peach", action: () => setShowStorePage(true) },
    { label: "Backpack", icon: Backpack, tone: "pink", action: () => setShowBackpack(true) },
    { label: "Diamond Trade", icon: HandCoins, tone: "cream", action: () => onRecharge?.() },
    { label: "Daily Tasks", icon: Gift, tone: "rose", action: () => setShowTasksPanel(true) },
    { label: "Achievements", icon: Trophy, tone: "cream", action: () => setShowAchievements(true) },
    { label: "Help", icon: HelpCircle, tone: "peach", action: () => setShowHelp(true) },
    ...(isAdmin
      ? [{ label: "Admin", icon: Shield, tone: "pink", action: () => setShowAdminPanel(true) }]
      : []),
  ];

  if (showStorePage) {
    return <StorePage user={user} onBack={() => setShowStorePage(false)} onUpdate={onUpdate} />;
  }

  const userName = safeStr(user.name, "Galaxy Rider");
  const userAvatarStr = safeStr(user.avatar);
  const userIdStr = safeStr((user as any).userId || user.uid);
  const userLevel = safeNum(user.level, 1);
  const userCoins = safeNum((user as any).coins, 0);
  const userGender = safeStr((user as any).gender, "—");
  const userVip = !!(user as any).vip;
  const userEquippedFrame = safeStr((user as any).equippedFrame);
  const profileAge = getProfileAge(safeStr((user as any).birthday));

  const avatarIsImage =
    userAvatarStr.startsWith("http") ||
    userAvatarStr.startsWith("data:") ||
    userAvatarStr.startsWith("/");

  const friendCount = safeCount(
    (user as any).friendsCount ?? (user as any).friends ?? (user as any).friendsList
  );
  const followingCount = safeCount((user as any).following ?? (user as any).followingList);
  const followersCount = safeCount((user as any).followers ?? (user as any).followersList);
  const visitorsCount = safeCount((user as any).visitors ?? (user as any).visitorsCount);

  return (
    <div
      className="page-scroll no-screenshot profile-redesign"
      style={{
        background: "transparent",
        paddingBottom: "calc(110px + env(safe-area-inset-bottom, 16px))",
        color: "#1B1638",
      }}
    >
      {/* HEADER: Only top-right settings button (no GALAXY RIDER / My Profile text) */}
      <header
        className="profile-header"
        style={{ display: "flex", justifyContent: "flex-end", alignItems: "center" }}
      >
        <button
          className="profile-header-action"
          aria-label="Open settings"
          onClick={() => {
            openSubPage("settings");
            setShowSettings(true);
          }}
        >
          <Settings size={19} strokeWidth={2.2} />
        </button>
      </header>

      {/* IDENTITY */}
      <section className="profile-identity-card" aria-label="Profile identity">
        <div
          className="profile-avatar-shell"
          onClick={onEditProfile}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => event.key === "Enter" && onEditProfile()}
        >
          <div className="profile-avatar-ring">
            <div className="profile-avatar-core">
              {isAdmin ? (
                <SuperAdminAvatar src={userAvatarStr} userId={userIdStr} size={76} onClick={onEditProfile} />
              ) : userEquippedFrame === "fantasy_gold_frame" ? (
                <FantasyFrame size={76} variant="gold" animated>
                  {avatarIsImage ? (
                    <img src={userAvatarStr} alt="" className="profile-avatar-image" />
                  ) : (
                    <span className="profile-avatar-fallback">
                      {userAvatarStr || userName.slice(0, 2).toUpperCase() || "GR"}
                    </span>
                  )}
                </FantasyFrame>
              ) : avatarIsImage ? (
                <img src={userAvatarStr} alt={`${userName} profile`} className="profile-avatar-image" />
              ) : (
                <span className="profile-avatar-fallback">
                  {userAvatarStr || userName.slice(0, 2).toUpperCase() || "GR"}
                </span>
              )}
            </div>
          </div>
          <span className="profile-avatar-status" aria-label="Online" />
        </div>

        <div className="profile-identity-copy">
          <h2>{userName}</h2>
          <div className="profile-meta-row">
            <span className="profile-gender-badge">
              {userGender === "Female" ? "♀" : userGender === "Male" ? "♂" : "•"} {userGender}
            </span>
            <span className="profile-age">{profileAge}</span>
            <span className="profile-level-chip">
              <Sparkles size={12} /> Lv.{userLevel}
            </span>
            {userVip && (
              <span className="profile-vip-chip">
                <Crown size={11} /> VIP
              </span>
            )}
          </div>
          <button className="profile-id-row" onClick={handleCopyId}>
            <span>ID: {userIdStr.slice(0, 9)}</span>
            <Copy size={13} />
          </button>
        </div>

        <ChevronRight className="profile-identity-chevron" size={20} strokeWidth={2} />
      </section>

      {/* STATS */}
      <section className="profile-card profile-stats-card" aria-label="Profile statistics">
        {[
          {
            label: "Friend",
            value: friendCount,
            action: () => {
              setShowFriendsList(true);
              loadFriends();
            },
          },
          {
            label: "Follow",
            value: followingCount,
            action: () => {
              setShowFollowingList(true);
              loadFollowing();
            },
          },
          {
            label: "Followers",
            value: followersCount,
            action: () => {
              setShowFollowersList(true);
              loadFollowers();
            },
          },
          { label: "Visitors", value: visitorsCount },
        ].map((stat) => (
          <button key={stat.label} className="profile-stat" onClick={stat.action}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </button>
        ))}
      </section>

      {/* DIAMONDS / WALLET */}
      <button className="profile-coins-card" onClick={onRecharge} aria-label="Open wallet">
        <span className="profile-coin-icon">
          <Gem size={26} strokeWidth={2.1} />
          <Sparkles className="profile-coin-star" size={12} fill="currentColor" />
        </span>
        <span className="profile-coins-copy">
          <span>Available My Diamonds</span>
          <strong>{userCoins.toFixed(2)}</strong>
        </span>
        <span className="profile-coins-double-arrow" aria-hidden="true">
          <ChevronRight size={22} strokeWidth={2.4} />
          <ChevronRight size={22} strokeWidth={2.4} />
        </span>
      </button>

      {/* UNIFIED QUICK ACTIONS (No heading) */}
      <section className="profile-card profile-section-card">
        <div className="profile-quick-grid">
          {QUICK_ACTIONS.map(({ label, icon: Icon, tone, action }) => (
            <button key={label} className="profile-quick-item" onClick={action}>
              <span className={`profile-quick-icon ${tone}`}>
                <Icon size={20} strokeWidth={1.9} />
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ================= SHEETS ================= */}

      {showSettings && (
        <SettingsPage
          user={user}
          isAdmin={isAdmin}
          friendRequestsCount={friendRequests.length}
          onMenuAction={handleMenu}
          onOpenSubPage={openSubPage}
          onCloseSubPage={closeSubPage}
          onLogout={handleLogout}
          onAdminRecharge={onAdminRecharge}
          onClose={() => {
            closeSubPage();
            setShowSettings(false);
          }}
        />
      )}

      {showAchievements && (
        <AchievementsPage user={user} onClose={() => setShowAchievements(false)} />
      )}

      {showPrivacyPolicy && (
        <PrivacyPolicyPage onClose={() => setShowPrivacyPolicy(false)} />
      )}

      {showTasksPanel && (
        <TasksPanel
          user={user}
          onTaskAction={onTaskAction}
          onClose={() => setShowTasksPanel(false)}
          onUpdate={(updated) => onUpdate(updated as typeof user)}
        />
      )}

      {showBackpack && (
        <BackpackPage
          user={user}
          onUpdate={onUpdate}
          showToast={showToast}
          onClose={() => setShowBackpack(false)}
          onVisitStore={() => {
            setShowBackpack(false);
            setShowStorePage(true);
          }}
        />
      )}

      {showReport && <ReportPage user={user} onClose={() => setShowReport(false)} />}

      {showFeedback && <FeedbackPage user={user} onClose={() => setShowFeedback(false)} />}

      {/* Friend Requests */}
      {showFriendRequests && (
        <BottomSheet title="🤝 Friend Requests" onClose={() => setShowFriendRequests(false)}>
          {friendRequests.length === 0 ? (
            <p style={{ textAlign: "center", color: "rgba(27,22,56,0.5)", padding: 32 }}>
              No pending requests
            </p>
          ) : (
            friendRequests.map((req) => {
              const fromAvatar = safeStr(req.fromAvatar);
              const fromName = safeStr(req.fromName, "User");
              return (
                <div key={req.id} className="card" style={{ padding: 14, marginBottom: 10, borderRadius: 16 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 24,
                        background: "rgba(108,92,231,0.14)",
                        border: "2px solid rgba(108,92,231,0.3)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                      }}
                    >
                      {fromAvatar.startsWith("http") ? (
                        <img src={fromAvatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                      ) : (
                        <span>{fromAvatar || "👤"}</span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p style={{ fontSize: 15, fontWeight: 800, margin: 0 }}>{fromName}</p>
                      <p style={{ fontSize: 10, color: "rgba(27,22,56,0.55)", marginTop: 2 }}>
                        {new Date(req.timestamp).toLocaleDateString()} · wants to be friends
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
                      onClick={() => handleFriendResponse(req.id, true)}
                      style={{
                        flex: 1,
                        padding: "10px 0",
                        borderRadius: 12,
                        border: "none",
                        background: "rgba(0,200,100,0.15)",
                        color: "#059669",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ✔ Accept
                    </button>
                    <button
                      onClick={() => handleFriendResponse(req.id, false)}
                      style={{
                        flex: 1,
                        padding: "10px 0",
                        borderRadius: 12,
                        border: "none",
                        background: "rgba(255,82,82,0.12)",
                        color: "#dc2626",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      ✕ Decline
                    </button>
                    <button
                      onClick={() => handleFriendBlock(req)}
                      style={{
                        flex: 1,
                        padding: "10px 0",
                        borderRadius: 12,
                        border: "none",
                        background: "rgba(27,22,56,0.08)",
                        color: "rgba(27,22,56,0.7)",
                        fontSize: 13,
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      🚫 Block
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </BottomSheet>
      )}

      {/* Reusable User List */}
      {(showFriendsList || showFollowersList || showFollowingList || showBlocked || showSearch) && (
        <BottomSheet
          title={
            showFriendsList
              ? `👥 Friends (${friendCount})`
              : showFollowersList
              ? `👥 Followers (${followersCount})`
              : showFollowingList
              ? `👥 Following (${followingCount})`
              : showBlocked
              ? "🚫 Blocked Users"
              : "🔍 Find Users"
          }
          onClose={() => {
            setShowFriendsList(false);
            setShowFollowersList(false);
            setShowFollowingList(false);
            setShowBlocked(false);
            setShowSearch(false);
            setSearchResults([]);
            setSearchQuery("");
          }}
        >
          {showSearch && (
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <input
                className="input-field"
                placeholder="Search by name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSearch()}
                style={{ flex: 1, minWidth: 0, borderRadius: 14, padding: "12px 14px" }}
              />
              <button
                className="btn btn-primary btn-sm"
                style={{ flexShrink: 0 }}
                onClick={handleSearch}
              >
                🔍
              </button>
            </div>
          )}

          {(() => {
            const list = showFriendsList
              ? friendProfiles
              : showFollowersList
              ? followerProfiles
              : showFollowingList
              ? followingProfiles
              : showBlocked
              ? blockedProfiles
              : searchResults;

            const loading =
              (showFollowersList && followerLoading) || (showFollowingList && followingLoading);

            if (loading) {
              return (
                <p style={{ textAlign: "center", color: "rgba(27,22,56,0.55)", padding: 24 }}>
                  Loading...
                </p>
              );
            }

            if (!list.length) {
              return (
                <p style={{ textAlign: "center", color: "rgba(27,22,56,0.5)", padding: 32 }}>
                  No users found
                </p>
              );
            }

            return list.map((fp) => {
              const av = safeStr(fp.avatar);
              const nm = safeStr(fp.name, "User");
              const isImg = av.startsWith("http") || av.startsWith("/");
              return (
                <div
                  key={fp.uid}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 0",
                    borderBottom: "1px solid rgba(27,22,56,0.08)",
                  }}
                >
                  <div
                    onClick={() => {
                      setViewingProfile(fp);
                      setShowFriendsList(false);
                      setShowFollowersList(false);
                      setShowFollowingList(false);
                      setShowSearch(false);
                    }}
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 21,
                      background: "rgba(108,92,231,0.14)",
                      border: "2px solid rgba(108,92,231,0.25)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      flexShrink: 0,
                      cursor: "pointer",
                    }}
                  >
                    {isImg ? (
                      <img src={av} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <span style={{ fontSize: 18 }}>{av && av.length <= 4 ? av : "👤"}</span>
                    )}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
                        margin: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {nm}
                    </p>
                    <p
                      style={{
                        fontSize: 10,
                        color: fp.online ? "#059669" : "rgba(27,22,56,0.5)",
                        marginTop: 2,
                      }}
                    >
                      {fp.online ? "Online" : "Offline"}
                    </p>
                  </div>

                  {showBlocked ? (
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ fontSize: 10, padding: "5px 10px" }}
                      onClick={() => handleUnblock(fp.uid)}
                    >
                      Unblock
                    </button>
                  ) : (
                    <>
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ fontSize: 10, padding: "5px 10px", borderRadius: 10 }}
                        onClick={async () => {
                          await getOrCreateConversation(user.uid, fp.uid);
                          setShowFriendsList(false);
                          setShowFollowersList(false);
                          setShowFollowingList(false);
                          setShowSearch(false);
                          setViewingProfile(null);
                          onMessage?.(fp.uid);
                        }}
                      >
                        💬 Chat
                      </button>
                      {showFriendsList && (
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: 10, padding: "5px 10px" }}
                          onClick={() => handleRemoveFriend(fp.uid)}
                        >
                          Remove
                        </button>
                      )}
                      {showSearch &&
                        !safeList((user as any).friendsList || (user as any).friends).includes(
                          fp.uid
                        ) && (
                          <button
                            className="btn btn-primary btn-sm"
                            style={{ fontSize: 10, padding: "5px 10px" }}
                            onClick={() => handleAddFriend(fp)}
                          >
                            Add
                          </button>
                        )}
                    </>
                  )}
                </div>
              );
            });
          })()}
        </BottomSheet>
      )}

      {/* Help Sheet */}
      {showHelp && (
        <BottomSheet
          title={showHelpArticle ? "Help Article" : "❓ Help Center"}
          onClose={() => {
            setShowHelp(false);
            setShowHelpArticle(null);
          }}
        >
          {showHelpArticle ? (
            (() => {
              const article = HELP_ARTICLES.find((a) => a.id === showHelpArticle);
              if (!article) return null;
              return (
                <div>
                  <button
                    onClick={() => setShowHelpArticle(null)}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#6C5CE7",
                      fontWeight: 700,
                      cursor: "pointer",
                      marginBottom: 12,
                    }}
                  >
                    ‹ Back
                  </button>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
                    <span style={{ fontSize: 28 }}>{article.icon}</span>
                    <h3 style={{ fontSize: 17, fontWeight: 800, margin: 0 }}>{article.title}</h3>
                  </div>
                  <p style={{ fontSize: 14, color: "rgba(27,22,56,0.78)", lineHeight: 1.7 }}>
                    {article.content}
                  </p>
                </div>
              );
            })()
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {HELP_ARTICLES.map((article) => (
                <button
                  key={article.id}
                  onClick={() => setShowHelpArticle(article.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "14px 12px",
                    background: "rgba(255,255,255,0.85)",
                    border: "1px solid rgba(255,255,255,0.95)",
                    borderRadius: 14,
                    cursor: "pointer",
                    textAlign: "left",
                    color: "#1B1638",
                    fontWeight: 600,
                  }}
                >
                  <span style={{ fontSize: 20 }}>{article.icon}</span>
                  <span style={{ flex: 1 }}>{article.title}</span>
                  <span style={{ color: "rgba(27,22,56,0.45)" }}>›</span>
                </button>
              ))}
              <button
                className="btn btn-primary"
                style={{ marginTop: 12 }}
                onClick={() => {
                  setShowHelp(false);
                  setShowFeedback(true);
                }}
              >
                💬 Send Feedback
              </button>
            </div>
          )}
        </BottomSheet>
      )}

      {/* Viewing Other Profile + Moderation Restored */}
      {viewingProfile && (
        <BottomSheet
          title="Profile"
          onClose={() => {
            setViewingProfile(null);
            setShowBanMenu(false);
          }}
        >
          {(() => {
            const vp = viewingProfile;
            const vpName = safeStr(vp.name, "User");
            const vpAvatar = safeStr(vp.avatar);
            const vpIsImg = vpAvatar.startsWith("http") || vpAvatar.startsWith("/");
            const vpLevel = safeNum(vp.level, 1);
            const vpFollowers = safeCount((vp as any).followers);
            const vpFollowing = safeCount((vp as any).following);
            const vpIsFollowing = safeList(
              (user as any).followingList || (user as any).following
            ).includes(vp.uid);

            return (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                <div style={{ position: "relative" }}>
                  <div
                    style={{
                      width: 84,
                      height: 84,
                      borderRadius: 42,
                      background: "rgba(108,92,231,0.14)",
                      border: "3px solid rgba(108,92,231,0.3)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                      fontSize: 36,
                    }}
                  >
                    {vpIsImg ? (
                      <img src={vpAvatar} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      vpAvatar || "👤"
                    )}
                  </div>
                  {vp.globalRole === "official" && !isSuperAdmin(vp) && <OfficialBadge size="sm" />}
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ fontSize: 18, fontWeight: 900, margin: 0 }}>{vpName}</p>
                  <p style={{ fontSize: 11, color: "rgba(27,22,56,0.6)", marginTop: 4 }}>
                    Level {vpLevel} · {vpFollowers} Followers · {vpFollowing} Following
                  </p>
                </div>

                <div style={{ display: "flex", gap: 10, width: "100%" }}>
                  <button
                    className="btn btn-primary"
                    style={{ flex: 1, borderRadius: 14 }}
                    onClick={async () => {
                      await getOrCreateConversation(user.uid, vp.uid);
                      setViewingProfile(null);
                      onMessage?.(vp.uid);
                    }}
                  >
                    💬 Message
                  </button>
                  <button
                    className="btn btn-ghost"
                    style={{ flex: 1, borderRadius: 14 }}
                    onClick={async () => {
                      if (vpIsFollowing) {
                        showToast("Already following", "info");
                      } else {
                        await followUser(user.uid, vp.uid);
                        showToast("Followed!", "success");
                      }
                    }}
                  >
                    {vpIsFollowing ? "✅ Following" : "➕ Follow"}
                  </button>
                </div>

                {isAdmin && !isSuperAdmin(vp) && (
                  <div style={{ display: "flex", gap: 8, width: "100%" }}>
                    <button
                      disabled={modLoading}
                      className="btn btn-ghost btn-sm"
                      style={{ flex: 1, color: "#dc2626" }}
                      onClick={async () => {
                        if (!confirm(`Delete ${vpName}'s profile picture?`)) return;
                        setModLoading(true);
                        try {
                          await deleteUserAvatar(vp.uid);
                          const refreshed = await getUser(vp.uid);
                          if (refreshed) setViewingProfile(refreshed);
                          showToast("Profile picture deleted", "success");
                        } catch {
                          showToast("Failed to delete DP", "error");
                        }
                        setModLoading(false);
                      }}
                    >
                      🗑️ Delete DP
                    </button>
                    <button
                      disabled={modLoading}
                      className="btn btn-ghost btn-sm"
                      style={{ flex: 1, color: "#d97706" }}
                      onClick={async () => {
                        if (!confirm(`Reset ${vpName}'s name?`)) return;
                        setModLoading(true);
                        try {
                          await resetUserName(vp.uid);
                          const refreshed = await getUser(vp.uid);
                          if (refreshed) setViewingProfile(refreshed);
                          showToast("Name reset", "success");
                        } catch {
                          showToast("Failed to reset name", "error");
                        }
                        setModLoading(false);
                      }}
                    >
                      🔄 Reset Name
                    </button>
                  </div>
                )}

                {isAdmin && !isSuperAdmin(vp) && (
                  <button
                    onClick={() => setShowBanMenu(!showBanMenu)}
                    style={{
                      width: "100%",
                      padding: "12px 0",
                      borderRadius: 14,
                      background: "rgba(255,255,255,0.85)",
                      border: "1px solid rgba(255,60,60,0.25)",
                      color: "#dc2626",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    🛡️ Manage User {showBanMenu ? "▲" : "▼"}
                  </button>
                )}

                {showBanMenu && isAdmin && !isSuperAdmin(vp) && (
                  <div
                    style={{
                      width: "100%",
                      background: "rgba(255,255,255,0.85)",
                      border: "1px solid rgba(255,60,60,0.2)",
                      borderRadius: 16,
                      padding: 12,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    <p style={{ fontSize: 11, color: "#b91c1c", textAlign: "center", marginBottom: 4 }}>
                      {isUserBanned(vp) ? "🔴 Currently BANNED" : "🟢 Active"}
                    </p>
                    {(
                      [
                        { key: "4h", label: "4 Hours Ban", icon: "⏰" },
                        { key: "24h", label: "24 Hours Ban", icon: "📅" },
                        { key: "7d", label: "7 Days Ban", icon: "📆" },
                        { key: "permanent", label: "Permanent Ban", icon: "🚫" },
                      ] as const
                    ).map((b) => (
                      <button
                        key={b.key}
                        disabled={banLoading}
                        onClick={async () => {
                          if (!confirm(`Apply "${b.label}" to ${vpName}?`)) return;
                          setBanLoading(true);
                          try {
                            await banUser(vp.uid, b.key, user.uid);
                            const refreshed = await getUser(vp.uid);
                            if (refreshed) setViewingProfile(refreshed);
                            showToast(`${vpName} banned (${b.label})`, "success");
                          } catch {
                            showToast("Ban failed", "error");
                          }
                          setBanLoading(false);
                        }}
                        style={{
                          padding: "11px 14px",
                          borderRadius: 12,
                          background: "rgba(255,40,40,0.1)",
                          border: "1px solid rgba(255,60,60,0.2)",
                          color: b.key === "permanent" ? "#b91c1c" : "#dc2626",
                          fontWeight: b.key === "permanent" ? 800 : 600,
                          fontSize: 13,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 10,
                          textAlign: "left",
                        }}
                      >
                        <span style={{ fontSize: 18 }}>{b.icon}</span>
                        <span>{b.label}</span>
                      </button>
                    ))}
                    <button
                      disabled={banLoading || !isUserBanned(vp)}
                      onClick={async () => {
                        if (!confirm(`Remove ban from ${vpName}?`)) return;
                        setBanLoading(true);
                        try {
                          await unbanUser(vp.uid, user.uid);
                          const refreshed = await getUser(vp.uid);
                          if (refreshed) setViewingProfile(refreshed);
                          showToast(`${vpName} unbanned`, "success");
                        } catch {
                          showToast("Unban failed", "error");
                        }
                        setBanLoading(false);
                      }}
                      style={{
                        padding: "11px 14px",
                        borderRadius: 12,
                        background: "rgba(0,200,100,0.12)",
                        border: "1px solid rgba(0,200,100,0.25)",
                        color: isUserBanned(vp) ? "#059669" : "rgba(5,150,105,0.4)",
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: isUserBanned(vp) ? "pointer" : "default",
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        opacity: banLoading || !isUserBanned(vp) ? 0.4 : 1,
                      }}
                    >
                      <span style={{ fontSize: 18 }}>✅</span>
                      <span>Remove Ban</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })()}
        </BottomSheet>
      )}

      {/* ================= CONSOLIDATED ADMIN PANEL ================= */}
      {showAdminPanel && isAdmin && (
        <BottomSheet title="🛡️ Admin Panel" onClose={() => setShowAdminPanel(false)}>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* 1. OFFICIAL PROMOTER */}
            <div className="card" style={{ padding: 14, borderRadius: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: "#6C5CE7", marginBottom: 10 }}>
                👑 Official Promoter
              </h3>
              <div style={{ display: "flex", gap: 8, width: "100%" }}>
                <input
                  value={adminPromoteId}
                  onChange={(e) => {
                    setAdminPromoteId(e.target.value);
                    setAdminLookupResult(null);
                  }}
                  placeholder="Enter User ID..."
                  style={{
                    flex: 1,
                    minWidth: 0,
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid rgba(108,92,231,0.25)",
                    background: "rgba(255,255,255,0.92)",
                    color: "#1B1638",
                    fontSize: 13,
                    outline: "none",
                  }}
                />
                <button
                  className="btn btn-primary btn-sm"
                  style={{ flexShrink: 0, padding: "0 14px" }}
                  onClick={handleAdminLookup}
                  disabled={adminLoading}
                >
                  {adminLoading ? "..." : "🔍"}
                </button>
              </div>

              {adminLookupResult && (
                <div style={{ marginTop: 12, textAlign: "center" }}>
                  <p style={{ fontWeight: 800, margin: "0 0 8px" }}>
                    {safeStr(adminLookupResult.name, "User")}
                  </p>
                  {adminLookupResult.globalRole !== "official" ? (
                    <button
                      className="btn btn-primary"
                      style={{ width: "100%" }}
                      onClick={handlePromoteOfficial}
                      disabled={adminLoading}
                    >
                      👑 Promote to Official
                    </button>
                  ) : (
                    <button
                      className="btn btn-danger"
                      style={{ width: "100%" }}
                      onClick={handleDemoteOfficial}
                      disabled={adminLoading}
                    >
                      ❌ Remove Official
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* 2. WALLET / COINS EDITOR */}
            <div className="card" style={{ padding: 14, borderRadius: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: "#059669", marginBottom: 10 }}>
                💰 Wallet Coins Editor
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <input
                  value={walletEditId}
                  onChange={(e) => setWalletEditId(e.target.value)}
                  placeholder="User ID / userId..."
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid rgba(108,92,231,0.25)",
                    background: "rgba(255,255,255,0.92)",
                    color: "#1B1638",
                  }}
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <input
                    value={walletNewCoins}
                    onChange={(e) => setWalletNewCoins(e.target.value)}
                    placeholder="New Coins"
                    type="number"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      boxSizing: "border-box",
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: "1px solid rgba(108,92,231,0.25)",
                      background: "rgba(255,255,255,0.92)",
                      color: "#1B1638",
                    }}
                  />
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ flexShrink: 0 }}
                    disabled={walletLoading}
                    onClick={async () => {
                      const id = walletEditId.trim();
                      const coins = Number(walletNewCoins);
                      if (!id || Number.isNaN(coins) || coins < 0) {
                        showToast("Valid ID aur coins daalo", "warning");
                        return;
                      }
                      setWalletLoading(true);
                      try {
                        const found =
                          (await getUserByUserId(id).catch(() => null)) || (await getUser(id));
                        if (!found) {
                          showToast("User not found", "error");
                          setWalletLoading(false);
                          return;
                        }
                        await setUserCoins(found.uid, coins);
                        showToast(`${safeStr(found.name, "User")} ke coins set: ${coins}`, "success");
                        setWalletNewCoins("");
                      } catch {
                        showToast("Wallet update failed", "error");
                      }
                      setWalletLoading(false);
                    }}
                  >
                    {walletLoading ? "..." : "Set"}
                  </button>
                </div>
              </div>
            </div>

            {/* 3. GLOBAL ALERT */}
            <div className="card" style={{ padding: 14, borderRadius: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: "#d97706", marginBottom: 10 }}>
                📢 Global Alert Broadcast
              </h3>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  value={globalAlertText}
                  onChange={(e) => setGlobalAlertText(e.target.value)}
                  placeholder="Announcement message..."
                  style={{
                    flex: 1,
                    minWidth: 0,
                    boxSizing: "border-box",
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid rgba(108,92,231,0.25)",
                    background: "rgba(255,255,255,0.92)",
                    color: "#1B1638",
                  }}
                />
                <button
                  className="btn btn-primary btn-sm"
                  style={{ flexShrink: 0 }}
                  disabled={alertSending}
                  onClick={async () => {
                    const msg = globalAlertText.trim();
                    if (!msg) return;
                    setAlertSending(true);
                    try {
                      await sendGlobalAlert({
                        message: msg,
                        createdBy: user.uid,
                        timestamp: Date.now(),
                      } as any);
                      setGlobalAlertText("");
                      showToast("Global alert sent! 📢", "success");
                    } catch {
                      showToast("Alert failed", "error");
                    }
                    setAlertSending(false);
                  }}
                >
                  {alertSending ? "..." : "Send"}
                </button>
              </div>
              <button
                className="btn btn-ghost btn-sm"
                style={{ marginTop: 8, width: "100%" }}
                onClick={async () => {
                  try {
                    await clearGlobalAlerts();
                    showToast("All global alerts cleared", "info");
                  } catch {
                    showToast("Failed to clear", "error");
                  }
                }}
              >
                🧹 Clear All Alerts
              </button>
            </div>

            {/* 4. REPORT QUEUE */}
            <div className="card" style={{ padding: 14, borderRadius: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: "#dc2626", marginBottom: 10 }}>
                📋 Report Queue
              </h3>
              <div style={{ display: "flex", gap: 6, marginBottom: 10, overflowX: "auto" }}>
                {["pending", "action_taken", "dismissed"].map((s) => (
                  <button
                    key={s}
                    onClick={() => {
                      setReportQueueFilter(s);
                      getReportQueue(s)
                        .then(setReportQueue)
                        .catch(() => {});
                    }}
                    style={{
                      padding: "6px 12px",
                      borderRadius: 20,
                      fontSize: 11,
                      fontWeight: 700,
                      border: "none",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      background:
                        reportQueueFilter === s ? "rgba(108,92,231,0.18)" : "rgba(27,22,56,0.06)",
                      color: reportQueueFilter === s ? "#6C5CE7" : "rgba(27,22,56,0.65)",
                    }}
                  >
                    {s === "pending"
                      ? "⏳ Pending"
                      : s === "action_taken"
                      ? "✅ Actioned"
                      : "❌ Dismissed"}
                  </button>
                ))}
              </div>
              {reportQueue.length === 0 ? (
                <p style={{ fontSize: 12, color: "rgba(27,22,56,0.5)", textAlign: "center", margin: 8 }}>
                  No reports
                </p>
              ) : (
                reportQueue.map((r) => (
                  <div
                    key={r.id}
                    style={{
                      padding: 10,
                      borderRadius: 12,
                      marginBottom: 8,
                      background: "rgba(255,255,255,0.75)",
                      border: "1px solid rgba(27,22,56,0.08)",
                    }}
                  >
                    <p style={{ fontSize: 12, fontWeight: 700, margin: 0 }}>
                      vs {safeStr(r.reportedName, "User")} ({safeStr(r.category, "General")})
                    </p>
                    <p style={{ fontSize: 11, color: "rgba(27,22,56,0.65)", margin: "4px 0" }}>
                      {safeStr(r.reason)} — {safeStr(r.details, "No details")}
                    </p>
                    {r.status === "pending" && (
                      <div style={{ display: "flex", gap: 6, marginTop: 6 }}>
                        <button
                          className="btn btn-primary btn-sm"
                          style={{ fontSize: 10, padding: "4px 10px" }}
                          onClick={async () => {
                            await reviewReport(r.id, "action_taken", user.uid).catch(() => {});
                            setReportQueue((prev) => prev.filter((x) => x.id !== r.id));
                            showToast("Marked action taken", "success");
                          }}
                        >
                          ✅ Action
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ fontSize: 10, padding: "4px 10px" }}
                          onClick={async () => {
                            await reviewReport(r.id, "dismissed", user.uid).catch(() => {});
                            setReportQueue((prev) => prev.filter((x) => x.id !== r.id));
                            showToast("Dismissed", "info");
                          }}
                        >
                          ❌ Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* 5. OFFICIAL ROOM MANAGER */}
            <div className="card" style={{ padding: 14, borderRadius: 16 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: "#0284c7", marginBottom: 10 }}>
                🏠 Official Room Manager
              </h3>
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                <input
                  value={ormRoomName}
                  onChange={(e) => setOrmRoomName(e.target.value)}
                  placeholder="Official Room Name"
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "10px 12px",
                    borderRadius: 12,
                    border: "1px solid rgba(108,92,231,0.25)",
                    background: "rgba(255,255,255,0.92)",
                    color: "#1B1638",
                  }}
                />
                <div style={{ display: "flex", gap: 8 }}>
                  <select
                    value={ormTheme}
                    onChange={(e) => setOrmTheme(e.target.value)}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: "1px solid rgba(108,92,231,0.25)",
                      background: "rgba(255,255,255,0.92)",
                      color: "#1B1638",
                    }}
                  >
                    {ROOM_THEMES.map((t: any) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={ormSeatCount}
                    onChange={(e) => setOrmSeatCount(e.target.value)}
                    style={{
                      width: 100,
                      padding: "10px 12px",
                      borderRadius: 12,
                      border: "1px solid rgba(108,92,231,0.25)",
                      background: "rgba(255,255,255,0.92)",
                      color: "#1B1638",
                    }}
                  >
                    {["10", "15", "20"].map((n) => (
                      <option key={n} value={n}>
                        {n} Seats
                      </option>
                    ))}
                  </select>
                </div>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={ormOfficialOnly}
                    onChange={(e) => setOrmOfficialOnly(e.target.checked)}
                  />
                  Official only mic
                </label>
                <label
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={ormAutoEntry}
                    onChange={(e) => setOrmAutoEntry(e.target.checked)}
                  />
                  Auto-entry for new users
                </label>
                <button
                  className="btn btn-primary"
                  disabled={ormLoading}
                  onClick={async () => {
                    setOrmLoading(true);
                    try {
                      const room = await ensureOfficialRoom(user.uid, user.name, user.avatar);
                      await updateRoomSettings(room.id, {
                        name: ormRoomName.trim() || room.name,
                        theme: ormTheme,
                        micPermission: ormOfficialOnly ? "admin_only" : "all",
                      } as any);
                      await setRoomSeatCount(room.id, Number(ormSeatCount));
                      await setAutoEntryRoom(ormAutoEntry ? room.id : null);
                      showToast("Official room updated!", "success");
                    } catch {
                      showToast("ORM update failed", "error");
                    }
                    setOrmLoading(false);
                  }}
                >
                  {ormLoading ? "Saving..." : "💾 Save Official Room"}
                </button>
              </div>
            </div>

            {/* 6. OFFICIAL GUIDELINES */}
            <button
              className="btn btn-ghost"
              onClick={() => {
                setShowAdminPanel(false);
                setShowOfficialRules(true);
              }}
            >
              📜 Official Guidelines
            </button>
          </div>
        </BottomSheet>
      )}

      {/* Official Guidelines Sheet */}
      {showOfficialRules && (
        <BottomSheet
          title="📜 Official Guidelines"
          onClose={() => setShowOfficialRules(false)}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {[
              { icon: "🤝", rule: "Be respectful to all users.", color: "#059669" },
              { icon: "⚠️", rule: "Do not abuse Kick/Mute powers.", color: "#d97706" },
              { icon: "⚖️", rule: "Solve conflicts neutrally.", color: "#0284c7" },
              { icon: "📢", rule: "Report severe violations to Super Admin.", color: "#dc2626" },
              { icon: "👑", rule: "Your frame and tag represent the app's reputation.", color: "#b45309" },
            ].map((item, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: "14px 16px",
                  borderRadius: 14,
                  background: "rgba(255,255,255,0.82)",
                  border: `1px solid ${item.color}40`,
                }}
              >
                <span style={{ fontSize: 20, flexShrink: 0 }}>{item.icon}</span>
                <p style={{ fontSize: 13, fontWeight: 700, color: "#1B1638", margin: 0, lineHeight: 1.5 }}>
                  {item.rule}
                </p>
              </div>
            ))}
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
