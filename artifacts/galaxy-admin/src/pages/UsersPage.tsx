import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Ban,
  ShieldCheck,
  Coins,
  Star,
  Ghost,
  Smartphone,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Check,
  X,
  Crown,
  UserRound,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";

import {
  getAllUsers,
  searchUsers,
  banUser,
  unbanUser,
  shadowBanUser,
  deviceBanUser,
  setOfficialRole,
  setUserCoins,
  UserProfile,
} from "@/lib/adminService";

import { useAdmin } from "@/App";
import { cn } from "@/lib/utils";

// ---------------------------------------------
// BADGE
// ---------------------------------------------

function Badge({
  label,
  color,
}: {
  label: string;
  color: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap",
        color
      )}
    >
      {label}
    </span>
  );
}

// ---------------------------------------------
// USER AVATAR
// ---------------------------------------------

function UserAvatar({ user }: { user: UserProfile }) {
  const [imageError, setImageError] = useState(false);

  const avatarUrl =
    typeof user.avatar === "string" ? user.avatar.trim() : "";

  const validImage =
    avatarUrl.startsWith("https://") ||
    avatarUrl.startsWith("http://");

  useEffect(() => {
    setImageError(false);
  }, [avatarUrl]);

  return (
    <div className="w-11 h-11 rounded-full overflow-hidden shrink-0 bg-primary/15 border border-white/10 flex items-center justify-center">
      {validImage && !imageError ? (
        <img
          src={avatarUrl}
          alt={user.name || "User"}
          className="w-full h-full object-cover"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
        />
      ) : (
        <UserRound className="w-5 h-5 text-primary" />
      )}
    </div>
  );
}

// ---------------------------------------------
// USER ROW
// ---------------------------------------------

function UserRow({
  user,
  adminUid,
  onRefresh,
}: {
  user: UserProfile;
  adminUid: string;
  onRefresh: () => void;
}) {
  const { toast } = useToast();

  const [expanded, setExpanded] = useState(false);
  const [loading, setLoading] = useState(false);

  const [banReason, setBanReason] = useState("");
  const [banDuration, setBanDuration] = useState("");

  const [newCoins, setNewCoins] = useState(
    String(user.coins || 0)
  );

  const [showBanForm, setShowBanForm] = useState(false);
  const [showCoinsForm, setShowCoinsForm] = useState(false);

  async function doAction(
    fn: () => Promise<void>,
    message: string
  ) {
    setLoading(true);

    try {
      await fn();

      toast({
        title: message,
      });

      await onRefresh();
    } catch {
      toast({
        title: "Error",
        description: "Action failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">

      {/* USER MAIN ROW */}

      <div
        role="button"
        tabIndex={0}
        onClick={() => setExpanded((v) => !v)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        className="flex items-center gap-3 p-3 sm:p-4 cursor-pointer hover:bg-muted/30 transition-colors min-w-0"
      >

        {/* DP */}

        <UserAvatar user={user} />

        {/* USER INFORMATION */}

        <div className="flex-1 min-w-0">

          {/* NAME AND BADGES */}

          <div className="flex items-center gap-1.5 flex-wrap min-w-0">

            <span className="font-semibold text-sm text-white max-w-full truncate">
              {user.name || "Unknown User"}
            </span>

            {user.globalRole === "official" && (
              <Badge
                label="Official"
                color="bg-blue-500/20 text-blue-400"
              />
            )}

            {user.isBanned && (
              <Badge
                label="Banned"
                color="bg-red-500/20 text-red-400"
              />
            )}

            {user.shadowBanned && (
              <Badge
                label="Shadow"
                color="bg-yellow-500/20 text-yellow-400"
              />
            )}

            {user.deviceBanned && (
              <Badge
                label="DevBan"
                color="bg-orange-500/20 text-orange-400"
              />
            )}

          </div>

          {/* USER ID */}

          <p className="text-[11px] text-muted-foreground mt-1 truncate">
            ID: {user.userId || "N/A"}
          </p>

          {/* EMAIL */}

          {user.email && (
            <p className="text-[11px] text-muted-foreground truncate mt-0.5">
              {user.email}
            </p>
          )}

        </div>

        {/* RIGHT SIDE */}

        <div className="flex flex-col items-end gap-1.5 shrink-0">

          <div className="flex items-center gap-1 text-yellow-400 font-semibold text-xs">
            <Coins className="w-3.5 h-3.5" />
            <span>
              {Number(user.coins || 0).toLocaleString("en-IN")}
            </span>
          </div>

          <div className="flex items-center gap-1.5">

            <span
              className={cn(
                "w-2 h-2 rounded-full",
                user.online
                  ? "bg-green-400"
                  : "bg-muted-foreground"
              )}
            />

            <span className="text-[10px] text-muted-foreground">
              {user.online ? "Online" : "Offline"}
            </span>

          </div>

          {expanded ? (
            <ChevronUp className="w-4 h-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="w-4 h-4 text-muted-foreground" />
          )}

        </div>

      </div>

      {/* EXPANDED DETAILS */}

      {expanded && (
        <div className="border-t border-border p-3 sm:p-4 space-y-4 bg-muted/10">

          {/* USER STATS */}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">

            <div className="bg-background border border-border rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground">
                Level
              </p>
              <p className="font-semibold text-white mt-1">
                {user.level ?? 1}
              </p>
            </div>

            <div className="bg-background border border-border rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground">
                Coins
              </p>
              <p className="font-semibold text-yellow-400 mt-1">
                {Number(user.coins || 0).toLocaleString("en-IN")}
              </p>
            </div>

            <div className="bg-background border border-border rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground">
                Followers
              </p>
              <p className="font-semibold text-white mt-1">
                {user.followers ?? 0}
              </p>
            </div>

            <div className="bg-background border border-border rounded-lg p-3">
              <p className="text-[11px] text-muted-foreground">
                Rooms Joined
              </p>
              <p className="font-semibold text-white mt-1">
                {user.roomsJoined ?? 0}
              </p>
            </div>

          </div>

          {/* ACTION BUTTONS */}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">

            <Button
              size="sm"
              variant="outline"
              className="text-xs"
              disabled={loading}
              onClick={() =>
                doAction(
                  () =>
                    setOfficialRole(
                      user.uid,
                      user.globalRole !== "official"
                    ),
                  user.globalRole === "official"
                    ? "Official role removed"
                    : "Official role granted"
                )
              }
            >
              <Star className="w-3.5 h-3.5 mr-1.5" />
              {user.globalRole === "official"
                ? "Remove Official"
                : "Make Official"}
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="text-xs"
              disabled={loading}
              onClick={() =>
                doAction(
                  () =>
                    shadowBanUser(
                      user.uid,
                      !user.shadowBanned
                    ),
                  user.shadowBanned
                    ? "Shadow ban removed"
                    : "Shadow banned"
                )
              }
            >
              <Ghost className="w-3.5 h-3.5 mr-1.5" />
              {user.shadowBanned
                ? "Un-Shadow Ban"
                : "Shadow Ban"}
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="text-xs"
              disabled={loading}
              onClick={() =>
                doAction(
                  () =>
                    deviceBanUser(
                      user.uid,
                      !user.deviceBanned
                    ),
                  user.deviceBanned
                    ? "Device ban removed"
                    : "Device banned"
                )
              }
            >
              <Smartphone className="w-3.5 h-3.5 mr-1.5" />
              {user.deviceBanned
                ? "Un-Device Ban"
                : "Device Ban"}
            </Button>

            <Button
              size="sm"
              variant={user.isBanned ? "outline" : "destructive"}
              className="text-xs"
              disabled={loading}
              onClick={() => {
                if (user.isBanned) {
                  doAction(
                    () => unbanUser(user.uid),
                    "User unbanned"
                  );
                } else {
                  setShowBanForm((v) => !v);
                }
              }}
            >
              {user.isBanned ? (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 mr-1.5" />
                  Unban
                </>
              ) : (
                <>
                  <Ban className="w-3.5 h-3.5 mr-1.5" />
                  Ban
                </>
              )}
            </Button>

            <Button
              size="sm"
              variant="outline"
              className="text-xs"
              onClick={() =>
                setShowCoinsForm((v) => !v)
              }
            >
              <Coins className="w-3.5 h-3.5 mr-1.5" />
              Set Coins
            </Button>

          </div>

          {/* BAN FORM */}

          {showBanForm && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-xl p-3 space-y-3">

              <p className="text-sm font-semibold text-destructive">
                Ban User
              </p>

              <Input
                placeholder="Enter ban reason"
                value={banReason}
                onChange={(e) => setBanReason(e.target.value)}
                className="text-xs bg-background"
              />

              <Input
                placeholder="Duration in hours (blank = permanent)"
                type="number"
                min="1"
                value={banDuration}
                onChange={(e) => setBanDuration(e.target.value)}
                className="text-xs bg-background"
              />

              <div className="flex gap-2">

                <Button
                  size="sm"
                  variant="destructive"
                  className="text-xs flex-1"
                  disabled={loading || !banReason.trim()}
                  onClick={() => {
                    doAction(
                      () =>
                        banUser(
                          user.uid,
                          adminUid,
                          banReason,
                          banDuration
                            ? Number(banDuration)
                            : undefined
                        ),
                      "User banned"
                    );

                    setShowBanForm(false);
                  }}
                >
                  <Check className="w-3 h-3 mr-1" />
                  Confirm Ban
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowBanForm(false)}
                >
                  <X className="w-3 h-3" />
                </Button>

              </div>
            </div>
          )}

          {/* COINS FORM */}

          {showCoinsForm && (
            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-3 space-y-3">

              <p className="text-sm font-semibold text-yellow-400">
                Set User Coins
              </p>

              <Input
                type="number"
                min="0"
                value={newCoins}
                onChange={(e) => setNewCoins(e.target.value)}
                className="text-xs bg-background"
              />

              <div className="flex gap-2">

                <Button
                  size="sm"
                  className="text-xs flex-1 bg-yellow-600 hover:bg-yellow-700"
                  disabled={
                    loading ||
                    newCoins.trim() === "" ||
                    !Number.isFinite(Number(newCoins)) ||
                    Number(newCoins) < 0
                  }
                  onClick={() => {
                    doAction(
                      () =>
                        setUserCoins(
                          user.uid,
                          Number(newCoins)
                        ),
                      `Coins set to ${newCoins}`
                    );

                    setShowCoinsForm(false);
                  }}
                >
                  <Check className="w-3 h-3 mr-1" />
                  Save Coins
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCoinsForm(false)}
                >
                  <X className="w-3 h-3" />
                </Button>

              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}

// ---------------------------------------------
// MAIN USERS PAGE
// ---------------------------------------------

export default function UsersPage() {
  const { adminUser } = useAdmin();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState<
    "all" | "online" | "banned" | "official"
  >("all");

  const [loadError, setLoadError] = useState("");

  // LOAD USERS

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");

    try {
      const list = query.trim()
        ? await searchUsers(query.trim())
        : await getAllUsers();

      setUsers(Array.isArray(list) ? list : []);
    } catch (error) {
      console.error("Users loading error:", error);

      setLoadError("Unable to load users. Please try again.");

      toastError();
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    const timer = setTimeout(() => {
      load();
    }, 250);

    return () => clearTimeout(timer);
  }, [load]);

  function toastError() {
    // Error is also shown in the page below.
  }

  // FILTER USERS

  const filtered = users.filter((user) => {
    if (filter === "online") return user.online;
    if (filter === "banned") return user.isBanned;
    if (filter === "official") {
      return user.globalRole === "official";
    }

    return true;
  });

  const filters = [
    { key: "all", label: "All" },
    { key: "online", label: "Online" },
    { key: "banned", label: "Banned" },
    { key: "official", label: "Official" },
  ] as const;

  return (
    <div className="w-full min-w-0 space-y-4 sm:space-y-5">

      {/* PAGE HEADER */}

      <div className="flex items-center justify-between gap-3">

        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Users
          </h1>

          <p className="text-muted-foreground text-xs sm:text-sm mt-1">
            {filtered.length} shown · {users.length} total users
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={load}
          disabled={loading}
          className="shrink-0"
        >
          <RefreshCw
            className={cn(
              "w-3.5 h-3.5 mr-1.5",
              loading && "animate-spin"
            )}
          />
          Refresh
        </Button>

      </div>

      {/* SEARCH */}

      <div className="relative w-full min-w-0">

        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />

        <Input
          placeholder="Search by name, email, or user ID..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="pl-9 w-full bg-card border-border"
        />

      </div>

      {/* FILTERS */}

      <div className="flex gap-2 overflow-x-auto pb-1">

        {filters.map(({ key, label }) => (
          <Button
            key={key}
            size="sm"
            variant={filter === key ? "default" : "outline"}
            onClick={() => setFilter(key)}
            className="text-xs shrink-0"
          >
            {label}
          </Button>
        ))}

      </div>

      {/* ERROR */}

      {loadError && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3 flex items-center justify-between gap-2">

          <p className="text-sm text-destructive">
            {loadError}
          </p>

          <Button size="sm" variant="outline" onClick={load}>
            Retry
          </Button>

        </div>
      )}

      {/* LOADING */}

      {loading ? (
        <div className="space-y-3">

          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-20 bg-card border border-border rounded-xl animate-pulse"
            />
          ))}

        </div>
      ) : filtered.length === 0 ? (

        /* EMPTY STATE */

        <div className="text-center py-16 text-muted-foreground">

          <Crown className="w-10 h-10 mx-auto mb-3 opacity-30" />

          <p className="font-medium">
            No users found
          </p>

          <p className="text-xs mt-1">
            Try changing your search or filter.
          </p>

        </div>

      ) : (

        /* USER LIST */

        <div className="space-y-2 min-w-0">

          {filtered.map((user) => (
            <UserRow
              key={user.uid}
              user={user}
              adminUid={adminUser?.uid || ""}
              onRefresh={load}
            />
          ))}

        </div>
      )}

    </div>
  );
}
