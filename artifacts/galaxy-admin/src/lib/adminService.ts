import { useState, useEffect, useCallback } from "react";
import {
  Search, Ban, ShieldCheck, Coins, Star, Ghost, Smartphone,
  ChevronDown, ChevronUp, RefreshCw, Check, X, Crown,
  UserRound, Pencil, Mail, Calendar, Globe, Users,
  MessageCircle, Award, Shield, Save, ArrowLeft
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
  updateUserProfile,
  UserProfile,
  AdminUserProfileUpdate,
} from "@/lib/adminService";
import { useAdmin } from "@/App";
import { cn } from "@/lib/utils";

type FilterType = "all" | "online" | "banned" | "official";

function Badge({ label, color }: { label: string; color: string }) {
  return (
    <span className={cn(
      "inline-flex items-center px-2 py-1 rounded-md text-[10px] font-bold",
      color
    )}>
      {label}
    </span>
  );
}

function Avatar({ user, size = "large" }: {
  user: UserProfile;
  size?: "small" | "large";
}) {
  const avatar = user.avatar || "";

  const isImage =
    avatar.startsWith("http://") ||
    avatar.startsWith("https://") ||
    avatar.startsWith("data:image/");

  return (
    <div className={cn(
      "rounded-full overflow-hidden shrink-0 flex items-center justify-center",
      "bg-violet-500/15 border border-violet-400/20",
      size === "large" ? "w-20 h-20 text-3xl" : "w-11 h-11 text-xl"
    )}>
      {isImage ? (
        <img
          src={avatar}
          alt={user.name || "User"}
          className="w-full h-full object-cover"
        />
      ) : (
        avatar || <UserRound className="w-6 h-6 text-violet-400" />
      )}
    </div>
  );
}

function Detail({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-white/5 bg-[#111a2e] p-3">
      <p className="text-[11px] text-slate-500 mb-1">{label}</p>
      <div className="text-sm text-white font-medium break-words">
        {value ?? "Not available"}
      </div>
    </div>
}

function UserProfilePanel({
  user,
  adminUid,
  onClose,
  onRefresh,
}: {
  user: UserProfile;
  adminUid: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
}) {
  const { toast } = useToast();

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [form, setForm] = useState({
    name: user.name || "",
    username: user.username || "",
    userId: user.userId || "",
    email: user.email || "",
    age: String(user.age ?? ""),
    gender: user.gender || "",
    country: user.country || "",
    bio: user.bio || "",
    level: String(user.level ?? 1),
    xp: String(user.xp ?? 0),
    coins: String(user.coins ?? 0),
    avatar: user.avatar || "",
  });

  const [banReason, setBanReason] = useState(user.banReason || "");
  const [banDuration, setBanDuration] = useState("");
  const [showBanForm, setShowBanForm] = useState(false);

  const changeField = (key: keyof typeof form, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  async function runAction(
    action: () => Promise<void>,
    successMessage: string
  ) {
    setActionLoading(true);

    try {
      await action();
      toast({ title: successMessage });
      await onRefresh();
    } catch (error) {
      console.error(error);
      toast({
        title: "Action failed",
        description: "Firebase update nahi ho paya. Permissions check karo.",
        variant: "destructive",
      });
    } finally {
      setActionLoading(false);
    }
  }

  async function saveProfile() {
    const age = form.age.trim() ? Number(form.age) : undefined;
    const level = Number(form.level);
    const xp = Number(form.xp);
    const coins = Number(form.coins);

    if (!form.name.trim()) {
      toast({
        title: "Name required",
        variant: "destructive",
      });
      return;
    }

    if (
      (age !== undefined && (!Number.isFinite(age) || age < 0)) ||
      !Number.isFinite(level) || level < 1 ||
      !Number.isFinite(xp) || xp < 0 ||
      !Number.isFinite(coins) || coins < 0
    ) {
      toast({
        title: "Invalid value",
        description: "Age, level, XP aur coins check karo.",
        variant: "destructive",
      });
      return;
    }

    const data: AdminUserProfileUpdate = {
      name: form.name.trim(),
      username: form.username.trim(),
      userId: form.userId.trim(),
      email: form.email.trim(),
      age,
      gender: form.gender,
      country: form.country.trim(),
      bio: form.bio.trim(),
      level,
      xp,
      coins,
      avatar: form.avatar.trim(),
    };

    setSaving(true);

    try {
      await updateUserProfile(user.uid, data);
      toast({ title: "User profile updated" });
      setEditing(false);
      await onRefresh();
    } catch (error) {
      console.error(error);
      toast({
        title: "Profile update failed",
        description: "Firebase permission ya connection check karo.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function confirmBan() {
    if (!banReason.trim()) {
      toast({
        title: "Ban reason required",
        variant: "destructive",
      });
      return;
    }

    const duration = banDuration.trim()
      ? Number(banDuration)
      : undefined;

    if (
      duration !== undefined &&
      (!Number.isFinite(duration) || duration <= 0)
    ) {
      toast({
        title: "Invalid ban duration",
        description: "Hours mein valid duration enter karo.",
        variant: "destructive",
      });
      return;
    }

    await runAction(
      () => banUser(user.uid, adminUid, banReason, duration),
      "User banned successfully"
    );

    setShowBanForm(false);
  }

  const status = user.isBanned
    ? "Banned"
    : user.shadowBanned
      ? "Shadow Banned"
      : user.deviceBanned
        ? "Device Banned"
        : "Active";

  return (
    <div className="fixed inset-0 z-[100] bg-[#080d1b] text-white overflow-y-auto">
      <div className="max-w-5xl mx-auto min-h-full">

        {/* Header */}
        <div className="sticky top-0 z-20 bg-[#0d1528]/95 backdrop-blur border-b border-white/10 px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-white/5 hover:bg-white/10"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div>
              <h2 className="font-bold text-base">User Profile</h2>
              <p className="text-[11px] text-slate-400">
                ID: {user.userId || user.uid}
              </p>
            </div>
          </div>

          {!editing ? (
            <Button
              size="sm"
              onClick={() => setEditing(true)}
              className="bg-violet-600 hover:bg-violet-700"
            >
              <Pencil className="w-4 h-4 mr-1.5" />
              Edit Profile
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setEditing(false)}
            >
              <X className="w-4 h-4 mr-1" />
              Cancel
            </Button>
          )}
        </div>

        <div className="p-4 space-y-4">

          {/* User identity */}
          <section className="rounded-2xl border border-white/10 bg-gradient-to-br from-[#18264a] to-[#111827] p-5">
            <div className="flex flex-wrap items-center gap-4">
              <Avatar user={user} />

              <div className="flex-1 min-w-0">
                <h1 className="text-xl font-bold break-words">
                  {user.name || "Unknown User"}
                </h1>

                <p className="text-sm text-slate-400 mt-1">
                  @{user.username || "username"}
                </p>

                <p className="text-xs text-slate-500 mt-1">
                  Unique ID: {user.userId || user.uid}
                </p>

                <div className="flex flex-wrap gap-2 mt-3">
                  {user.globalRole === "official" && (
                    <Badge label="OFFICIAL" color="bg-blue-500/20 text-blue-300" />
                  )}
                  {user.isBanned && (
                    <Badge label="BANNED" color="bg-red-500/20 text-red-300" />
                  )}
                  {user.shadowBanned && (
                    <Badge label="SHADOW BAN" color="bg-yellow-500/20 text-yellow-300" />
                  )}
                  {user.deviceBanned && (
                    <Badge label="DEVICE BAN" color="bg-orange-500/20 text-orange-300" />
                  )}
                  {user.vip && (
                    <Badge label="VIP" color="bg-amber-500/20 text-amber-300" />
                  )}
                  <Badge
                    label={user.online ? "ONLINE" : "OFFLINE"}
                    color={user.online
                      ? "bg-green-500/20 text-green-300"
                      : "bg-slate-500/20 text-slate-300"}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Edit form */}
          {editing && (
            <section className="rounded-2xl border border-violet-500/30 bg-[#111a2e] p-4 space-y-4">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-violet-400" />
                <h3 className="font-bold">Edit User Information</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([
                  ["name", "Full Name"],
                  ["username", "Username"],
                  ["userId", "Unique ID"],
                  ["email", "Email"],
                  ["age", "Age"],
                  ["gender", "Gender"],
                  ["country", "Country"],
                  ["level", "Level"],
                  ["xp", "XP"],
                  ["coins", "Coins"],
                  ["avatar", "Profile Image URL"],
                ] as [keyof typeof form, string][]).map(([key, label]) => (
                  <div key={key} className="space-y-1">
                    <label className="text-xs text-slate-400">{label}</label>
                    <Input
                      value={form[key]}
                      onChange={e => changeField(key, e.target.value)}
                      type={
                        ["age", "level", "xp", "coins"].includes(key)
                          ? "number"
                          : "text"
                      }
                      className="bg-[#0b1222] border-white/10 text-white"
                    />
                  </div>
                ))}

                <div className="sm:col-span-2 space-y-1">
                  <label className="text-xs text-slate-400">Bio</label>
                  <textarea
                    value={form.bio}
                    onChange={e => changeField("bio", e.target.value)}
                    rows={3}
                    className="w-full rounded-md bg-[#0b1222] border border-white/10 p-3 text-sm text-white outline-none focus:border-violet-500"
                    placeholder="User bio..."
                  />
                </div>
              </div>

              <Button
                onClick={saveProfile}
                disabled={saving}
                className="w-full bg-violet-600 hover:bg-violet-700"
              >
                <Save className="w-4 h-4 mr-2" />
                {saving ? "Saving..." : "Save Profile Changes"}
              </Button>
            </section>
          )}

          {/* Account details */}
          <section className="rounded-2xl border border-white/10 bg-[#111a2e] p-4">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <UserRound className="w-4 h-4 text-violet-400" />
              Account Information
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Detail label="Full Name" value={user.name || "—"} />
              <Detail label="Username" value={user.username || "—"} />
              <Detail label="Unique ID" value={user.userId || user.uid} />
              <Detail label="Email" value={user.email || "—"} />
              <Detail label="Age" value={user.age ?? "—"} />
              <Detail label="Gender" value={user.gender || "—"} />
              <Detail label="Country" value={user.country || "—"} />
              <Detail label="Login Type" value={user.loginType || "—"} />
              <Detail
                label="Account Created"
                value={user.createdAt
                  ? new Date(user.createdAt).toLocaleDateString()
                  : "—"}
              />
              <Detail
                label="Last Seen"
                value={user.lastSeen
                  ? new Date(user.lastSeen).toLocaleString()
                  : "—"}
              />
            </div>

            {user.bio && (
              <div className="mt-3 rounded-xl bg-[#111a2e] border border-white/5 p-3">
                <p className="text-xs text-slate-500 mb-1">Bio</p>
                <p className="text-sm text-white">{user.bio}</p>
              </div>
            )}
          </section>

          {/* Coins and wealth */}
          <section className="rounded-2xl border border-white/10 bg-[#111a2e] p-4">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <Coins className="w-4 h-4 text-yellow-400" />
              Coins Information
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Detail label="Current Coins" value={`🪙 ${user.coins ?? 0}`} />
              <Detail label="Received Coins" value={user.receivedCoins ?? "—"} />
              <Detail label="Spent Coins" value={user.spentCoins ?? "—"} />
              <Detail label="Top Up Coins" value={user.topUpCoins ?? "—"} />
              <Detail label="Received Gifts" value={user.receivedGifts ?? "—"} />
              <Detail label="Withdrawn Coins" value={user.withdrawnCoins ?? "—"} />
            </div>
          </section>

          {/* Level and social stats */}
          <section className="rounded-2xl border border-white/10 bg-[#111a2e] p-4">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-400" />
              Level & Activity
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Detail label="Level" value={user.level ?? 1} />
              <Detail label="XP" value={user.xp ?? 0} />
              <Detail label="VIP Status" value={user.vip ? "VIP" : "Not VIP"} />
              <Detail label="Followers" value={user.followers ?? 0} />
              <Detail label="Following" value={user.following ?? 0} />
              <Detail label="Friends" value={user.friends ?? 0} />
              <Detail label="Rooms Joined" value={user.roomsJoined ?? 0} />
              <Detail label="Messages Sent" value={user.messagesSent ?? 0} />
              <Detail label="Gifts Given" value={user.giftsGiven ?? 0} />
              <Detail label="Total Earnings" value={user.totalEarnings ?? 0} />
            </div>
          </section>

          {/* Account status */}
          <section className="rounded-2xl border border-white/10 bg-[#111a2e] p-4">
            <h3 className="font-bold mb-4 flex items-center gap-2">
              <Shield className="w-4 h-4 text-green-400" />
              Account Status
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <Detail label="Account Status" value={status} />
              <Detail
                label="Global Role"
                value={user.globalRole === "official" ? "Official" : "Normal User"}
              />
              <Detail label="Ban Reason" value={user.banReason || "—"} />
              <Detail
                label="Ban Until"
                value={user.banUntil
                  ? new Date(user.banUntil).toLocaleString()
                  : user.isBanned ? "Permanent / Not specified" : "—"}
              />
            </div>
          </section>

          {/* Admin controls */}
          <section className="rounded-2xl border border-white/10 bg-[#111a2e] p-4 space-y-3">
            <h3 className="font-bold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-violet-400" />
              Admin Controls
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <Button
                variant="outline"
                disabled={actionLoading}
                onClick={() => runAction(
                  () => setOfficialRole(
                    user.uid,
                    user.globalRole !== "official"
                  ),
                  user.globalRole === "official"
                    ? "Official role removed"
                    : "Official role granted"
                )}
              >
                <Star className="w-4 h-4 mr-2" />
                {user.globalRole === "official"
                  ? "Remove Official"
                  : "Make Official"}
              </Button>

              <Button
                variant="outline"
                disabled={actionLoading}
                onClick={() => runAction(
                  () => shadowBanUser(user.uid, !user.shadowBanned),
                  user.shadowBanned
                    ? "Shadow ban removed"
                    : "User shadow banned"
                )}
              >
                <Ghost className="w-4 h-4 mr-2" />
                {user.shadowBanned ? "Remove Shadow Ban" : "Shadow Ban"}
              </Button>

              <Button
                variant="outline"
                disabled={actionLoading}
                onClick={() => runAction(
                  () => deviceBanUser(user.uid, !user.deviceBanned),
                  user.deviceBanned
                    ? "Device ban removed"
                    : "Device banned"
                )}
              >
                <Smartphone className="w-4 h-4 mr-2" />
                {user.deviceBanned ? "Remove Device Ban" : "Device Ban"}
              </Button>

              <Button
                variant={user.isBanned ? "outline" : "destructive"}
                disabled={actionLoading}
                onClick={() => {
                  if (user.isBanned) {
                    runAction(
                      () => unbanUser(user.uid),
                      "User unbanned"
                    );
                  } else {
                    setShowBanForm(v => !v);
                  }
                }}
              >
                {user.isBanned ? (
                  <>
                    <ShieldCheck className="w-4 h-4 mr-2" />
                    Unban User
                  </>
                ) : (
                  <>
                    <Ban className="w-4 h-4 mr-2" />
                    Ban User
                  </>
                )}
              </Button>
            </div>

            {showBanForm && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3 space-y-3">
                <h4 className="text-sm font-semibold text-red-300">
                  Ban User
                </h4>

                <Input
                  value={banReason}
                  onChange={e => setBanReason(e.target.value)}
                  placeholder="Ban reason"
                  className="bg-[#0b1222] border-white/10 text-white"
                />

                <Input
                  value={banDuration}
                  onChange={e => setBanDuration(e.target.value)}
                  type="number"
                  min="1"
                  placeholder="Duration in hours (blank = permanent)"
                  className="bg-[#0b1222] border-white/10 text-white"
                />

                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    disabled={actionLoading}
                    onClick={confirmBan}
                    className="flex-1"
                  >
                    Confirm Ban
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setShowBanForm(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  );
}

export default function UsersPage() {
  const { adminUser } = useAdmin();
  const { toast } = useToast();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);

  const load = useCallback(async () => {
    setLoading(true);

    try {
      const list = query.trim()
        ? await searchUsers(query.trim())
        : await getAllUsers();

      setUsers(list);
    } catch (error) {
      console.error(error);
      toast({
        title: "Users load nahi hue",
        description: "Firebase permissions aur connection check karo.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [query, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = users.filter(user => {
    if (filter === "online") return !!user.online;
    if (filter === "banned") return !!user.isBanned;
    if (filter === "official") return user.globalRole === "official";
    return true;
  });

  const filters: { key: FilterType; label: string }[] = [
    { key: "all", label: "All" },
    { key: "online", label: "Online" },
    { key: "banned", label: "Banned" },
    { key: "official", label: "Official" },
  ];

  return (
    <div className="space-y-5 text-white">

      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Users</h1>
          <p className="text-muted-foreground text-sm">
            {filtered.length} shown · {users.length} total users
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          onClick={load}
          disabled={loading}
        >
          <RefreshCw className={cn(
            "w-3.5 h-3.5 mr-1.5",
            loading && "animate-spin"
          )} />
          Refresh
        </Button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, email, or user ID..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="pl-9 bg-card border-border"
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2">
        {filters.map(item => (
          <Button
            key={item.key}
            size="sm"
            variant={filter === item.key ? "default" : "outline"}
            onClick={() => setFilter(item.key)}
            className={cn(
              "text-xs",
              filter === item.key && "bg-violet-600 hover:bg-violet-700"
            )}
          >
            {item.label}
          </Button>
        ))}
      </div>

      {/* User list */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, index) => (
            <div
              key={index}
              className="h-20 rounded-xl bg-card border border-border animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Crown className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No users found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(user => (
            <button
              key={user.uid}
              type="button"
              onClick={() => setSelectedUser(user)}
              className="w-full text-left rounded-xl border border-white/10 bg-[#111a2e] hover:bg-[#18243c] transition-colors p-3"
            >
              <div className="flex items-center gap-3">
                <Avatar user={user} size="small" />

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-sm truncate">
                      {user.name || "Unknown"}
                    </span>

                    {user.globalRole === "official" && (
                      <Badge
                        label="Official"
                        color="bg-blue-500/20 text-blue-300"
                      />
                    )}

                    {user.isBanned && (
                      <Badge
                        label="Banned"
                        color="bg-red-500/20 text-red-300"
                      />
                    )}

                    {user.shadowBanned && (
                      <Badge
                        label="Shadow"
                        color="bg-yellow-500/20 text-yellow-300"
                      />
                    )}

                    {user.deviceBanned && (
                      <Badge
                        label="Device Ban"
                        color="bg-orange-500/20 text-orange-300"
                      />
                    )}
                  </div>

                  <p className="text-[11px] text-slate-400 mt-1">
                    ID: {user.userId || user.uid}
                  </p>

                  <p className="text-[11px] text-slate-500 truncate">
                    {user.email || "No email"}
                  </p>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-xs text-yellow-400 font-semibold">
                    🪙 {user.coins ?? 0}
                  </p>
                  <p className={cn(
                    "text-[10px] mt-1",
                    user.online ? "text-green-400" : "text-slate-500"
                  )}>
                    ● {user.online ? "Online" : "Offline"}
                  </p>
                  <ChevronDown className="w-4 h-4 text-slate-500 ml-auto mt-1" />
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Full profile */}
      {selectedUser && (
        <UserProfilePanel
          user={users.find(u => u.uid === selectedUser.uid) || selectedUser}
          adminUid={adminUser?.uid || ""}
          onClose={() => setSelectedUser(null)}
          onRefresh={async () => {
            await load();
          }}
        />
      )}
    </div>
  );
}
