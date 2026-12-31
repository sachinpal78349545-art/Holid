// src/pages/profile/BackpackPage.tsx
// 2-Column Grid Backpack – Apply/Remove below frame + Expiry Timer
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ref as dbRef, onValue, update as dbUpdate } from "firebase/database";
import { db } from "../../lib/firebase";
import { UserProfile } from "../../lib/userService";
import {
  equipItem,
  getRarityColor,
  getStoreItem,
  getPngFramePath,
  isAnimatedFrame,
  isPngFrame,
  unequipItem,
} from "../../lib/storeService";
import { FramePreview } from "../../components/frames/FrameAvatar";

type Category = "frame" | "entry" | "theme";

interface Props {
  user: UserProfile;
  onUpdate: (user: UserProfile) => void;
  onClose: () => void;
  onVisitStore: (category: Category) => void;
  showToast: (message: string, type?: "success" | "error" | "info" | "warning") => void;
}

/* ── Normalize dynamic item ── */
function normalizeDynamicItem(id: string, raw: any, fallbackCategory?: Category) {
  if (!raw || typeof raw !== "object") return null;
  const cat: Category =
    raw.category === "frame" || raw.category === "entry" || raw.category === "theme"
      ? raw.category
      : raw.type === "frame" || raw.type === "entry" || raw.type === "theme"
      ? raw.type
      : fallbackCategory ||
        (raw.frameUrl || raw.imageUrl ? "frame" : raw.entryIcon ? "entry" : "theme");

  const imageUrl =
    raw.frameUrl || raw.imageUrl || raw.url || raw.downloadURL || raw.secure_url || "";

  return {
    id: raw.id || id,
    name: raw.name || raw.title || "Custom Item",
    category: cat,
    rarity: raw.rarity || "epic",
    icon: raw.icon || "",
    preview:
      raw.preview ||
      (imageUrl
        ? `url("${imageUrl}") center/cover no-repeat`
        : raw.previewColor || "linear-gradient(135deg,#6C5CE7,#8B7CF6)"),
    imageUrl,
    frameUrl: raw.frameUrl || (cat === "frame" ? imageUrl : ""),
    cost: Number(raw.cost || 0),
    durationHours: raw.durationHours ?? raw.rentalHours ?? raw.duration ?? raw.hours,
    expiresAt: raw.expiresAt ?? raw.expiry ?? raw.expireAt,
    isCustom: true,
    raw,
  };
}

function isImageUrl(s: string): boolean {
  return (
    typeof s === "string" &&
    (s.startsWith("http") || s.startsWith("/") || s.startsWith("data:"))
  );
}

/* ── Expiry helpers ── */
function toMs(val: any): number | null {
  if (val == null) return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n < 1e12 ? n * 1000 : n;
}

function getExpiryTimestamp(owned: any, item: any): number | null {
  try {
    const candidates = [
      owned?.expiresAt,
      owned?.expiry,
      owned?.expireAt,
      owned?.expires,
      owned?.validUntil,
      item?.expiresAt,
      item?.expiry,
      item?.expireAt,
      item?.expires,
      owned?.raw?.expiresAt,
      item?.raw?.expiresAt,
    ];
    for (const c of candidates) {
      const ms = toMs(c);
      if (ms) return ms;
    }
    const base = toMs(
      owned?.purchasedAt ||
        owned?.equippedAt ||
        owned?.timestamp ||
        owned?.acquiredAt ||
        item?.purchasedAt
    );
    const hours = Number(
      owned?.durationHours ??
        owned?.rentalHours ??
        owned?.duration ??
        owned?.hours ??
        item?.durationHours ??
        item?.rentalHours ??
        item?.duration ??
        item?.hours ??
        item?.raw?.durationHours ??
        item?.raw?.duration
    );
    if (base && Number.isFinite(hours) && hours > 0) {
      return base + hours * 3600 * 1000;
    }
  } catch {}
  return null;
}

function formatRemaining(expiresAt: number, now: number): string {
  const diff = expiresAt - now;
  if (diff <= 0) return "Expired";
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export default function BackpackPage({
  user,
  onUpdate,
  onClose,
  onVisitStore,
  showToast,
}: Props) {
  const [category, setCategory] = useState<Category>("frame");
  const [loadingItem, setLoadingItem] = useState<string | null>(null);
  const [dynamicItems, setDynamicItems] = useState<Record<string, any>>({});
  const [now, setNow] = useState<number>(Date.now());
  const cleanupRanRef = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  /* ── Store listeners ── */
  useEffect(() => {
    const paths = [
      "appConfig/store",
      "storeItems",
      "store",
      "appConfig/items",
      "appConfig/themes",
    ];
    const unsubs: (() => void)[] = [];
    const buffers: Record<string, any> = {};

    paths.forEach((path) => {
      try {
        const r = dbRef(db, path);
        const unsub = onValue(r, (snap) => {
          if (!snap.exists()) return;
          const val = snap.val();
          if (Array.isArray(val)) {
            val.forEach((it: any) => {
              if (it && (it.id || it.itemId)) {
                const id = String(it.id || it.itemId);
                buffers[id] = it;
              }
            });
          } else if (val && typeof val === "object") {
            Object.keys(val).forEach((key) => {
              const it = (val as any)[key];
              if (it && typeof it === "object") {
                const id = String(it.id || it.itemId || key);
                buffers[id] = { ...it, id };
              }
            });
          }
          setDynamicItems({ ...buffers });
        });
        unsubs.push(unsub);
      } catch (e) {
        console.warn("Backpack store listener error:", path, e);
      }
    });

    return () => unsubs.forEach((u) => u());
  }, []);

  const resolveItem = (owned: any, fallbackCategory?: Category) => {
    const id = owned?.itemId;
    if (!id) return null;

    const staticItem = getStoreItem(id);
    if (staticItem) {
      const anyStatic = staticItem as any;
      const staticImg = anyStatic.imageUrl || anyStatic.frameUrl || anyStatic.url || "";
      return {
        ...staticItem,
        imageUrl: staticImg,
        frameUrl: anyStatic.frameUrl || staticImg,
        isCustom: false,
      };
    }
    const dyn = dynamicItems[id];
    if (dyn) {
      const norm = normalizeDynamicItem(id, dyn, fallbackCategory);
      if (norm) return norm;
    }
    if (owned?.itemData) {
      const norm = normalizeDynamicItem(id, owned.itemData, fallbackCategory);
      if (norm) return norm;
    }
    return {
      id,
      name: owned?.name || "Custom Item",
      category:
        owned?.category === "frame" ||
        owned?.category === "entry" ||
        owned?.category === "theme"
          ? owned.category
          : fallbackCategory || "frame",
      rarity: owned?.rarity || "epic",
      icon: owned?.icon || "",
      preview: owned?.preview || "linear-gradient(135deg,#6C5CE7,#8B7CF6)",
      imageUrl: owned?.imageUrl || owned?.frameUrl || "",
      frameUrl: owned?.frameUrl || owned?.imageUrl || "",
      durationHours:
        owned?.durationHours ?? owned?.rentalHours ?? owned?.duration ?? owned?.hours,
      expiresAt: owned?.expiresAt ?? owned?.expiry ?? owned?.expireAt,
      isCustom: true,
    };
  };

  /* ── One-time expired cleanup ── */
  useEffect(() => {
    if (cleanupRanRef.current) return;
    cleanupRanRef.current = true;

    try {
      const inv: any = user.inventory || {};
      const expiredIds: string[] = [];

      Object.keys(inv).forEach((key) => {
        const rawOwned = inv[key] || {};
        const owned = { ...rawOwned, itemId: rawOwned.itemId || key };
        const item = resolveItem(owned);
        const exp = getExpiryTimestamp(owned, item);
        if (exp && exp <= Date.now()) expiredIds.push(key);
      });

      if (expiredIds.length === 0) return;

      const patch: Record<string, any> = {};
      expiredIds.forEach((id) => {
        patch[`inventory/${id}`] = null;
      });
      if ((user as any).equippedFrame && expiredIds.includes((user as any).equippedFrame)) {
        patch.equippedFrame = null;
      }
      if ((user as any).equippedEntry && expiredIds.includes((user as any).equippedEntry)) {
        patch.equippedEntry = null;
      }
      if ((user as any).equippedTheme && expiredIds.includes((user as any).equippedTheme)) {
        patch.equippedTheme = null;
      }

      dbUpdate(dbRef(db, `users/${user.uid}`), patch).catch(() => {});

      const nextInv = { ...inv };
      expiredIds.forEach((id) => delete nextInv[id]);
      const updates: any = { inventory: nextInv };
      if ((user as any).equippedFrame && expiredIds.includes((user as any).equippedFrame)) {
        updates.equippedFrame = undefined;
      }
      if ((user as any).equippedEntry && expiredIds.includes((user as any).equippedEntry)) {
        updates.equippedEntry = undefined;
      }
      if ((user as any).equippedTheme && expiredIds.includes((user as any).equippedTheme)) {
        updates.equippedTheme = undefined;
      }
      onUpdate({ ...user, ...updates });
      showToast("Expired items removed", "info");
    } catch (e) {
      console.warn("Backpack expiry cleanup error:", e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleEquip = async (owned: any, item: any) => {
    const itemId = owned.itemId;
    setLoadingItem(itemId);
    try {
      try {
        await equipItem(user.uid, itemId);
      } catch {}

      const inventory = { ...(user.inventory || {}) };
      Object.keys(inventory).forEach((id) => {
        const existingItem = resolveItem({
          ...inventory[id],
          itemId: inventory[id]?.itemId || id,
        });
        if (existingItem && existingItem.category === item.category) {
          inventory[id] = { ...inventory[id], equipped: false };
        }
      });
      if (inventory[itemId]) {
        inventory[itemId] = { ...inventory[itemId], equipped: true };
      }

      const updates: Partial<UserProfile> = { inventory };
      if (item.category === "frame") (updates as any).equippedFrame = itemId;
      if (item.category === "entry") (updates as any).equippedEntry = itemId;
      if (item.category === "theme") (updates as any).equippedTheme = itemId;

      try {
        const dbPatch: Record<string, any> = {
          [`inventory/${itemId}/equipped`]: true,
        };
        Object.keys(inventory).forEach((id) => {
          dbPatch[`inventory/${id}/equipped`] = !!inventory[id].equipped;
        });
        if (item.category === "frame") dbPatch.equippedFrame = itemId;
        if (item.category === "entry") dbPatch.equippedEntry = itemId;
        if (item.category === "theme") dbPatch.equippedTheme = itemId;
        await dbUpdate(dbRef(db, `users/${user.uid}`), dbPatch);
      } catch (e) {
        console.warn("DB sync failed for equip:", e);
      }

      onUpdate({ ...user, ...updates });
      showToast(`${item.name || "Item"} equipped!`, "success");
    } catch {
      showToast("Equip failed", "error");
    } finally {
      setLoadingItem(null);
    }
  };

  const handleUnequip = async (owned: any, item: any) => {
    const itemId = owned.itemId;
    setLoadingItem(itemId);
    try {
      try {
        await unequipItem(user.uid, itemId);
      } catch {}

      const inventory = { ...(user.inventory || {}) };
      if (inventory[itemId]) {
        inventory[itemId] = { ...inventory[itemId], equipped: false };
      }

      const updates: Partial<UserProfile> = { inventory };
      if (item.category === "frame") (updates as any).equippedFrame = undefined;
      if (item.category === "entry") (updates as any).equippedEntry = undefined;
      if (item.category === "theme") (updates as any).equippedTheme = undefined;

      try {
        await dbUpdate(dbRef(db, `users/${user.uid}`), {
          [`inventory/${itemId}/equipped`]: false,
          ...(item.category === "frame" ? { equippedFrame: null } : {}),
          ...(item.category === "entry" ? { equippedEntry: null } : {}),
          ...(item.category === "theme" ? { equippedTheme: null } : {}),
        });
      } catch {}

      onUpdate({ ...user, ...updates });
      showToast("Item removed", "info");
    } catch {
      showToast("Unequip failed", "error");
    } finally {
      setLoadingItem(null);
    }
  };

  const categoryItems = useMemo(() => {
    const values = Object.values(user.inventory || {});
    return values.filter((owned: any) => {
      const item = resolveItem(owned, category);
      if (!item || item.category !== category) return false;
      const exp = getExpiryTimestamp(owned, item);
      if (exp && exp <= now) return false;
      return true;
    });
  }, [user.inventory, category, dynamicItems, now]);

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
      {/* HEADER */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "14px 16px 12px",
          borderBottom: "1px solid rgba(255,255,255,0.85)",
          background: "rgba(255,255,255,0.72)",
          backdropFilter: "blur(12px)",
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close backpack"
          style={{
            width: 38,
            height: 38,
            borderRadius: 12,
            background: "rgba(255,255,255,0.9)",
            border: "1px solid rgba(108,92,231,0.22)",
            cursor: "pointer",
            fontSize: 18,
            color: "#1B1638",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          ‹
        </button>
        <h2 style={{ fontSize: 18, fontWeight: 900, margin: 0, color: "#1B1638" }}>
          Backpack
        </h2>
        <div style={{ width: 38 }} />
      </div>

      {/* TABS */}
      <div
        style={{
          display: "flex",
          borderBottom: "1px solid rgba(255,255,255,0.85)",
          background: "rgba(255,255,255,0.55)",
          backdropFilter: "blur(8px)",
        }}
      >
        {(
          [
            ["frame", "Frames"],
            ["entry", "Entry FX"],
            ["theme", "Themes"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setCategory(value as Category)}
            style={{
              flex: 1,
              padding: "14px 0",
              border: "none",
              cursor: "pointer",
              fontFamily: "inherit",
              background: category === value ? "rgba(108,92,231,0.14)" : "transparent",
              borderBottom:
                category === value ? "2.5px solid #6C5CE7" : "2.5px solid transparent",
              color: category === value ? "#6C5CE7" : "rgba(27,22,56,0.55)",
              fontSize: 13,
              fontWeight: 800,
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* CONTENT */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "12px 12px calc(40px + env(safe-area-inset-bottom, 16px))",
        }}
      >
        {categoryItems.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px" }}>
            <p style={{ fontSize: 14, color: "rgba(27,22,56,0.6)", fontWeight: 600 }}>
              No items yet
            </p>
            <button
              className="btn btn-primary btn-sm"
              style={{ marginTop: 14, borderRadius: 14, padding: "10px 18px" }}
              onClick={() => onVisitStore(category)}
            >
              Visit Store
            </button>
          </div>
        ) : (
          /* ✅ 2-COLUMN GRID */
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              gap: 12,
            }}
          >
            {categoryItems.map((owned: any) => {
              const item = resolveItem(owned, category);
              if (!item) return null;

              const rarityColor = getRarityColor(item.rarity || "epic");
              const animated = !item.isCustom && isAnimatedFrame(item.id);
              const pngPath =
                !item.isCustom && isPngFrame(item.id) ? getPngFramePath(item.id) : null;
              const customImg =
                item.frameUrl || item.imageUrl || (isImageUrl(item.icon) ? item.icon : "");

              const expiresAt = getExpiryTimestamp(owned, item);
              const remaining = expiresAt ? formatRemaining(expiresAt, now) : "";
              const isExpiringSoon =
                !!expiresAt && expiresAt - now <= 10 * 60 * 1000;

              return (
                <div
                  key={owned.itemId || item.id}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    padding: 12,
                    borderRadius: 18,
                    background: owned.equipped
                      ? "rgba(108,92,231,0.16)"
                      : "rgba(255,255,255,0.82)",
                    backdropFilter: "blur(10px)",
                    border: owned.equipped
                      ? `1.5px solid ${rarityColor}90`
                      : "1px solid rgba(255,255,255,0.95)",
                    boxShadow: owned.equipped
                      ? `0 6px 20px ${rarityColor}30`
                      : "0 4px 14px rgba(108,92,231,0.08)",
                    position: "relative",
                  }}
                >
                  {/* ACTIVE DOT */}
                  {owned.equipped && (
                    <span
                      style={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        fontSize: 9,
                        fontWeight: 800,
                        color: "#059669",
                        background: "rgba(5,150,105,0.12)",
                        border: "1px solid rgba(5,150,105,0.25)",
                        padding: "2px 6px",
                        borderRadius: 999,
                      }}
                    >
                      Active
                    </span>
                  )}

                  {/* PREVIEW BOX */}
                  <div
                    style={{
                      width: "100%",
                      height: 96,
                      borderRadius: 14,
                      background: animated
                        ? "rgba(108,92,231,0.06)"
                        : customImg
                        ? `url("${customImg}") center/contain no-repeat, rgba(108,92,231,0.06)`
                        : "rgba(108,92,231,0.06)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      position: "relative",
                      overflow: "hidden",
                      marginBottom: 8,
                    }}
                  >
                    {animated ? (
                      <FramePreview frameId={item.id} size={78} />
                    ) : customImg || pngPath ? (
                      <img
                        src={customImg || (pngPath as string)}
                        alt={item.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display = "none";
                        }}
                        style={{
                          width: "88%",
                          height: "88%",
                          objectFit: "contain",
                        }}
                      />
                    ) : (
                      <span style={{ fontSize: 34, color: rarityColor }}>
                        {item.icon || "✦"}
                      </span>
                    )}
                  </div>

                  {/* NAME */}
                  <p
                    style={{
                      fontSize: 12.5,
                      fontWeight: 800,
                      color: "#1B1638",
                      margin: 0,
                      textAlign: "center",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={item.name}
                  >
                    {item.name}
                  </p>

                  {/* RARITY */}
                  <p
                    style={{
                      fontSize: 9.5,
                      color: rarityColor,
                      fontWeight: 800,
                      textTransform: "uppercase",
                      textAlign: "center",
                      margin: "3px 0 0",
                      letterSpacing: 0.3,
                    }}
                  >
                    {item.rarity || "epic"}
                  </p>

                  {/* TIMER */}
                  {expiresAt && (
                    <div
                      style={{
                        alignSelf: "center",
                        marginTop: 5,
                        padding: "2px 8px",
                        borderRadius: 999,
                        background: isExpiringSoon
                          ? "rgba(220,38,38,0.12)"
                          : "rgba(217,119,6,0.12)",
                        color: isExpiringSoon ? "#dc2626" : "#d97706",
                        fontSize: 9.5,
                        fontWeight: 800,
                      }}
                    >
                      {remaining}
                    </div>
                  )}

                  {/* BUTTON BELOW FRAME */}
                  <button
                    onClick={() =>
                      owned.equipped
                        ? handleUnequip(owned, item)
                        : handleEquip(owned, item)
                    }
                    disabled={loadingItem === owned.itemId}
                    style={{
                      marginTop: 10,
                      width: "100%",
                      padding: "8px 0",
                      borderRadius: 12,
                      border: owned.equipped
                        ? "1px solid rgba(220,38,38,0.3)"
                        : "none",
                      cursor: "pointer",
                      background: owned.equipped
                        ? "rgba(220,38,38,0.1)"
                        : "linear-gradient(135deg, #6C5CE7, #8B7CF6)",
                      color: owned.equipped ? "#dc2626" : "#fff",
                      fontSize: 12,
                      fontWeight: 800,
                      fontFamily: "inherit",
                      boxShadow: owned.equipped
                        ? "none"
                        : "0 4px 12px rgba(108,92,231,0.3)",
                    }}
                  >
                    {loadingItem === owned.itemId
                      ? "..."
                      : owned.equipped
                      ? "Remove"
                      : "Apply"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
