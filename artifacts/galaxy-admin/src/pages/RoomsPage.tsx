import { useState, useEffect } from "react";
import {
  Trash2,
  Radio,
  Users,
  Lock,
  Star,
  RefreshCw,
  AlertTriangle,
  Plus,
  X,
  Crown,
  Hash,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  subscribeRooms,
  deleteRoom,
  wipeDummyRooms,
  setOfficialRoom,
  createOfficialRoom,
  Room,
} from "@/lib/adminService";
import { useAdmin } from "@/App";
import { cn } from "@/lib/utils";

type AdminRoom = Room & { isOfficial?: boolean };

function timeAgo(ts: number) {
  const diff = Date.now() - (ts || Date.now());
  const min = Math.floor(diff / 60000);

  if (min < 1) return "Just now";
  if (min < 60) return `${min}m ago`;

  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;

  return `${Math.floor(hr / 24)}d ago`;
}

function RoomCard({
  room,
  onRefresh,
}: {
  room: AdminRoom;
  onRefresh: () => void;
}) {
  const { toast } = useToast();
  const { isDemo, showDemoBlock } = useAdmin();
  const [loading, setLoading] = useState(false);

  async function doAction(
    fn: () => Promise<void>,
    msg: string
  ) {
    if (isDemo) {
      showDemoBlock();
      return;
    }

    setLoading(true);

    try {
      await fn();
      toast({ title: msg });
      onRefresh();
    } catch (error: any) {
      toast({
        title: error?.message || "Action failed",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-card border border-border rounded-xl p-4">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary/20 flex items-center justify-center text-xl shrink-0">
          {room.coverEmoji || "🎤"}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-sm text-white">
              {room.name}
            </span>

            {room.isOfficial && (
              <span className="text-[10px] bg-blue-500/20 text-blue-400 border border-blue-500/30 px-2 py-0.5 rounded font-semibold">
                OFFICIAL
              </span>
            )}

            {room.isPrivate && (
              <Lock className="w-3 h-3 text-muted-foreground" />
            )}
          </div>

          <div className="flex flex-wrap gap-3 mt-2 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Hash className="w-3 h-3" />
              ID: {room.id}
            </span>

            <span className="flex items-center gap-1">
              <Users className="w-3 h-3" />
              {room.listeners || 0}
            </span>

            <span>Host: {room.host || "Unknown"}</span>
            <span>{room.category || "General"}</span>
            <span>{timeAgo(room.createdAt)}</span>
          </div>

          {room.topic && (
            <p className="text-xs text-muted-foreground mt-2 break-words">
              {room.topic}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mt-4 pt-3 border-t border-border">
        {!room.isOfficial ? (
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs"
            disabled={loading}
            onClick={() =>
              doAction(
                () => setOfficialRoom(room.id, true),
                "Room marked as Official"
              )
            }
          >
            <Star className="w-3.5 h-3.5 mr-1.5" />
            Make Official
          </Button>
        ) : (
          <Button
            size="sm"
            variant="outline"
            className="h-8 text-xs text-yellow-400"
            disabled={loading}
            onClick={() => {
              if (confirm(`Remove official status from "${room.name}"?`)) {
                doAction(
                  () => setOfficialRoom(room.id, false),
                  "Official status removed"
                );
              }
            }}
          >
            <Star className="w-3.5 h-3.5 mr-1.5 fill-yellow-400" />
            Remove Official
          </Button>
        )}

        <Button
          size="sm"
          variant="outline"
          className="h-8 text-xs text-destructive hover:text-destructive"
          disabled={loading}
          onClick={() => {
            if (confirm(`Permanently delete room "${room.name}"?`)) {
              doAction(
                () => deleteRoom(room.id),
                "Room deleted"
              );
            }
          }}
        >
          <Trash2 className="w-3.5 h-3.5 mr-1.5" />
          Delete Room
        </Button>
      </div>
    </div>
  );
}

export default function RoomsPage() {
  const { toast } = useToast();
  const { isDemo, showDemoBlock } = useAdmin();

  const [rooms, setRooms] = useState<AdminRoom[]>([]);
  const [loading, setLoading] = useState(true);
  const [wipingDummy, setWipingDummy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);

  const [roomName, setRoomName] = useState("");
  const [roomTopic, setRoomTopic] = useState("");
  const [roomCategory, setRoomCategory] = useState("Official");

  const [filter, setFilter] = useState<
    "all" | "live" | "private" | "official"
  >("all");

  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);

    const unsub = subscribeRooms((list) => {
      setRooms(list as AdminRoom[]);
      setLoading(false);
    });

    return unsub;
  }, [refreshKey]);

  async function handleCreateRoom() {
    if (isDemo) {
      showDemoBlock();
      return;
    }

    if (!roomName.trim()) {
      toast({
        title: "Enter room name",
        variant: "destructive",
      });
      return;
    }

    setCreating(true);

    try {
      const roomId = await createOfficialRoom(
        roomName,
        roomTopic,
        roomCategory
      );

      toast({
        title: "Official room created successfully!",
        description: `Room ID: ${roomId}`,
      });

      setRoomName("");
      setRoomTopic("");
      setRoomCategory("Official");
      setShowCreateForm(false);
      setFilter("official");
      setRefreshKey((k) => k + 1);
    } catch (error: any) {
      toast({
        title: error?.message || "Room creation failed",
        variant: "destructive",
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleWipeDummy() {
    if (isDemo) {
      showDemoBlock();
      return;
    }

    if (
      !confirm(
        "This will permanently delete all empty rooms (0 listeners). Continue?"
      )
    ) {
      return;
    }

    setWipingDummy(true);

    try {
      const count = await wipeDummyRooms();

      toast({
        title: `Deleted ${count} empty rooms`,
      });

      setRefreshKey((k) => k + 1);
    } catch (error: any) {
      toast({
        title: error?.message || "Delete failed",
        variant: "destructive",
      });
    } finally {
      setWipingDummy(false);
    }
  }

  const filtered = rooms.filter((room) => {
    if (filter === "live") {
      return room.isLive && (room.listeners || 0) > 0;
    }

    if (filter === "private") {
      return room.isPrivate;
    }

    if (filter === "official") {
      return room.isOfficial === true;
    }

    return true;
  });

  const officialCount = rooms.filter(
    (room) => room.isOfficial
  ).length;

  const liveCount = rooms.filter(
    (room) => room.isLive
  ).length;

  const filters: {
    key: typeof filter;
    label: string;
  }[] = [
    { key: "all", label: "All" },
    { key: "live", label: "Live" },
    { key: "private", label: "Private" },
    { key: "official", label: "Official" },
  ];

  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Rooms
          </h1>
          <p className="text-muted-foreground text-sm">
            Manage all app rooms and official rooms
          </p>
        </div>

        <div className="flex gap-2 flex-wrap">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setRefreshKey((k) => k + 1)}
            disabled={loading}
          >
            <RefreshCw
              className={cn(
                "w-3.5 h-3.5 mr-1.5",
                loading && "animate-spin"
              )}
            />
            Refresh
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="text-destructive hover:text-destructive"
            onClick={handleWipeDummy}
            disabled={wipingDummy}
          >
            <AlertTriangle className="w-3.5 h-3.5 mr-1.5" />
            {wipingDummy ? "Deleting..." : "Wipe Empty Rooms"}
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-card border border-border rounded-xl p-3">
          <p className="text-xs text-muted-foreground">Total Rooms</p>
          <p className="text-xl font-bold text-white mt-1">
            {rooms.length}
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-3">
          <p className="text-xs text-muted-foreground">Official Rooms</p>
          <p className="text-xl font-bold text-blue-400 mt-1">
            {officialCount}
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-3 col-span-2 sm:col-span-1">
          <p className="text-xs text-muted-foreground">Live Rooms</p>
          <p className="text-xl font-bold text-green-400 mt-1">
            {liveCount}
          </p>
        </div>
      </div>

      {/* Create Official Room */}
      <div className="bg-card border border-primary/30 rounded-xl overflow-hidden">
        <div className="p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/20 flex items-center justify-center">
              <Crown className="w-5 h-5 text-primary" />
            </div>

            <div>
              <h2 className="text-sm font-semibold text-white">
                Official Room Management
              </h2>
              <p className="text-xs text-muted-foreground">
                Create and manage Nimo official rooms
              </p>
            </div>
          </div>

          <Button
            size="sm"
            onClick={() => setShowCreateForm((v) => !v)}
          >
            {showCreateForm ? (
              <X className="w-4 h-4 mr-1" />
            ) : (
              <Plus className="w-4 h-4 mr-1" />
            )}
            {showCreateForm ? "Close" : "Create Room"}
          </Button>
        </div>

        {showCreateForm && (
          <div className="border-t border-border p-4 space-y-4">
            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">
                Room Name *
              </label>
              <Input
                placeholder="Enter official room name"
                value={roomName}
                maxLength={40}
                onChange={(e) => setRoomName(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">
                Announcement / Topic
              </label>
              <Input
                placeholder="Enter room announcement"
                value={roomTopic}
                maxLength={150}
                onChange={(e) => setRoomTopic(e.target.value)}
              />
            </div>

            <div>
              <label className="text-xs text-muted-foreground block mb-1.5">
                Category
              </label>
              <Input
                placeholder="Official"
                value={roomCategory}
                maxLength={30}
                onChange={(e) => setRoomCategory(e.target.value)}
              />
            </div>

            <div className="bg-background border border-border rounded-lg p-3">
              <p className="text-xs text-muted-foreground">
                Room ID
              </p>
              <p className="text-sm font-semibold text-primary mt-1">
                Automatically generated 5-digit unique ID
              </p>
            </div>

            <Button
              className="w-full"
              onClick={handleCreateRoom}
              disabled={creating || !roomName.trim()}
            >
              {creating ? (
                "Creating Room..."
              ) : (
                <>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Official Room
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-1.5 flex-wrap">
        {filters.map(({ key, label }) => (
          <Button
            key={key}
            size="sm"
            variant={filter === key ? "default" : "outline"}
            onClick={() => setFilter(key)}
            className="text-xs"
          >
            {label}
          </Button>
        ))}
      </div>

      {/* Room List */}
      {loading ? (
        <div className="space-y-2">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="h-20 bg-card border border-border rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <Radio className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="font-medium">No rooms found</p>
          <p className="text-xs mt-1">
            Create an official room or change the filter.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              onRefresh={() => setRefreshKey((k) => k + 1)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
