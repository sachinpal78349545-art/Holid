// ProfilePage.tsx – Fixed React Error #31 + Safe data rendering
import React, { useState, useEffect, useCallback } from "react";
import { signOut } from "firebase/auth";
import { auth, db } from "../lib/firebase";
import {
  Backpack,
  ChevronRight,
  Copy,
  Crown,
  Gem,
  HandCoins,
  HelpCircle,
  Mic2,
  QrCode,
  Settings,
  Sparkles,
  Store,
  Trophy,
  UserRound,
  UsersRound,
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
  setUserCoins,
  deleteUserAvatar,
  resetUserName,
  deviceBanUser,
  shadowBanUser,
  removeShadowBan,
} from "../lib/userService";
import { sendGlobalAlert, clearGlobalAlerts } from "../lib/notificationService";
import {
  updateRoomSettings,
  setRoomSeatCount,
  wipeDummyRooms,
  setAutoEntryRoom,
  getAutoEntryRoom,
  ensureOfficialRoom,
  ROOM_THEMES,
} from "../lib/roomService";
import { HELP_ARTICLES } from "../lib/supportService";
import { getOrCreateConversation } from "../lib/chatService";
import { useToast } from "../lib/toastContext";
import TasksPanel from "../components/TasksPanel";
import RankingBoardPage from "../components/home/RankingBoardPage";
import SuperAdminAvatar from "../components/SuperAdminAvatar";
import FantasyFrame from "../components/frames/FantasyFrame";
import OfficialBadge from "../components/OfficialBadge";
import {
  Language,
  LANGUAGE_OPTIONS,
  getCurrentLanguage,
  setLanguage,
} from "../lib/i18n";
import {
  Family,
  createFamily,
  joinFamily,
  leaveFamily,
  getUserFamily,
  getAllFamilies,
  getFamilyIcons,
} from "../lib/familyService";
import { Report, getReportQueue, reviewReport } from "../lib/reportService";
import SettingsPage from "./SettingsPage";
import UserLevelPage from "./UserLevelPage";
import StorePage from "./StorePage";
import HostAgencyApply from "../components/HostAgencyApply";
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

// ================= SAFE HELPERS (React Error #31 से बचाव) =================
function safeStr(v: any, fallback = ""): string {
  if (typeof v === "string") return v;
  if (typeof v === "number" && !Number.isNaN(v)) return String(v);
  return fallback;
}

function safeNum(v: any, fallback = 0): number {
  if (typeof v === "number" && !Number.isNaN(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && !Number.isNaN(Number(v))) {
    return Number(v);
  }
  return fallback;
}

function safeCount(val: any): number {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (typeof val === "string" && val.trim() !== "" && !Number.isNaN(Number(val))) {
    return Number(val);
  }
  if (Array.isArray(val)) return val.length;
  if (val && typeof val === "object") return Object.keys(val).length;
  return 0;
}

function safeList(val: any): string[] {
  if (Array.isArray(val)) {
    return val
      .map(x => (typeof x === "string" ? x : x?.uid || x?.id || ""))
      .filter(Boolean);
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
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return age >= 0 ? String(age) : "—";
}

function BottomSheet({
  children,
  onClose: _onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "linear-gradient(160deg, #0d001a 0%, #1a0030 100%)",
        zIndex: 1100,
        display: "flex",
        flexDirection: "column",
        animation: "pageSlideIn 0.25s ease",
        fontFamily: "'Poppins', 'Inter', sans-serif",
      }}
    >
      <div style={{ flex: 1, overflowY: "auto", padding: "16px 16px 48px" }}>
        {children}
      </div>
    </div>
  );
}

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
  const [showRankingPage, setShowRankingPage] = useState(false);
  const [showLevelPage, setShowLevelPage] = useState(false);
  const [showStorePage, setShowStorePage] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showPrivacyPolicy, setShowPrivacyPolicy] = useState(false);
  const [showBlocked, setShowBlocked] = useState(false);
  const [showFriendRequests, setShowFriendRequests] = useState(false);
  const [showFriendsList, setShowFriendsList] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHelpArticle, setShowHelpArticle] = useState<string | null>(null);
  const [showBackpack, setShowBackpack] = useState(false);
  const [storeCategory, setStoreCategory] = useState<"frame" | "entry" | "theme">("frame");
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showOfficialRules, setShowOfficialRules] = useState(false);
  const [adminPromoteId, setAdminPromoteId] = useState("");
  const [adminLookupResult, setAdminLookupResult] = useState<UserProfile | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [friendProfiles, setFriendProfiles] = useState<UserProfile[]>([]);
  const [blockedProfiles, setBlockedProfiles] = useState<UserProfile[]>([]);
  const [showFollowersList, setShowFollowersList] = useState(false);
  const [showFollowingList, setShowFollowingList] = useState(false);
  const [followerProfiles, setFollowerProfiles] = useState<UserProfile[]>([]);
  const [followingProfiles, setFollowingProfiles] = useState<UserProfile[]>([]);
  const [followerLoading, setFollowerLoading] = useState(false);
  const [followingLoading, setFollowingLoading] = useState(false);
  const [viewingProfile, setViewingProfile] = useState<UserProfile | null>(null);
  const [showBanMenu, setShowBanMenu] = useState(false);
  const [banLoading, setBanLoading] = useState(false);
  const [walletEditId, setWalletEditId] = useState("");
  const [walletEditUser, setWalletEditUser] = useState<UserProfile | null>(null);
  const [walletNewCoins, setWalletNewCoins] = useState("");
  const [walletLoading, setWalletLoading] = useState(false);
  const [globalAlertText, setGlobalAlertText] = useState("");
  const [alertSending, setAlertSending] = useState(false);
  const [modLoading, setModLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [ormRoomName, setOrmRoomName] = useState("");
  const [ormTheme, setOrmTheme] = useState("galaxy");
  const [ormSeatCount, setOrmSeatCount] = useState("12");
  const [ormOfficialOnly, setOrmOfficialOnly] = useState(false);
  const [ormAutoEntry, setOrmAutoEntry] = useState(false);
  const [ormLoading, setOrmLoading] = useState(false);
  const [ormLoaded, setOrmLoaded] = useState(false);
  const [showFamily, setShowFamily] = useState(false);
  const [showApply, setShowApply] = useState(false);
  const [myFamily, setMyFamily] = useState<Family | null>(null);
  const [allFamilies, setAllFamilies] = useState<Family[]>([]);
  const [_familyLoading, setFamilyLoading] = useState(false);
  const [showCreateFamily, setShowCreateFamily] = useState(false);
  const [newFamilyName, setNewFamilyName] = useState("");
  const [newFamilyIcon, setNewFamilyIcon] = useState("👑");
  const [newFamilyDesc, setNewFamilyDesc] = useState("");
  const [showLanguage, setShowLanguage] = useState(false);
  const [currentLang, setCurrentLang] = useState<Language>(getCurrentLanguage());
  const [showReportQueue, setShowReportQueue] = useState(false);
  const [reportQueue, setReportQueue] = useState<Report[]>([]);
  const [reportQueueFilter, setReportQueueFilter] = useState<string>("pending");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const { showToast } = useToast();

  const isAdmin = isSuperAdmin(user);

  const subPageStates = [
    showLevelPage, showStorePage, showSettings, showAchievements,
    showPrivacyPolicy, showBlocked, showFriendRequests, showFriendsList,
    showReport, showSearch, showFeedback, showHelp, showBackpack,
    showAdminPanel, showOfficialRules, showFamily, showLanguage, showReportQueue, showApply,
    viewingProfile, showFollowersList, showFollowingList,
  ];

  useEffect(() => {
    const anySubPageOpen = subPageStates.some(state => state === true);
    const styleId = "profile-nav-hider";
    let style = document.getElementById(styleId) as HTMLStyleElement | null;

    if (anySubPageOpen) {
      if (!style) {
        style = document.createElement("style");
        style.id = styleId;
        document.head.appendChild(style);
      }
      style.textContent = `
        .bottom-navigation, .bottom-nav, .tab-bar, .bottom-tabs,
        .navigation-bar, .nav-bar-bottom, footer, nav.bottom,
        [class*='BottomNav'], [class*='bottomNav'], [class*='TabBar'],
        [class*='bottom-bar'], [class*='bottomBar']
        {
          display: none !important;
        }
      `;
    } else {
      if (style) style.remove();
    }
  }, subPageStates);

  useEffect(() => {
    if (showLevelPage) onOpenSubPage?.("level");
    else onCloseSubPage?.();
  }, [showLevelPage, onOpenSubPage, onCloseSubPage]);

  useEffect(() => {
    if (showStorePage) onOpenSubPage?.("store");
    else onCloseSubPage?.();
  }, [showStorePage, onOpenSubPage, onCloseSubPage]);

  const openSubPage = useCallback((id: string) => onOpenSubPage?.(id), [onOpenSubPage]);
  const closeSubPage = useCallback(() => onCloseSubPage?.(), [onCloseSubPage]);

  const loadFriends = async () => {
    const friends = safeList((user as any).friendsList || (user as any).friends);
    const profiles: UserProfile[] = [];
    for (const fid of friends.slice(0, 50)) {
      const p = await getUser(fid);
      if (p) profiles.push(p);
    }
    setFriendProfiles(profiles);
  };

  const loadFollowers = async () => {
    setFollowerLoading(true);
    try {
      const freshUser = await getUser(user.uid);
      const list = safeList(
        (freshUser as any)?.followersList || (freshUser as any)?.followers
      );
      const profiles: UserProfile[] = [];
      for (const uid of list.slice(0, 50)) {
        const p = await getUser(uid);
        if (p) profiles.push(p);
      }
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
      const freshUser = await getUser(user.uid);
      const list = safeList(
        (freshUser as any)?.followingList || (freshUser as any)?.following
      );
      const profiles: UserProfile[] = [];
      for (const uid of list.slice(0, 50)) {
        const p = await getUser(uid);
        if (p) profiles.push(p);
      }
      setFollowingProfiles(profiles);
    } catch {
      showToast("Failed to load following", "error");
    } finally {
      setFollowingLoading(false);
    }
  };

  const loadBlocked = async () => {
    const blocked = safeList((user as any).blockedList);
    const profiles: UserProfile[] = [];
    for (const bid of blocked.slice(0, 50)) {
      const p = await getUser(bid);
      if (p) profiles.push(p);
    }
    setBlockedProfiles(profiles);
  };

  useEffect(() => {
    if (isAdmin) ensureSuperAdmin(user.uid).catch(console.error);
    if (isAdmin && !ormLoaded) {
      (async () => {
        try {
          const room = await ensureOfficialRoom(user.uid, user.name, user.avatar);
          setOrmRoomName(room.name || "New Friends Zone");
          setOrmTheme(room.theme || "galaxy");
          setOrmSeatCount(String(room.seats?.length || 12));
          setOrmOfficialOnly(room.micPermission === "admin_only");
          const autoRoom = await getAutoEntryRoom();
          setOrmAutoEntry(autoRoom === "11111");
          setOrmLoaded(true);
        } catch (e) {
          console.error("ORM load error:", e);
        }
      })();
    }
  }, [isAdmin, user.uid, ormLoaded]);

  useEffect(() => {
    const unsub = subscribeFriendRequests(user.uid, setFriendRequests);
    return unsub;
  }, [user.uid]);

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
    const req = friendRequests.find(r => r.id === reqId);
    await respondFriendRequest(user.uid, reqId, accept);
    setFriendRequests(prev => prev.filter(r => r.id !== reqId));
    if (accept && req) {
      showToast(`${safeStr(req.fromName)} added as friend! You can now chat.`, "success");
      try {
        await getOrCreateConversation(
          user.uid,
          safeStr(user.name),
          safeStr(user.avatar),
          req.fromUid,
          safeStr(req.fromName),
          safeStr(req.fromAvatar)
        );
      } catch {}
    } else {
      showToast("Request declined", "info");
    }
  };

  const handleFriendBlock = async (req: FriendRequest) => {
    await respondFriendRequest(user.uid, req.id, false);
    await blockUser(user.uid, req.fromUid);
    setFriendRequests(prev => prev.filter(r => r.id !== req.id));
    showToast(`${safeStr(req.fromName)} blocked`, "info");
  };

  const handleUnblock = async (uid: string) => {
    await unblockUser(user.uid, uid);
    setBlockedProfiles(prev => prev.filter(p => p.uid !== uid));
    showToast("User unblocked", "info");
  };

  const handleRemoveFriend = async (uid: string) => {
    await removeFriend(user.uid, uid);
    setFriendProfiles(prev => prev.filter(p => p.uid !== uid));
    showToast("Friend removed", "info");
  };

  const handleSearch = async () => {
    if (searchQuery.trim().length < 2) return;
    const results = await searchUsers(searchQuery.trim());
    setSearchResults(results.filter(u => u.uid !== user.uid));
  };

  const handleAddFriend = async (target: UserProfile) => {
    await sendFriendRequest(
      user.uid,
      safeStr(user.name),
      safeStr(user.avatar),
      target.uid
    );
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
      showToast(`${safeStr(adminLookupResult.name)} promoted to Official!`, "success");
      setAdminLookupResult({
        ...adminLookupResult,
        globalRole: "official",
        frame: "assets/frames/official_frame.png",
      });
    } catch {
      showToast("Failed to promote", "error");
    }
    setAdminLoading(false);
  };

  const handleDemoteOfficial = async () => {
    if (!adminLookupResult) return;
    setAdminLoading(true);
    try {
      await removeOfficialRole(adminLookupResult.uid);
      showToast(`${safeStr(adminLookupResult.name)} demoted to User`, "info");
      setAdminLookupResult({ ...adminLookupResult, globalRole: "user", frame: undefined });
    } catch {
      showToast("Failed to demote", "error");
    }
    setAdminLoading(false);
  };

  const handleMenu = (action: string) => {
    if (action === "edit") onEditProfile();
    if (action === "wallet") {
      if (onRecharge) onRecharge();
      return;
    }
    if (action === "achievements") {
      openSubPage("achievements");
      setShowAchievements(true);
    }
    if (action === "daily") {
      openSubPage("tasks");
      setShowTasksPanel(true);
    }
    if (action === "privacyPolicy") {
      openSubPage("privacyPolicy");
      setShowPrivacyPolicy(true);
    }
    if (action === "blocked") {
      openSubPage("blocked");
      setShowBlocked(true);
      loadBlocked();
    }
    if (action === "friendRequests") {
      openSubPage("friendRequests");
      setShowFriendRequests(true);
    }
    if (action === "friendsList") {
      openSubPage("friendsList");
      setShowFriendsList(true);
      loadFriends();
    }
    if (action === "store") {
      setShowStorePage(true);
      return;
    }
    if (action === "backpack") {
      openSubPage("backpack");
      setShowBackpack(true);
    }
    if (action === "report") {
      openSubPage("report");
      setShowReport(true);
    }
    if (action === "search") {
      openSubPage("search");
      setShowSearch(true);
    }
    if (action === "feedback") {
      openSubPage("feedback");
      setShowFeedback(true);
    }
    if (action === "help") {
      openSubPage("help");
      setShowHelp(true);
    }
    if (action === "admin") {
      openSubPage("admin");
      setShowAdminPanel(true);
      setAdminPromoteId("");
      setAdminLookupResult(null);
    }
    if (action === "officialRules") {
      openSubPage("officialRules");
      setShowOfficialRules(true);
    }
    if (action === "apply") {
      openSubPage("apply");
      setShowApply(true);
    }
    if (action === "reportQueue") {
      openSubPage("reportQueue");
      setShowReportQueue(true);
      getReportQueue(reportQueueFilter).then(setReportQueue).catch(() => {});
    }
    if (action === "family") {
      openSubPage("family");
      setShowFamily(true);
      setFamilyLoading(true);
      getUserFamily(user.uid)
        .then(f => setMyFamily(f))
        .catch(() => {});
      getAllFamilies()
        .then(f => setAllFamilies(f.sort((a, b) => b.weeklyGifts - a.weeklyGifts)))
        .catch(() => {});
      setFamilyLoading(false);
    }
    if (action === "language") {
      openSubPage("language");
      setShowLanguage(true);
    }
  };

  const QUICK_ACTIONS = [
    {
      label: "Ranking",
      icon: Trophy,
      tone: "cream",
      action: () => {
        openSubPage("ranking");
        setShowRankingPage(true);
      },
    },
    { label: "My Store", icon: Store, tone: "peach", action: () => setShowStorePage(true) },
    { label: "Backpack", icon: Backpack, tone: "pink", action: () => handleMenu("backpack") },
    {
      label: "Referral",
      icon: UsersRound,
      tone: "rose",
      action: () => showToast("Referral center coming soon", "info"),
    },
  ];

  const TOOL_ACTIONS = [
    { label: "Host Request", icon: Mic2, action: () => handleMenu("apply") },
    { label: "Agency", icon: UsersRound, action: () => handleMenu("family") },
    { label: "Host", icon: UserRound, action: () => handleMenu("apply") },
    { label: "Diamond Trading", icon: HandCoins, action: () => handleMenu("wallet") },
    { label: "Level", icon: Crown, action: () => setShowLevelPage(true) },
    { label: "My QR Code", icon: QrCode, action: () => showToast("QR code coming soon", "info") },
    { label: "Help", icon: HelpCircle, action: () => handleMenu("help") },
    {
      label: "Settings",
      icon: Settings,
      action: () => {
        openSubPage("settings");
        setShowSettings(true);
      },
    },
  ];

  if (showRankingPage) {
    return (
      <RankingBoardPage
        user={user}
        onBack={() => {
          closeSubPage();
          setShowRankingPage(false);
        }}
      />
    );
  }
  if (showLevelPage) {
    return (
      <UserLevelPage
        user={user}
        onBack={() => setShowLevelPage(false)}
        onUpdate={onUpdate}
      />
    );
  }
  if (showStorePage) {
    return (
      <StorePage
        user={user}
        onBack={() => setShowStorePage(false)}
        onUpdate={onUpdate}
      />
    );
  }

  const userName = safeStr(user.name, "Galaxy Rider");
  const userAvatarStr = safeStr(user.avatar);
  const userIdStr = safeStr((user as any).userId || user.uid);
  const userLevel = safeNum(user.level, 1);
  const userXp = safeNum(user.xp, 0);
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
    <div className="page-scroll no-screenshot profile-redesign">
      <header className="profile-header">
        <div>
          <p className="profile-kicker">GALAXY RIDER</p>
          <h1>My Profile</h1>
        </div>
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

      <section className="profile-identity-card" aria-label="Profile identity">
        <div
          className="profile-avatar-shell"
          onClick={onEditProfile}
          role="button"
          tabIndex={0}
          onKeyDown={event => event.key === "Enter" && onEditProfile()}
        >
          <div className="profile-avatar-ring">
            <div className="profile-avatar-core">
              {isAdmin ? (
                <SuperAdminAvatar src={userAvatarStr} userId={userIdStr} size={76} onClick={onEditProfile} />
              ) : userEquippedFrame === "fantasy_gold_frame" ? (
                <FantasyFrame size={76} variant="gold" animated>
                  {avatarIsImage ? (
                    <img
                      src={userAvatarStr}
                      alt=""
                      className="profile-avatar-image"
                      onError={event => {
                        const img = event.currentTarget;
                        img.style.display = "none";
                        const span = document.createElement("span");
                        span.className = "profile-avatar-fallback";
                        span.textContent = userName.slice(0, 2).toUpperCase() || "GR";
                        img.parentElement?.appendChild(span);
                      }}
                    />
                  ) : (
                    <span className="profile-avatar-fallback">
                      {userAvatarStr || userName.slice(0, 2).toUpperCase() || "GR"}
                    </span>
                  )}
                </FantasyFrame>
              ) : avatarIsImage ? (
                <img
                  src={userAvatarStr}
                  alt={`${userName} profile`}
                  className="profile-avatar-image"
                  onError={event => {
                    const img = event.currentTarget;
                    img.style.display = "none";
                    const span = document.createElement("span");
                    span.className = "profile-avatar-fallback";
                    span.textContent = userName.slice(0, 2).toUpperCase() || "GR";
                    img.parentElement?.appendChild(span);
                  }}
                />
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
              {userGender === "Female" ? "♀" : userGender === "Male" ? "♂" : "•"}{" "}
              {userGender}
            </span>
            <span className="profile-age">{profileAge}</span>
            <button className="profile-level-chip" onClick={() => setShowLevelPage(true)}>
              <Sparkles size={12} /> Lv.{userLevel}
            </button>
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

      <section className="profile-card profile-stats-card" aria-label="Profile statistics">
        {[
          { label: "Friend", value: friendCount },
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
        ].map(stat => (
          <button key={stat.label} className="profile-stat" onClick={stat.action}>
            <strong>{stat.value}</strong>
            <span>{stat.label}</span>
          </button>
        ))}
      </section>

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

      <section className="profile-card profile-section-card" aria-labelledby="quick-actions-title">
        <h3 id="quick-actions-title">Quick Actions</h3>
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

      <section
        className="profile-card profile-section-card profile-tools-card"
        aria-labelledby="tools-title"
      >
        <h3 id="tools-title">Tools</h3>
        <div className="profile-tools-grid">
          {TOOL_ACTIONS.map(({ label, icon: Icon, action }) => (
            <button key={label} className="profile-tool-item" onClick={action}>
              <span className="profile-tool-icon">
                <Icon size={20} strokeWidth={1.8} />
              </span>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>

      <div className="profile-footer-space" />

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
        <AchievementsPage
          user={user}
          onClose={() => {
            closeSubPage();
            setShowAchievements(false);
          }}
        />
      )}

      {showPrivacyPolicy && (
        <PrivacyPolicyPage
          onClose={() => {
            closeSubPage();
            setShowPrivacyPolicy(false);
          }}
        />
      )}

      {showFriendRequests && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowFriendRequests(false);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900 }}>🤝 Friend Requests</h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowFriendRequests(false);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {friendRequests.length === 0 ? (
              <p style={{ textAlign: "center", color: "rgba(162,155,254,0.3)", padding: 32 }}>
                No pending requests
              </p>
            ) : (
              friendRequests.map(req => {
                const fromAvatar = safeStr(req.fromAvatar);
                const fromName = safeStr(req.fromName, "User");
                return (
                  <div
                    key={req.id}
                    className="card"
                    style={{
                      padding: 14,
                      marginBottom: 10,
                      border: "1px solid rgba(108,92,231,0.15)",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                      <div
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 24,
                          fontSize: 24,
                          background: "rgba(108,92,231,0.12)",
                          border: "2px solid rgba(108,92,231,0.3)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          overflow: "hidden",
                        }}
                      >
                        {fromAvatar.startsWith("http") ? (
                          <img
                            src={fromAvatar}
                            alt=""
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "cover",
                              borderRadius: "50%",
                            }}
                          />
                        ) : (
                          <span>{fromAvatar || "👤"}</span>
                        )}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p
                          style={{
                            fontSize: 15,
                            fontWeight: 800,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {fromName}
                        </p>
                        <p
                          style={{
                            fontSize: 10,
                            color: "rgba(162,155,254,0.35)",
                            marginTop: 2,
                          }}
                        >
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
                          cursor: "pointer",
                          background:
                            "linear-gradient(135deg, rgba(0,230,118,0.2), rgba(0,230,118,0.08))",
                          color: "#00e676",
                          fontSize: 13,
                          fontWeight: 800,
                          fontFamily: "inherit",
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
                          cursor: "pointer",
                          background:
                            "linear-gradient(135deg, rgba(255,82,82,0.2), rgba(255,82,82,0.08))",
                          color: "#ff5252",
                          fontSize: 13,
                          fontWeight: 800,
                          fontFamily: "inherit",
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
                          cursor: "pointer",
                          background: "rgba(255,255,255,0.06)",
                          color: "rgba(255,255,255,0.4)",
                          fontSize: 13,
                          fontWeight: 800,
                          fontFamily: "inherit",
                        }}
                      >
                        🚫 Block
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </BottomSheet>
      )}

      {showFriendsList && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowFriendsList(false);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900 }}>
              👥 Friends ({friendCount})
            </h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowFriendsList(false);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {friendProfiles.map(fp => {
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
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <div
                    onClick={() => {
                      setShowFriendsList(false);
                      closeSubPage();
                      setViewingProfile(fp);
                      openSubPage("viewProfile");
                    }}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      fontSize: 20,
                      background: "rgba(108,92,231,0.15)",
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
                      <img
                        src={av}
                        alt=""
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: 20,
                        }}
                      />
                    ) : av && av.length <= 4 ? (
                      av
                    ) : (
                      "👤"
                    )}
                  </div>
                  <div
                    onClick={() => {
                      setShowFriendsList(false);
                      closeSubPage();
                      setViewingProfile(fp);
                      openSubPage("viewProfile");
                    }}
                    style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                  >
                    <p
                      style={{
                        fontSize: 14,
                        fontWeight: 700,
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
                        color: fp.online ? "#00e676" : "rgba(162,155,254,0.35)",
                      }}
                    >
                      {fp.online ? "Online" : "Offline"}
                    </p>
                  </div>
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ fontSize: 10, padding: "4px 10px", borderRadius: 10 }}
                    onClick={async () => {
                      try {
                        await getOrCreateConversation(
                          user.uid,
                          userName,
                          userAvatarStr,
                          fp.uid,
                          nm,
                          av
                        );
                        setShowFriendsList(false);
                        closeSubPage();
                        if (onMessage) onMessage(fp.uid);
                      } catch {
                        showToast("Could not open chat", "error");
                      }
                    }}
                  >
                    💬
                  </button>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: 10, padding: "4px 10px" }}
                    onClick={() => handleRemoveFriend(fp.uid)}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
            {friendProfiles.length === 0 && (
              <p style={{ textAlign: "center", color: "rgba(162,155,254,0.3)", padding: 32 }}>
                No friends yet
              </p>
            )}
          </div>
        </BottomSheet>
      )}

      {showFollowersList && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowFollowersList(false);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900 }}>
              👥 Followers ({followersCount})
            </h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowFollowersList(false);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {followerLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 0",
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <div
                    className="skeleton skeleton-circle"
                    style={{ width: 40, height: 40, flexShrink: 0 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div className="skeleton skeleton-text" style={{ width: "50%" }} />
                  </div>
                </div>
              ))
            ) : followerProfiles.length === 0 ? (
              <p style={{ textAlign: "center", color: "rgba(162,155,254,0.3)", padding: 32 }}>
                No followers yet
              </p>
            ) : (
              followerProfiles.map(fp => {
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
                      borderBottom: "1px solid rgba(255,255,255,0.04)",
                    }}
                  >
                    <div
                      onClick={() => {
                        setShowFollowersList(false);
                        closeSubPage();
                        setViewingProfile(fp);
                        openSubPage("viewProfile");
                      }}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        fontSize: 20,
                        background: "rgba(108,92,231,0.15)",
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
                        <img
                          src={av}
                          alt=""
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            borderRadius: 20,
                          }}
                        />
                      ) : av && av.length <= 4 ? (
                        av
                      ) : (
                        "👤"
                      )}
                    </div>
                    <div
                      onClick={() => {
                        setShowFollowersList(false);
                        closeSubPage();
                        setViewingProfile(fp);
                        openSubPage("viewProfile");
                      }}
                      style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                    >
                      <p
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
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
                          color: fp.online ? "#00e676" : "rgba(162,155,254,0.35)",
                        }}
                      >
                        {fp.online ? "Online" : "Offline"}
                      </p>
                    </div>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ fontSize: 10, padding: "4px 10px", borderRadius: 10 }}
                      onClick={async () => {
                        try {
                          await getOrCreateConversation(
                            user.uid,
                            userName,
                            userAvatarStr,
                            fp.uid,
                            nm,
                            av
                          );
                          setShowFollowersList(false);
                          closeSubPage();
                          if (onMessage) onMessage(fp.uid);
                        } catch {
                          showToast("Could not open chat", "error");
                        }
                      }}
                    >
                      💬 Chat
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </BottomSheet>
      )}

      {showFollowingList && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowFollowingList(false);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900 }}>
              👥 Following ({followingCount})
            </h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowFollowingList(false);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {followingLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 0",
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <div
                    className="skeleton skeleton-circle"
                    style={{ width: 40, height: 40, flexShrink: 0 }}
                  />
                  <div style={{ flex: 1 }}>
                    <div className="skeleton skeleton-text" style={{ width: "50%" }} />
                  </div>
                </div>
              ))
            ) : followingProfiles.length === 0 ? (
              <p style={{ textAlign: "center", color: "rgba(162,155,254,0.3)", padding: 32 }}>
                No one followed yet
              </p>
            ) : (
              followingProfiles.map(fp => {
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
                      borderBottom: "1px solid rgba(255,255,255,0.04)",
                    }}
                  >
                    <div
                      onClick={() => {
                        setShowFollowingList(false);
                        closeSubPage();
                        setViewingProfile(fp);
                        openSubPage("viewProfile");
                      }}
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        fontSize: 20,
                        background: "rgba(108,92,231,0.15)",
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
                        <img
                          src={av}
                          alt=""
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                            borderRadius: 20,
                          }}
                        />
                      ) : av && av.length <= 4 ? (
                        av
                      ) : (
                        "👤"
                      )}
                    </div>
                    <div
                      onClick={() => {
                        setShowFollowingList(false);
                        closeSubPage();
                        setViewingProfile(fp);
                        openSubPage("viewProfile");
                      }}
                      style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                    >
                      <p
                        style={{
                          fontSize: 14,
                          fontWeight: 700,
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
                          color: fp.online ? "#00e676" : "rgba(162,155,254,0.35)",
                        }}
                      >
                        {fp.online ? "Online" : "Offline"}
                      </p>
                    </div>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ fontSize: 10, padding: "4px 10px", borderRadius: 10 }}
                      onClick={async () => {
                        try {
                          await getOrCreateConversation(
                            user.uid,
                            userName,
                            userAvatarStr,
                            fp.uid,
                            nm,
                            av
                          );
                          setShowFollowingList(false);
                          closeSubPage();
                          if (onMessage) onMessage(fp.uid);
                        } catch {
                          showToast("Could not open chat", "error");
                        }
                      }}
                    >
                      💬 Chat
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </BottomSheet>
      )}

      {viewingProfile && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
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
            const vpXp = safeNum(vp.xp, 0);
            const vpFollowers = safeCount((vp as any).followers);
            const vpFollowing = safeCount((vp as any).following);
            const vpFriends = safeCount((vp as any).friends);
            const vpEarnings = safeCount((vp as any).totalEarnings);
            const vpBio = safeStr((vp as any).bio);
            const vpIsFollowing = safeList(
              (user as any).followingList || (user as any).following
            ).includes(vp.uid);

            return (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12, paddingBottom: 16 }}>
                <div style={{ position: "relative" }}>
                  <div
                    className={vp.vip ? "vip-glow-border" : ""}
                    style={{
                      width: 80,
                      height: 80,
                      borderRadius: 40,
                      fontSize: 40,
                      background: "rgba(108,92,231,0.15)",
                      border: vp.vip ? undefined : "3px solid rgba(108,92,231,0.3)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                    }}
                  >
                    {vpIsImg ? (
                      <img
                        src={vpAvatar}
                        alt=""
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "cover",
                          borderRadius: 40,
                        }}
                      />
                    ) : vpAvatar && vpAvatar.length <= 4 ? (
                      vpAvatar
                    ) : (
                      "👤"
                    )}
                  </div>
                  {vp.globalRole === "official" && !isSuperAdmin(vp) && (
                    <OfficialBadge size="sm" />
                  )}
                </div>
                <div style={{ textAlign: "center", marginTop: 4 }}>
                  <p style={{ fontSize: 18, fontWeight: 900 }}>{vpName}</p>
                  <p style={{ fontSize: 11, color: "rgba(162,155,254,0.5)", marginTop: 4 }}>
                    Level {vpLevel} · {vpXp} XP
                  </p>
                  {vpBio && (
                    <p
                      style={{
                        fontSize: 12,
                        color: "rgba(255,255,255,0.6)",
                        marginTop: 6,
                        lineHeight: 1.5,
                      }}
                    >
                      {vpBio}
                    </p>
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: 16,
                    marginTop: 4,
                    flexWrap: "wrap",
                    justifyContent: "center",
                  }}
                >
                  <div style={{ textAlign: "center" }}>
                    <p style={{ fontSize: 16, fontWeight: 900 }}>{vpFollowers}</p>
                    <p style={{ fontSize: 9, color: "rgba(162,155,254,0.4)" }}>Followers</p>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ fontSize: 16, fontWeight: 900 }}>{vpFollowing}</p>
                    <p style={{ fontSize: 9, color: "rgba(162,155,254,0.4)" }}>Following</p>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ fontSize: 16, fontWeight: 900 }}>{vpFriends}</p>
                    <p style={{ fontSize: 9, color: "rgba(162,155,254,0.4)" }}>Friends</p>
                  </div>
                  <div style={{ textAlign: "center" }}>
                    <p style={{ fontSize: 16, fontWeight: 900 }}>🎁 {vpEarnings}</p>
                    <p style={{ fontSize: 9, color: "rgba(162,155,254,0.4)" }}>Gifts</p>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 8, width: "100%" }}>
                  <button
                    className="btn btn-primary"
                    style={{ flex: 1, fontSize: 13, padding: "12px 0", borderRadius: 14 }}
                    onClick={async () => {
                      try {
                        await getOrCreateConversation(
                          user.uid,
                          userName,
                          userAvatarStr,
                          vp.uid,
                          vpName,
                          vpAvatar
                        );
                        setViewingProfile(null);
                        closeSubPage();
                        if (onMessage) onMessage(vp.uid);
                      } catch {
                        showToast("Could not open chat", "error");
                      }
                    }}
                  >
                    💬 Message
                  </button>
                  <button
                    className="btn btn-ghost"
                    style={{ flex: 1, fontSize: 13, padding: "12px 0", borderRadius: 14 }}
                    onClick={async () => {
                      try {
                        if (vpIsFollowing) {
                          showToast("Already following!", "info");
                        } else {
                          const res = await followUser(user.uid, vp.uid);
                          showToast(
                            res.isMutual ? "You're now friends!" : "Followed!",
                            "success"
                          );
                        }
                      } catch {
                        showToast("Follow failed", "error");
                      }
                    }}
                  >
                    {vpIsFollowing ? "✅ Following" : "➕ Follow"}
                  </button>
                  <button
                    className="btn btn-ghost"
                    style={{ flex: 1, fontSize: 13, padding: "12px 0", borderRadius: 14 }}
                    onClick={async () => {
                      try {
                        await sendFriendRequest(
                          user.uid,
                          userName,
                          userAvatarStr,
                          vp.uid
                        );
                        showToast("Friend request sent!", "success");
                      } catch {
                        showToast("Request failed", "error");
                      }
                    }}
                  >
                    🤝 Add Friend
                  </button>
                </div>

                {isAdmin && !isSuperAdmin(vp) && (
                  <div style={{ display: "flex", gap: 8, width: "100%", marginTop: 8 }}>
                    <button
                      disabled={modLoading}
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
                      style={{
                        flex: 1,
                        padding: "11px 0",
                        borderRadius: 12,
                        background: "rgba(255,60,60,0.08)",
                        border: "1px solid rgba(255,60,60,0.2)",
                        color: "#ff5555",
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: "pointer",
                        opacity: modLoading ? 0.5 : 1,
                      }}
                    >
                      🗑️ Delete DP
                    </button>
                    <button
                      disabled={modLoading}
                      onClick={async () => {
                        if (!confirm(`Reset ${vpName}'s name to "Galaxy User"?`)) return;
                        setModLoading(true);
                        try {
                          await resetUserName(vp.uid);
                          const refreshed = await getUser(vp.uid);
                          if (refreshed) setViewingProfile(refreshed);
                          showToast("Name reset to Galaxy User", "success");
                        } catch {
                          showToast("Failed to reset name", "error");
                        }
                        setModLoading(false);
                      }}
                      style={{
                        flex: 1,
                        padding: "11px 0",
                        borderRadius: 12,
                        background: "rgba(255,165,0,0.08)",
                        border: "1px solid rgba(255,165,0,0.2)",
                        color: "#ff9933",
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: "pointer",
                        opacity: modLoading ? 0.5 : 1,
                      }}
                    >
                      🔄 Reset Name
                    </button>
                  </div>
                )}

                {isAdmin && !isSuperAdmin(vp) && (
                  <div style={{ width: "100%", marginTop: 8 }}>
                    <button
                      onClick={() => setShowBanMenu(!showBanMenu)}
                      style={{
                        width: "100%",
                        padding: "13px 0",
                        borderRadius: 14,
                        background:
                          "linear-gradient(135deg, rgba(80,20,60,0.4), rgba(40,10,30,0.6))",
                        border: "1px solid rgba(255,60,60,0.25)",
                        color: "#ff6666",
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                      }}
                    >
                      🛡️ Manage User {showBanMenu ? "▲" : "▼"}
                    </button>

                    {showBanMenu && (
                      <div
                        style={{
                          marginTop: 10,
                          background:
                            "linear-gradient(135deg, rgba(30,10,25,0.95), rgba(20,8,35,0.98))",
                          border: "1px solid rgba(255,60,60,0.15)",
                          borderRadius: 16,
                          padding: 12,
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        <p
                          style={{
                            fontSize: 11,
                            color: "rgba(255,150,150,0.5)",
                            fontWeight: 600,
                            textAlign: "center",
                            marginBottom: 4,
                          }}
                        >
                          {isUserBanned(vp)
                            ? "🔴 User is currently BANNED"
                            : "🟢 User is active"}
                        </p>

                        {(["4h", "24h", "7d", "permanent"] as const).map(duration => {
                          let label = "";
                          let desc = "";
                          let icon = "";
                          if (duration === "4h") {
                            label = "4 Hours Ban";
                            desc = "Temporary restriction";
                            icon = "⏰";
                          } else if (duration === "24h") {
                            label = "24 Hours Ban";
                            desc = "Daily restriction";
                            icon = "📅";
                          } else if (duration === "7d") {
                            label = "7 Days Ban";
                            desc = "Weekly restriction";
                            icon = "📆";
                          } else {
                            label = "Permanent ID Ban";
                            desc = "Total access block";
                            icon = "🚫";
                          }
                          return (
                            <button
                              key={duration}
                              disabled={banLoading}
                              onClick={async () => {
                                if (
                                  !confirm(
                                    `Are you sure you want to apply "${label}" to ${vpName}?`
                                  )
                                )
                                  return;
                                setBanLoading(true);
                                try {
                                  await banUser(vp.uid, duration, user.uid);
                                  const refreshed = await getUser(vp.uid);
                                  if (refreshed) setViewingProfile(refreshed);
                                  showToast(
                                    `${vpName} has been banned (${label})`,
                                    "success"
                                  );
                                } catch {
                                  showToast("Ban failed", "error");
                                }
                                setBanLoading(false);
                              }}
                              style={{
                                padding: "11px 14px",
                                borderRadius: 12,
                                background: "rgba(255,40,40,0.08)",
                                border: "1px solid rgba(255,60,60,0.15)",
                                color: duration === "permanent" ? "#ff3333" : "#ff5555",
                                fontWeight: duration === "permanent" ? 800 : 600,
                                fontSize: 13,
                                cursor: "pointer",
                                display: "flex",
                                alignItems: "center",
                                gap: 10,
                                textAlign: "left",
                                opacity: banLoading ? 0.5 : 1,
                              }}
                            >
                              <span style={{ fontSize: 18 }}>{icon}</span>
                              <div>
                                <div>{label}</div>
                                <div
                                  style={{
                                    fontSize: 10,
                                    color: "rgba(255,150,150,0.4)",
                                    fontWeight: 400,
                                  }}
                                >
                                  {desc}
                                </div>
                              </div>
                            </button>
                          );
                        })}

                        <div
                          style={{
                            height: 1,
                            background: "rgba(255,255,255,0.06)",
                            margin: "4px 0",
                          }}
                        />

                        <button
                          disabled={banLoading || !isUserBanned(vp)}
                          onClick={async () => {
                            if (!confirm(`Remove ban from ${vpName}?`)) return;
                            setBanLoading(true);
                            try {
                              await unbanUser(vp.uid, user.uid);
                              const refreshed = await getUser(vp.uid);
                              if (refreshed) setViewingProfile(refreshed);
                              showToast(`${vpName} has been unbanned`, "success");
                            } catch {
                              showToast("Unban failed", "error");
                            }
                            setBanLoading(false);
                          }}
                          style={{
                            padding: "11px 14px",
                            borderRadius: 12,
                            background: "rgba(0,200,100,0.08)",
                            border: "1px solid rgba(0,200,100,0.2)",
                            color: isUserBanned(vp)
                              ? "#00cc66"
                              : "rgba(0,200,100,0.3)",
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
                          <div>
                            <div>Remove Ban</div>
                            <div
                              style={{
                                fontSize: 10,
                                color: "rgba(0,200,100,0.4)",
                                fontWeight: 400,
                              }}
                            >
                              Restore access
                            </div>
                          </div>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()}
        </BottomSheet>
      )}

      {showBlocked && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowBlocked(false);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900 }}>🚫 Blocked Users</h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowBlocked(false);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {blockedProfiles.length === 0 ? (
              <p style={{ textAlign: "center", color: "rgba(162,155,254,0.3)", padding: 32 }}>
                No blocked users
              </p>
            ) : (
              blockedProfiles.map(bp => (
                <div
                  key={bp.uid}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 0",
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <span style={{ fontSize: 24 }}>
                    {safeStr(bp.avatar, "👤").slice(0, 4)}
                  </span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 14, fontWeight: 700 }}>
                      {safeStr(bp.name, "User")}
                    </p>
                  </div>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ fontSize: 10, padding: "4px 10px" }}
                    onClick={() => handleUnblock(bp.uid)}
                  >
                    Unblock
                  </button>
                </div>
              ))
            )}
          </div>
        </BottomSheet>
      )}

      {showReport && (
        <ReportPage
          user={user}
          onClose={() => {
            closeSubPage();
            setShowReport(false);
          }}
        />
      )}

      {showSearch && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowSearch(false);
            setSearchResults([]);
            setSearchQuery("");
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900 }}>🔍 Find Users</h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowSearch(false);
                setSearchResults([]);
                setSearchQuery("");
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <input
              className="input-field"
              placeholder="Search by name..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleSearch()}
              style={{ flex: 1, borderRadius: 14, padding: "12px 14px" }}
            />
            <button className="btn btn-primary btn-sm" onClick={handleSearch}>
              🔍
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {searchResults.map(sr => {
              const isFriend = safeList(
                (user as any).friendsList || (user as any).friends
              ).includes(sr.uid);
              return (
                <div
                  key={sr.uid}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "12px 0",
                    borderBottom: "1px solid rgba(255,255,255,0.04)",
                  }}
                >
                  <span style={{ fontSize: 24 }}>
                    {safeStr(sr.avatar, "👤").slice(0, 4)}
                  </span>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 14, fontWeight: 700 }}>
                      {safeStr(sr.name, "User")}
                    </p>
                    <p style={{ fontSize: 10, color: "rgba(162,155,254,0.35)" }}>
                      Lv.{safeNum(sr.level, 1)}
                    </p>
                  </div>
                  {isFriend ? (
                    <span style={{ fontSize: 11, color: "#00e676", fontWeight: 600 }}>
                      Friends
                    </span>
                  ) : (
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ fontSize: 10, padding: "4px 10px" }}
                      onClick={() => handleAddFriend(sr)}
                    >
                      Add Friend
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </BottomSheet>
      )}

      {showFeedback && (
        <FeedbackPage
          user={user}
          onClose={() => {
            closeSubPage();
            setShowFeedback(false);
          }}
        />
      )}

      {showHelp && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowHelp(false);
            setShowHelpArticle(null);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            {showHelpArticle ? (
              <button
                onClick={() => setShowHelpArticle(null)}
                style={{
                  background: "none",
                  border: "none",
                  cursor: "pointer",
                  fontSize: 14,
                  color: "#A29BFE",
                  fontWeight: 600,
                  fontFamily: "inherit",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                ‹ Back
              </button>
            ) : (
              <h2 style={{ fontSize: 18, fontWeight: 900 }}>❓ Help Center</h2>
            )}
            <button
              onClick={() => {
                closeSubPage();
                setShowHelp(false);
                setShowHelpArticle(null);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            {showHelpArticle ? (
              (() => {
                const article = HELP_ARTICLES.find(a => a.id === showHelpArticle);
                if (!article) return null;
                return (
                  <div style={{ padding: "0 4px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                      <span style={{ fontSize: 32 }}>{article.icon}</span>
                      <h3 style={{ fontSize: 17, fontWeight: 800 }}>{article.title}</h3>
                    </div>
                    <p
                      style={{
                        fontSize: 14,
                        color: "rgba(255,255,255,0.75)",
                        lineHeight: 1.8,
                      }}
                    >
                      {article.content}
                    </p>
                  </div>
                );
              })()
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {HELP_ARTICLES.map(article => (
                  <button
                    key={article.id}
                    onClick={() => setShowHelpArticle(article.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      padding: "14px 12px",
                      background: "rgba(255,255,255,0.03)",
                      border: "1px solid rgba(255,255,255,0.06)",
                      borderRadius: 14,
                      cursor: "pointer",
                      fontFamily: "inherit",
                      width: "100%",
                      textAlign: "left",
                    }}
                  >
                    <span style={{ fontSize: 22, width: 28, textAlign: "center" }}>
                      {article.icon}
                    </span>
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 600, color: "rgba(255,255,255,0.8)" }}>
                      {article.title}
                    </span>
                    <span style={{ color: "rgba(162,155,254,0.3)", fontSize: 14 }}>›</span>
                  </button>
                ))}
                <div style={{ textAlign: "center", padding: "16px 0" }}>
                  <p style={{ fontSize: 11, color: "rgba(162,155,254,0.3)" }}>
                    Need more help? Send us feedback!
                  </p>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ marginTop: 8, fontSize: 11 }}
                    onClick={() => {
                      setShowHelp(false);
                      setShowFeedback(true);
                    }}
                  >
                    💬 Send Feedback
                  </button>
                </div>
              </div>
            )}
          </div>
        </BottomSheet>
      )}

      {showAdminPanel && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowAdminPanel(false);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900, color: "#FFD700" }}>
              🛡️ Admin Panel
            </h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowAdminPanel(false);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            <div
              className="card"
              style={{
                padding: 16,
                marginBottom: 14,
                border: "1px solid rgba(255,215,0,0.2)",
              }}
            >
              <h3 style={{ fontSize: 14, fontWeight: 800, marginBottom: 12, color: "#FFD700" }}>
                👑 Official Promoter
              </h3>
              <p style={{ fontSize: 11, color: "rgba(162,155,254,0.5)", marginBottom: 10 }}>
                Enter a User ID to promote or demote as Official
              </p>
              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <input
                  type="text"
                  value={adminPromoteId}
                  onChange={e => {
                    setAdminPromoteId(e.target.value);
                    setAdminLookupResult(null);
                  }}
                  placeholder="Enter User ID..."
                  style={{
                    flex: 1,
                    padding: "10px 14px",
                    borderRadius: 12,
                    border: "1px solid rgba(255,215,0,0.2)",
                    background: "rgba(255,255,255,0.04)",
                    color: "#fff",
                    fontSize: 13,
                    fontFamily: "monospace",
                    outline: "none",
                  }}
                />
                <button
                  className="btn btn-sm"
                  style={{
                    background: "rgba(255,215,0,0.15)",
                    color: "#FFD700",
                    border: "1px solid rgba(255,215,0,0.3)",
                    fontWeight: 700,
                    padding: "8px 16px",
                  }}
                  onClick={handleAdminLookup}
                  disabled={adminLoading}
                >
                  {adminLoading ? "..." : "🔍"}
                </button>
              </div>
              {adminLookupResult && (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: "rgba(255,215,0,0.05)",
                    border: "1px solid rgba(255,215,0,0.15)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 22,
                        fontSize: 22,
                        background: "rgba(108,92,231,0.12)",
                        border:
                          adminLookupResult.globalRole === "official"
                            ? "2px solid #FFD700"
                            : "2px solid rgba(108,92,231,0.3)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                      }}
                    >
                      {safeStr(adminLookupResult.avatar).startsWith("http") ? (
                        <img
                          src={safeStr(adminLookupResult.avatar)}
                          alt=""
                          style={{
                            width: "100%",
                            height: "100%",
                            borderRadius: "50%",
                            objectFit: "cover",
                          }}
                        />
                      ) : (
                        safeStr(adminLookupResult.avatar, "👤").slice(0, 4)
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p
                        style={{
                          fontSize: 14,
                          fontWeight: 800,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {safeStr(adminLookupResult.name, "User")}
                      </p>
                      <p
                        style={{
                          fontSize: 11,
                          color: "rgba(162,155,254,0.5)",
                          fontFamily: "monospace",
                        }}
                      >
                        ID: {safeStr((adminLookupResult as any).userId || adminLookupResult.uid)}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {adminLookupResult.globalRole !== "official" ? (
                      <button
                        className="btn btn-full btn-sm"
                        style={{
                          background:
                            "linear-gradient(135deg, rgba(255,215,0,0.25), rgba(255,215,0,0.1))",
                          border: "1px solid rgba(255,215,0,0.4)",
                          color: "#FFD700",
                          fontWeight: 800,
                          padding: "10px 0",
                        }}
                        onClick={handlePromoteOfficial}
                        disabled={adminLoading}
                      >
                        👑 Promote to Official
                      </button>
                    ) : (
                      <button
                        className="btn btn-full btn-sm btn-danger"
                        style={{ padding: "10px 0", fontWeight: 800 }}
                        onClick={handleDemoteOfficial}
                        disabled={adminLoading}
                      >
                        ❌ Remove Official
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </BottomSheet>
      )}

      {showBackpack && (
        <BackpackPage
          user={user}
          onUpdate={onUpdate}
          showToast={showToast}
          onClose={() => {
            closeSubPage();
            setShowBackpack(false);
          }}
          onVisitStore={category => {
            setShowBackpack(false);
            setShowStorePage(true);
            setStoreCategory(category);
          }}
        />
      )}

      {showOfficialRules && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowOfficialRules(false);
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: 16,
              flexShrink: 0,
            }}
          >
            <h2 style={{ fontSize: 18, fontWeight: 900, color: "#00ffff" }}>
              📜 Official Guidelines
            </h2>
            <button
              onClick={() => {
                closeSubPage();
                setShowOfficialRules(false);
              }}
              style={{
                background: "none",
                border: "none",
                cursor: "pointer",
                fontSize: 20,
                color: "rgba(162,155,254,0.5)",
              }}
            >
              ✕
            </button>
          </div>
          <div style={{ flex: 1, overflowY: "auto" }}>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <p style={{ fontSize: 11, color: "rgba(162,155,254,0.4)", marginTop: 8 }}>
                As an Official, you represent the app
              </p>
            </div>
            {[
              { icon: "🤝", rule: "Be respectful to all users.", color: "#00e676" },
              { icon: "⚠️", rule: "Do not abuse Kick/Mute powers.", color: "#ff9800" },
              { icon: "⚖️", rule: "Solve conflicts neutrally.", color: "#00bcd4" },
              { icon: "📢", rule: "Report severe violations to Super Admin.", color: "#ff5252" },
              { icon: "👑", rule: "Your frame and tag represent the app's reputation.", color: "#FFD700" },
            ].map((item, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 12,
                  padding: "14px 16px",
                  marginBottom: 8,
                  borderRadius: 14,
                  background: `linear-gradient(135deg, ${item.color}08, ${item.color}04)`,
                  border: `1px solid ${item.color}25`,
                }}
              >
                <span style={{ fontSize: 20, flexShrink: 0 }}>{item.icon}</span>
                <p
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: "rgba(255,255,255,0.85)",
                    lineHeight: 1.5,
                  }}
                >
                  {item.rule}
                </p>
              </div>
            ))}
          </div>
        </BottomSheet>
      )}

      {showFamily && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowFamily(false);
            setShowCreateFamily(false);
          }}
        >
          <h3 style={{ fontSize: 18, fontWeight: 900, textAlign: "center", marginBottom: 16 }}>
            👪 Family
          </h3>
          {myFamily ? (
            <div>
              <div style={{ textAlign: "center", marginBottom: 16 }}>
                <span style={{ fontSize: 40 }}>{safeStr(myFamily.icon, "👑")}</span>
                <h4 style={{ fontSize: 16, fontWeight: 800, marginTop: 8 }}>
                  {safeStr(myFamily.name, "Family")}
                </h4>
                <p style={{ fontSize: 12, color: "rgba(162,155,254,0.5)" }}>
                  Level {safeNum(myFamily.level, 1)} • {safeCount(myFamily.memberCount)}/
                  {safeCount(myFamily.maxMembers)} members
                </p>
                <p style={{ fontSize: 11, color: "rgba(162,155,254,0.4)", marginTop: 4 }}>
                  {safeStr(myFamily.description)}
                </p>
              </div>
              {myFamily.announcement && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: 12,
                    background: "rgba(108,92,231,0.08)",
                    border: "1px solid rgba(108,92,231,0.15)",
                    marginBottom: 12,
                  }}
                >
                  <p style={{ fontSize: 12, color: "rgba(162,155,254,0.7)" }}>
                    📢 {safeStr(myFamily.announcement)}
                  </p>
                </div>
              )}
              <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
                <div
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "10px 0",
                    borderRadius: 12,
                    background: "rgba(255,215,0,0.06)",
                    border: "1px solid rgba(255,215,0,0.15)",
                  }}
                >
                  <p style={{ fontSize: 16, fontWeight: 900, color: "#FFD700" }}>
                    {safeCount(myFamily.totalGifts).toLocaleString()}
                  </p>
                  <p style={{ fontSize: 10, color: "rgba(162,155,254,0.4)" }}>Total Gifts</p>
                </div>
                <div
                  style={{
                    flex: 1,
                    textAlign: "center",
                    padding: "10px 0",
                    borderRadius: 12,
                    background: "rgba(108,92,231,0.06)",
                    border: "1px solid rgba(108,92,231,0.15)",
                  }}
                >
                  <p style={{ fontSize: 16, fontWeight: 900, color: "#A29BFE" }}>
                    {safeCount(myFamily.weeklyGifts).toLocaleString()}
                  </p>
                  <p style={{ fontSize: 10, color: "rgba(162,155,254,0.4)" }}>This Week</p>
                </div>
              </div>
              <h5 style={{ fontSize: 13, fontWeight: 800, marginBottom: 8, color: "rgba(255,255,255,0.7)" }}>
                Members
              </h5>
              <div style={{ maxHeight: 200, overflowY: "auto" }}>
                {Object.values(myFamily.members || {})
                  .sort((a: any, b: any) => {
                    const order: Record<string, number> = { leader: 0, elder: 1, member: 2 };
                    return (order[a.role] || 2) - (order[b.role] || 2);
                  })
                  .map((m: any) => (
                    <div
                      key={m.uid}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 0",
                        borderBottom: "1px solid rgba(255,255,255,0.04)",
                      }}
                    >
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: 16,
                          background: "rgba(108,92,231,0.12)",
                        }}
                      >
                        {safeStr(m.avatar, "👤").length <= 4
                          ? safeStr(m.avatar, "👤")
                          : "👤"}
                      </div>
                      <div style={{ flex: 1 }}>
                        <p style={{ fontSize: 13, fontWeight: 700 }}>
                          {safeStr(m.name, "Member")}
                        </p>
                        <p
                          style={{
                            fontSize: 10,
                            color:
                              m.role === "leader"
                                ? "#FFD700"
                                : m.role === "elder"
                                ? "#A29BFE"
                                : "rgba(162,155,254,0.4)",
                          }}
                        >
                          {m.role === "leader"
                            ? "👑 Leader"
                            : m.role === "elder"
                            ? "⭐ Elder"
                            : "Member"}{" "}
                          • {safeCount(m.contribution).toLocaleString()} diamonds
                        </p>
                      </div>
                    </div>
                  ))}
              </div>
              {myFamily.leaderId !== user.uid && (
                <button
                  className="btn btn-danger btn-full"
                  style={{ marginTop: 16, fontSize: 13 }}
                  onClick={async () => {
                    try {
                      await leaveFamily(myFamily.id, user.uid);
                      setMyFamily(null);
                      showToast("Left family", "info");
                    } catch (e: any) {
                      showToast(e?.message || "Failed", "error");
                    }
                  }}
                >
                  Leave Family
                </button>
              )}
            </div>
          ) : (
            <div>
              <button
                className="btn btn-primary btn-full"
                style={{ marginBottom: 16 }}
                onClick={() => setShowCreateFamily(true)}
              >
                ✨ Create Family
              </button>
            </div>
          )}
        </BottomSheet>
      )}

      {showLanguage && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowLanguage(false);
          }}
        >
          <h3 style={{ fontSize: 18, fontWeight: 900, textAlign: "center", marginBottom: 16 }}>
            🌍 Language
          </h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {LANGUAGE_OPTIONS.map(lang => (
              <button
                key={lang.code}
                onClick={() => {
                  setLanguage(lang.code);
                  setCurrentLang(lang.code);
                  document.documentElement.dir =
                    lang.code === "ar" || lang.code === "ur" ? "rtl" : "ltr";
                  showToast(`Language changed to ${lang.nativeName}`, "success");
                }}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "14px 16px",
                  borderRadius: 14,
                  border:
                    currentLang === lang.code
                      ? "1.5px solid #6C5CE7"
                      : "1px solid rgba(255,255,255,0.06)",
                  background:
                    currentLang === lang.code
                      ? "rgba(108,92,231,0.12)"
                      : "rgba(255,255,255,0.02)",
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                <span style={{ fontSize: 24 }}>{lang.flag}</span>
                <div style={{ flex: 1, textAlign: "left" }}>
                  <p
                    style={{
                      fontSize: 14,
                      fontWeight: 700,
                      color:
                        currentLang === lang.code
                          ? "#A29BFE"
                          : "rgba(255,255,255,0.8)",
                    }}
                  >
                    {lang.nativeName}
                  </p>
                  <p style={{ fontSize: 11, color: "rgba(162,155,254,0.4)" }}>
                    {lang.name}
                  </p>
                </div>
                {currentLang === lang.code && (
                  <span style={{ color: "#6C5CE7", fontSize: 18 }}>✓</span>
                )}
              </button>
            ))}
          </div>
        </BottomSheet>
      )}

      {showReportQueue && isAdmin && (
        <BottomSheet
          onClose={() => {
            closeSubPage();
            setShowReportQueue(false);
          }}
        >
          <h3 style={{ fontSize: 18, fontWeight: 900, textAlign: "center", marginBottom: 12 }}>
            📋 Report Queue
          </h3>
          <div style={{ display: "flex", gap: 6, marginBottom: 12, overflowX: "auto" }}>
            {["pending", "action_taken", "dismissed"].map(s => (
              <button
                key={s}
                onClick={() => {
                  setReportQueueFilter(s);
                  getReportQueue(s).then(setReportQueue).catch(() => {});
                }}
                style={{
                  padding: "6px 14px",
                  borderRadius: 20,
                  fontSize: 11,
                  fontWeight: 700,
                  border: "none",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  background:
                    reportQueueFilter === s
                      ? "rgba(108,92,231,0.2)"
                      : "rgba(255,255,255,0.04)",
                  color:
                    reportQueueFilter === s ? "#A29BFE" : "rgba(162,155,254,0.5)",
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
          <div style={{ maxHeight: 400, overflowY: "auto" }}>
            {reportQueue.map(r => (
              <div
                key={r.id}
                style={{
                  padding: "12px 14px",
                  borderRadius: 14,
                  background: "rgba(255,255,255,0.02)",
                  border: "1px solid rgba(255,255,255,0.06)",
                  marginBottom: 8,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,100,130,0.8)" }}>
                    vs {safeStr(r.reportedName, "User")}
                  </span>
                  <span style={{ fontSize: 10, color: "rgba(162,155,254,0.3)" }}>
                    {new Date(r.timestamp).toLocaleDateString()}
                  </span>
                </div>
                <p style={{ fontSize: 12, color: "rgba(162,155,254,0.6)", marginBottom: 4 }}>
                  <strong>By:</strong> {safeStr(r.reporterName, "User")} •{" "}
                  <strong>Category:</strong> {safeStr(r.category, "General")}
                </p>
                <p style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginBottom: 8 }}>
                  {safeStr(r.reason)} — {safeStr(r.details, "No details")}
                </p>
              </div>
            ))}
            {reportQueue.length === 0 && (
              <p style={{ textAlign: "center", fontSize: 13, color: "rgba(162,155,254,0.4)", padding: 24 }}>
                No reports in this category
              </p>
            )}
          </div>
        </BottomSheet>
      )}

      {showTasksPanel && (
        <TasksPanel
          user={user}
          onTaskAction={onTaskAction}
          onClose={() => {
            closeSubPage();
            setShowTasksPanel(false);
          }}
          onUpdate={updated => onUpdate(updated as typeof user)}
        />
      )}

      {showApply && (
        <HostAgencyApply
          uid={user.uid}
          userId={safeStr((user as any).userId || user.uid)}
          name={userName}
          avatar={userAvatarStr}
          totalEarnings={safeCount((user as any).totalEarnings)}
          agencyId={(user as any).agencyId}
          agencyRole={(user as any).agencyRole}
          onClose={() => {
            closeSubPage();
            setShowApply(false);
          }}
        />
      )}
    </div>
  );
}
