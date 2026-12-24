import { useState, useEffect, useCallback } from "react";
import {
  Search, Ban, ShieldCheck, Coins, Star, Ghost, Smartphone,
  ChevronDown, ChevronUp, RefreshCw, Check, X, Crown,
  UserRound, Pencil, Save, Mail, Calendar, Award, Users,
  MessageCircle, Gift, Gem, Shield, Clock, Globe, Zap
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
} from "@/lib/adminService";
import { useAdmin } from "@/App";
import { cn } from "@/lib/utils";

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

function InfoItem({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: any;
  icon?: any;
}) {
  return (
    <div className="rounded-lg border border-border bg-background/60 p-3 min-w-0">
      <div className="flex items-center gap-1.5 text-muted-foreground text-[11px] mb-1">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
      </div>
      <div className="text-sm font-semibold text-white break-words">
        {value === undefined || value === null || value === "" ? "Not set" : String(value)}
      </div>
    </div>
  );
}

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
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showBanForm, setShowBanForm] = useState(false);
  const [showCoinsForm, setShowCoinsForm] = useState(false);

  const [banReason, setBanReason] = useState(user.banReason || "");
  const [banDuration, setBanDuration] = useState("");
  const [newCoins, setNewCoins] = useState(String(user.coins ?? 0));

  const [form, setForm] = useState({
    name: user.name || "",
    email: user.email || "",
    age: String(user.age ?? ""),
    bio: user.bio || "",
    gender: user.gender || "",
    country: user.country || "",
    level: String(user.level ?? 1),
    xp: String(user.xp ?? 0),
  });

  useEffect(() => {
    setForm({
      name: user.name || "",
      email: user.email || "",
      age: String(user.age ?? ""),
      bio: user.bio || "",
      gender: user.gender || "",
      country: user.country || "",
      level: String(user.level ?? 1),
      xp: String(user.xp ?? 0),
    });
    setNewCoins(String(user.coins ?? 0));
  }, [user]);

  const doAction = async (
    fn: () => Promise<void>,
    successMessage: string
  ) => {
    setLoading(true);
    try {
      await fn();
      toast({ title: successMessage });
      await onRefresh();
    } catch (error: any) {
      toast({
        title: "Action failed",
        description: error?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const saveProfile = async () => {
    const age = form.age.trim() === "" ? null : Number(form.age);
    const level = Number(form.level);
    const xp = Number(form.xp);

    if (!form.name.trim()) {
      toast({
        title: "Name is required",
        variant: "destructive",
      });
      return;
    }

    if (age !== null && (!Number.isFinite(age) || age < 0 || age > 120)) {
      toast({
        title: "Enter a valid age",
        variant: "destructive",
      });
      return;
    }

    if (!Number.isFinite(level) || level < 1) {
      toast({
        title: "Enter a valid level",
        variant: "destructive",
      });
      return;
    }

    if (!Number.isFinite(xp) || xp < 0) {
      toast({
        title: "Enter valid XP",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      await updateUserProfile(user.uid, {
        name: form.name.trim(),
        email: form.email.trim(),
        age,
        bio: form.bio.trim(),
        gender: form.gender.trim(),
        country: form.country.trim(),
        level,
        xp,
      });

      toast({ title: "User profile updated successfully" });
      setEditing(false);
      await onRefresh();
    } catch (error: any) {
      toast({
        title: "Profile update failed",
        description: error?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const avatarIsImage =
    typeof user.avatar === "string" &&
    (user.avatar.startsWith("http://") ||
      user.avatar.startsWith("https://") ||
      user.avatar.startsWith("data:image/"));

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden">
      {/* USER LIST ROW */}
      <div
        className="flex items-center gap-3 px-3 py-3 cursor-pointer hover:bg-muted/30 transition-colors"
        onClick={() => setExpanded(v => !v)}
      >
        <div className="w-11 h-11 rounded-full bg-primary/20 border border-border flex items-center justify-center shrink-0 overflow-hidden">
          {avatarIsImage ? (
            <img
              src={user.avatar}
              alt={user.name || "User"}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="text-xl">{user.avatar || "👤"}</span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-semibold text-sm text-white truncate">
              {user.name || "Unknown User"}
            </span>

            {user.globalRole === "official" && (
              <Badge label="OFFICIAL" color="bg-blue-500/20 text-blue-400" />
            )}
            {user.isSuperAdmin && (
              <Badge label="SUPER ADMIN" color="bg-purple-500/20 text-purple-400" />
            )}
            {user.vip && (
              <Badge label="VIP" color="bg-yellow-500/20 text-yellow-400" />
            )}
            {user.isBanned && (
              <Badge label="BANNED" color="bg-red-500/20 text-red-400" />
            )}
            {user.shadowBanned && (
              <Badge label="SHADOW" color="bg-orange-500/20 text-orange-400" />
            )}
          </div>

          <p className="text-[11px] text-muted-foreground truncate">
            ID: {user.userId || user.uid}
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {user.email || "No email"}
          </p>
        </div>

        <div className="text-right shrink-0">
          <div className="text-xs text-yellow-400 font-bold">
            🪙 {(user.coins ?? 0).toLocaleString("en-IN")}
          </div>
          <div className="flex items-center justify-end gap-1 mt-1">
            <span className={cn(
              "w-1.5 h-1.5 rounded-full",
              user.online ? "bg-green-400" : "bg-gray-500"
            )} />
            <span className="text-[10px] text-muted-foreground">
              {user.online ? "Online" : "Offline"}
            </span>
          </div>
        </div>

        {expanded
          ? <ChevronUp className="w-4 h-4 shrink-0 text-muted-foreground" />
          : <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground" />
        }
      </div>

      {/* FULL USER PROFILE */}
      {expanded && (
        <div className="border-t border-border bg-muted/10 p-3 space-y-4">

          {/* PROFILE HEADER */}
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-xl overflow-hidden bg-primary/20 border border-border flex items-center justify-center text-3xl">
              {avatarIsImage ? (
                <img
                  src={user.avatar}
                  alt={user.name || "User"}
                  className="w-full h-full object-cover"
                />
              ) : (
                user.avatar || "👤"
              )}
            </div>

            <div className="flex-1 min-w-0">
              <h2 className="text-lg font-bold text-white break-words">
                {user.name || "Unknown User"}
              </h2>
              <p className="text-xs text-muted-foreground">
                User ID: {user.userId || user.uid}
              </p>
              <div className="flex gap-1.5 flex-wrap mt-1">
                <Badge
                  label={user.globalRole === "official" ? "Official" : "Normal User"}
                  color={user.globalRole === "official"
                    ? "bg-blue-500/20 text-blue-400"
                    : "bg-muted text-muted-foreground"}
                />
                {user.vip && (
                  <Badge label="VIP" color="bg-yellow-500/20 text-yellow-400" />
                )}
                {user.isBanned && (
                  <Badge label="Banned" color="bg-red-500/20 text-red-400" />
                )}
              </div>
            </div>

            <Button
              size="sm"
              variant="outline"
              disabled={loading}
              onClick={() => setEditing(v => !v)}
            >
              {editing ? <X className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
              <span className="ml-1">{editing ? "Close" : "Edit"}</span>
            </Button>
          </div>

          {/* EDIT PROFILE */}
          {editing && (
            <div className="rounded-xl border border-primary/30 bg-background p-3 space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Pencil className="w-4 h-4" />
                Edit User Profile
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-muted-foreground">Full Name</label>
                  <Input
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    placeholder="User name"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground">Email</label>
                  <Input
                    value={form.email}
                    onChange={e => setForm({ ...form, email: e.target.value })}
                    placeholder="Email address"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground">Age</label>
                  <Input
                    type="number"
                    value={form.age}
                    onChange={e => setForm({ ...form, age: e.target.value })}
                    placeholder="Age"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground">Gender</label>
                  <Input
                    value={form.gender}
                    onChange={e => setForm({ ...form, gender: e.target.value })}
                    placeholder="Gender"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground">Country</label>
                  <Input
                    value={form.country}
                    onChange={e => setForm({ ...form, country: e.target.value })}
                    placeholder="Country"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground">Level</label>
                  <Input
                    type="number"
                    min="1"
                    value={form.level}
                    onChange={e => setForm({ ...form, level: e.target.value })}
                    disabled={loading}
                  />
                </div>

                <div>
                  <label className="text-xs text-muted-foreground">XP</label>
                  <Input
                    type="number"
                    min="0"
                    value={form.xp}
                    onChange={e => setForm({ ...form, xp: e.target.value })}
                    disabled={loading}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-muted-foreground">Bio</label>
                <textarea
                  value={form.bio}
                  onChange={e => setForm({ ...form, bio: e.target.value })}
                  placeholder="User bio"
                  disabled={loading}
                  rows={3}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-white outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <Button
                className="w-full"
                onClick={saveProfile}
                disabled={loading}
              >
                <Save className="w-4 h-4 mr-2" />
                {loading ? "Saving..." : "Save Profile"}
              </Button>
            </div>
          )}

          {/* ACCOUNT DETAILS */}
          <div>
            <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
              <UserRound className="w-4 h-4" />
              Account Information
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <InfoItem label="Username / Name" value={user.name} icon={UserRound} />
              <InfoItem label="Email" value={user.email} icon={Mail} />
              <InfoItem label="Unique ID" value={user.userId || user.uid} icon={Shield} />
              <InfoItem label="Age" value={user.age} icon={Calendar} />
              <InfoItem label="Gender" value={user.gender} icon={Users} />
              <InfoItem label="Country" value={user.country} icon={Globe} />
              <InfoItem label="Level" value={user.level ?? 1} icon={Award} />
              <InfoItem label="XP" value={user.xp ?? 0} icon={Zap} />
              <InfoItem label="VIP" value={user.vip ? "Active" : "Not VIP"} icon={Crown} />
              <InfoItem label="Created At" value={
                user.createdAt
                  ? new Date(user.createdAt).toLocaleDateString()
                  : "Not available"
              } icon={Clock} />
              <InfoItem label="Online Status" value={user.online ? "Online" : "Offline"} />
              <InfoItem label="Last Seen" value={
                user.lastSeen
                  ? new Date(user.lastSeen).toLocaleString()
                  : "Not available"
              } icon={Clock} />
            </div>
          </div>

          {/* SOCIAL & PARTY STATS */}
          <div>
            <h3 className="text-sm font-bold text-white mb-2 flex items-center gap-2">
              <Users className="w-4 h-4" />
              Party Activity
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <InfoItem label="Followers" value={user.followers ?? 0} icon={Users} />
              <InfoItem label="Following" value={user.following ?? 0} icon={Users} />
              <InfoItem label="Friends" value={user.friends ?? 0} icon={Users} />
              <InfoItem label="Rooms Joined" value={user.roomsJoined ?? 0} icon={Globe} />
              <InfoItem label="Messages Sent" value={user.messagesSent ?? 0} icon={MessageCircle} />
              <InfoItem label="Gifts Given" value={user.giftsGiven ?? 0} icon={Gift} />
              <InfoItem label="Total Earnings" value={user.totalEarnings ?? 0} icon={Gem} />
              <InfoItem label="Coins" value={(user.coins ?? 0).toLocaleString("en-IN")} icon={Coins} />
            </div>
          </div>

          {/* ACCOUNT STATUS */}
          <div>
            <h3 className="text-sm font-bold text-white mb-2">Account Status</h3>
            <div className="flex flex-wrap gap-2">
              <Badge
                label={user.online ? "Online" : "Offline"}
                color={user.online ? "bg-green-500/20 text-green-400" : "bg-muted text-muted-foreground"}
              />
              <Badge
                label={user.isBanned ? "Blocked" : "Not Blocked"}
                color={user.isBanned ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"}
              />
              <Badge
                label={user.shadowBanned ? "Shadow Banned" : "Normal Visibility"}
                color={user.shadowBanned ? "bg-orange-500/20 text-orange-400" : "bg-green-500/20 text-green-400"}
              />
              <Badge
                label={user.deviceBanned ? "Device Banned" : "Device OK"}
                color={user.deviceBanned ? "bg-red-500/20 text-red-400" : "bg-green-500/20 text-green-400"}
              />
            </div>

            {user.isBanned && user.banReason && (
              <div className="mt-2 rounded-lg bg-red-500/10 border border-red-500/20 p-3 text-xs">
                <p className="text-red-400 font-semibold">Ban Reason</p>
                <p className="text-white mt-1">{user.banReason}</p>
                <p className="text-muted-foreground mt-1">
                  {user.banUntil
                    ? `Until: ${new Date(user.banUntil).toLocaleString()}`
                    : "Permanent ban"}
                </p>
              </div>
            )}
          </div>

          {/* ADMIN ACTIONS */}
          <div>
            <h3 className="text-sm font-bold text-white mb-2">User Management</h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={loading || user.isSuperAdmin}
                onClick={() => doAction(
                  () => setOfficialRole(user.uid, user.globalRole !== "official"),
                  user.globalRole === "official" ? "Official role removed" : "Official role granted"
                )}
              >
                <Star className="w-3.5 h-3.5 mr-1.5" />
                {user.globalRole === "official" ? "Remove Official" : "Make Official"}
              </Button>

              <Button
                size="sm"
                variant="outline"
                disabled={loading || user.isSuperAdmin}
                onClick={() => doAction(
                  () => shadowBanUser(user.uid, !user.shadowBanned),
                  user.shadowBanned ? "Shadow ban removed" : "Shadow banned"
                )}
              >
                <Ghost className="w-3.5 h-3.5 mr-1.5" />
                {user.shadowBanned ? "Remove Shadow" : "Shadow Ban"}
              </Button>

              <Button
                size="sm"
                variant="outline"
                disabled={loading || user.isSuperAdmin}
                onClick={() => doAction(
                  () => deviceBanUser(user.uid, !user.deviceBanned),
                  user.deviceBanned ? "Device ban removed" : "Device banned"
                )}
              >
                <Smartphone className="w-3.5 h-3.5 mr-1.5" />
                {user.deviceBanned ? "Remove Device Ban" : "Device Ban"}
              </Button>

              <Button
                size="sm"
                variant={user.isBanned ? "outline" : "destructive"}
                disabled={loading || user.isSuperAdmin}
                onClick={() => {
                  if (user.isBanned) {
                    doAction(() => unbanUser(user.uid), "User unbanned");
                  } else {
                    setShowBanForm(v => !v);
                  }
                }}
              >
                {user.isBanned
                  ? <><ShieldCheck className="w-3.5 h-3.5 mr-1" />Unban</>
                  : <><Ban className="w-3.5 h-3.5 mr-1" />Ban User</>
                }
              </Button>

              <Button
                size="sm"
                variant="outline"
                disabled={loading}
                onClick={() => setShowCoinsForm(v => !v)}
              >
                <Coins className="w-3.5 h-3.5 mr-1" />
                Set Coins
              </Button>
            </div>
          </div>

          {/* BAN FORM */}
          {showBanForm && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-3 space-y-2">
              <h4 className="text-sm font-bold text-red-400">Ban User</h4>
              <Input
                placeholder="Ban reason"
                value={banReason}
                onChange={e => setBanReason(e.target.value)}
                disabled={loading}
              />
              <Input
                type="number"
                min="1"
                placeholder="Duration in hours (blank = permanent)"
                value={banDuration}
                onChange={e => setBanDuration(e.target.value)}
                disabled={loading}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  className="flex-1"
                  disabled={loading || !banReason.trim()}
                  onClick={() => {
                    const duration = banDuration.trim()
                      ? Number(banDuration)
                      : undefined;

                    if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) {
                      toast({
                        title: "Enter a valid duration",
                        variant: "destructive",
                      });
                      return;
                    }

                    doAction(
                      () => banUser(user.uid, adminUid, banReason.trim(), duration),
                      "User banned successfully"
                    );
                    setShowBanForm(false);
                  }}
                >
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Confirm Ban
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowBanForm(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}

          {/* COINS FORM */}
          {showCoinsForm && (
            <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-3 space-y-2">
              <h4 className="text-sm font-bold text-yellow-400">Set User Coins</h4>
              <Input
                type="number"
                min="0"
                value={newCoins}
                onChange={e => setNewCoins(e.target.value)}
                disabled={loading}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="flex-1 bg-yellow-600 hover:bg-yellow-700 text-black"
                  disabled={loading || newCoins.trim() === "" || !Number.isFinite(Number(newCoins)) || Number(newCoins) < 0}
                  onClick={() => {
                    doAction(
                      () => setUserCoins(user.uid, Number(newCoins)),
                      `Coins updated to ${newCoins}`
                    );
                    setShowCoinsForm(false);
                  }}
                >
                  <Check className="w-3.5 h-3.5 mr-1" />
                  Save Coins
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCoinsForm(false)}
                >
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function UsersPage() {
  const { adminUser } = useAdmin();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filter, setFilter] = useState<
    "all" | "online" | "banned" | "official"
  >("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const list = query.trim()
        ? await searchUsers(query.trim())
        : await getAllUsers();

      setUsers(list);
    } catch (err: any) {
      setError(err?.message || "Could not load users.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = users.filter(user => {
    if (filter === "online") return user.online;
    if (filter === "banned") return user.isBanned;
    if (filter === "official") return user.globalRole === "official";
    return true;
  });

  const filters = [
    { key: "all", label: "All" },
    { key: "online", label: "Online" },
    { key: "banned", label: "Banned" },
    { key: "official", label: "Official" },
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">Users</h1>
          <p className="text-xs text-muted-foreground mt-1">
            {users.length} total users · {filtered.length} shown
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

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, email, or user ID..."
          value={query}
          onChange={e => setQuery(e.target.value)}
          className="pl-9 bg-card border-border"
        />
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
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

      {loading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="h-16 bg-card border border-border rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-12 rounded-xl border border-red-500/20 bg-red-500/5">
          <p className="text-sm text-red-400">{error}</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={load}>
            Try Again
          </Button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Crown className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p>No users found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(user => (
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
