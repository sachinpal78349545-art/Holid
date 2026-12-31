// src/pages/profile/BackpackPage.tsx
// Light Frosted Backpack – Strict owned filtering, Expiry Timer + Auto Remove, Clean UI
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

/* ── Safe helpers ── */
function safeStr(v: any, fallback = ""): string {
  if (typeof v === "string") return v;
  if (typeof v === "number" && !Number.isNaN(v)) return String(v);
  return fallback;
}
function isImageUrl(s: string): boolean {
  return (
    typeof s === "string" &&
    (s.startsWith("http") || s.startsWith("/") || s.startsWith("data:"))
  );
}

/* ── Timestamp helpers ── */
function toMs(val: any): number | null {
  if (val == null) return null;
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n < 1e12 ? n * 1000 : n; // seconds -> ms
}

function getExpiryTimestamp(owned: any, item: any): number | null {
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
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  if (mins > 0) return `${mins}m ${secs}s left`;
  return `${secs}s left`;
}

/* ── Normalize dynamic DB item ── */
function normalizeDynamicItem(
  id: string,
  raw: any,
  fallbackCategory?: Category
) {
  if (!raw || typeof raw !== "object") return null;

  const rawCat =
    raw.category === "frame" ||
    raw.category === "entry" ||
    raw.category === "theme"
      ? raw.category
      : raw.type === "frame" || raw.type === "entry" || raw.type === "theme"
      ? raw.type
      : null;

  const cat: Category =
    rawCat ||
    fallbackCategory ||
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
  const expiredHandledRef = useRef<Set<string>>(new Set());

  /* ── Live clock for countdown ── */
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  /* ── Listen to admin store items ── */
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
                buffers[id] = { ...it, id };
              }
            });
          } else if (val && typeof val === "object") {
            Object.entries(val).forEach(([key, it]: any) => {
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

  /* ── Resolve item from static / dynamic / owned ── */
  const resolveItem = (owned: any, fallbackCategory?: Category) => {
    const id = owned.itemId;
    const staticItem = getStoreItem(id);
    if (staticItem) {
      const anyStatic = staticItem as any;
      const staticImg =
        anyStatic.imageUrl || anyStatic.frameUrl || anyStatic.url || "";
      return {
        ...staticItem,
        imageUrl: staticImg,
        frameUrl: anyStatic.frameUrl || staticImg,
        durationHours:
          anyStatic.durationHours ??
          anyStatic.rentalHours ??
          anyStatic.duration,
        expiresAt: anyStatic.expiresAt ?? anyStatic.expiry,
        isCustom: false,
      };
    }
    const dyn = dynamicItems[id];
    if (dyn) {
      const norm = normalizeDynamicItem(id, dyn, fallbackCategory);
      if (norm) return norm;
    }
    if (owned.itemData) {
      const norm = normalizeDynamicItem(id, owned.itemData, fallbackCategory);
      if (norm) return norm;
    }
    return {
      id,
      name: owned.name || "Custom Item",
      category:
        owned.category === "frame" ||
        owned.category === "entry" ||
        owned.category === "theme"
          ? owned.category
          : fallbackCategory || "frame",
      rarity: owned.rarity || "epic",
      icon: owned.icon || "",
      preview: owned.preview || "linear-gradient(135deg,#6C5CE7,#8B7CF6)",
      imageUrl: owned.imageUrl || owned.frameUrl || "",
      frameUrl: owned.frameUrl || owned.imageUrl || "",
      durationHours:
        owned.durationHours ?? owned.rentalHours ?? owned.duration ?? owned.hours,
      expiresAt: owned.expiresAt ?? owned.expiry ?? owned.expireAt,
      isCustom: true,
    };
  };

  /* ── AUTO-EXPIRE: remove expired items from inventory + equipped fields ── */
  useEffect(() => {
    const inventory = { ...(user.inventory || {}) };
    const expiredIds: string[] = [];

    for (const [key, owned] of Object.entries(inventory) as any) {
      const item = resolveItem(owned);
      if (!item) continue;
      const exp = getExpiryTimestamp(owned, item);
      if (!exp) continue;
      if (exp <= now && !expiredHandledRef.current.has(key)) {
        expiredHandledRef.current.add(key);
        expiredIds.push(key);
      }
    }

    if (expiredIds.length === 0) return;

    const nextInventory = { ...inventory };
    const dbPatch: Record<string, any> = {};
    const updates: any = { inventory: nextInventory };

    for (const id of expiredIds) {
      const owned = inventory[id];
      const item = resolveItem(owned);
      delete nextInventory[id];
      dbPatch[`inventory/${id}`] = null;

      if (item?.category === "frame" && (user as any).equippedFrame === id) {
        (updates as any).equippedFrame = undefined;
        dbPatch.equippedFrame = null;
      }
      if (item?.category === "entry" && (user as any).equippedEntry === id) {
        (updates as any).equippedEntry = undefined;
        dbPatch.equippedEntry = null;
      }
      if (item?.category === "theme" && (user as any).equippedTheme === id) {
        (updates as any).equippedTheme = undefined;
        dbPatch.equippedTheme = null;
      }
      if (item?.name) {
        showToast(`${item.name} expired and removed`, "info");
      }
    }

    try {
      dbUpdate(dbRef(db, `users/${user.uid}`), dbPatch).catch(() => {});
    } catch {}

    onUpdate({ ...user, ...updates });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now]);

  /* ── Equip ── */
  const handleEquip = async (owned: any, item: any) => {
    const itemId = owned.itemId;
    setLoadingItem(itemId);
    try {
      try {
        await equipItem(user.uid, itemId);
      } catch {}

      const inventory = { ...(user.inventory || {}) };
      for (const [id, inv] of Object.entries(inventory) as any) {
        const existingItem = resolveItem(inv);
        if (existingItem && existingItem.category === item.category) {
          inventory[id] = { ...inv, equipped: false };
        }
      }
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
        for (const [id, inv] of Object.entries(inventory) as any) {
          dbPatch[`inventory/${id}/equipped`] = !!inv.equipped;
        }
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

  /* ── Unequip ── */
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
      showToast("Item unequipped", "info");
    } catch {
      showToast("Unequip failed", "error");
    } finally {
      setLoadingItem(null);
    }
  };

  /* ── Strictly filter owned items by category ── */
  const categoryItems = useMemo(() => {
    const inv = Object.entries(user.inventory || {});
    return inv
      .map(([key, owned]: any) => ({
        key,
        owned: { ...owned, itemId: owned.itemId || key },
        item: resolveItem({ ...owned, itemId: owned.itemId || key }),
      }))
      .filter(({ owned, item }) => {
        if (!owned || !item) return false;
        // Strict category match (only frame in frame tab, etc.)
        if (item.category !== category) return false;
        // Hide items whose expiry already passed (even before DB removal completes)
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
      {/* HEADER (no emoji icons) */}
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

      {/* TABS (text only, no keyboard/emoji icons) */}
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
              background:
                category === value ? "rgba(108,92,231,0.14)" : "transparent",
              borderBottom:
                category === value
                  ? "2.5px solid #6C5CE7"
                  : "2.5px solid transparent",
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
          padding: "12px 14px calc(40px + env(safe-area-inset-bottom, 16px))",
        }}
      >
        {categoryItems.length === 0 ? (
          <div style={{ textAlign: "center", padding: "60px 20px" }}>
            <p
              style={{
                fontSize: 14,
                color: "rgba(27,22,56,0.6)",
                marginTop: 12,
                fontWeight: 600,
              }}
            >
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
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {categoryItems.map(({ key, owned, item }) => {
              if (!item) return null;

              const rarityColor = getRarityColor(item.rarity || "epic");
              const animated = !item.isCustom && isAnimatedFrame(item.id);
              const pngPath =
                !item.isCustom && isPngFrame(item.id)
                  ? getPngFramePath(item.id)
                  : null;
              const customImg =
                item.frameUrl ||
                item.imageUrl ||
                (isImageUrl(item.icon) ? item.icon : "");

              const expiresAt = getExpiryTimestamp(owned, item);
              const remaining = expiresAt ? formatRemaining(expiresAt, now) : "";

              return (
                <div
                  key={key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "14px 16px",
                    borderRadius: 18,
                    background: owned.equipped
                      ? "rgba(108,92,231,0.16)"
                      : "rgba(255,255,255,0.78)",
                    backdropFilter: "blur(10px)",
                    border: owned.equipped
                      ? `1.5px solid ${rarityColor}80`
                      : "1px solid rgba(255,255,255,0.95)",
                    boxShadow: owned.equipped
                      ? `0 6px 20px ${rarityColor}30`
                      : "0 4px 14px rgba(108,92,231,0.08)",
                  }}
                >
                  {/* PREVIEW */}
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: animated ? "50%" : 16,
                      background: animated
                        ? "transparent"
                        : customImg
                        ? `url("${customImg}") center/contain no-repeat, rgba(108,92,231,0.1)`
                        : item.preview,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 26,
                      border: animated ? "none" : `2px solid ${rarityColor}50`,
                      boxShadow:
                        owned.equipped && !animated
                          ? `0 0 16px ${rarityColor}40`
                          : "none",
                      position: "relative",
                      overflow: "hidden",
                      flexShrink: 0,
                    }}
                  >
                    {animated ? (
                      <FramePreview frameId={item.id} size={40} />
                    ) : customImg || pngPath ? (
                      <img
                        src={customImg || (pngPath as string)}
                        alt={item.name}
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).style.display =
                            "none";
                        }}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "contain",
                        }}
                      />
                    ) : (
                      <span>{item.name?.charAt(0) || "✦"}</span>
                    )}
                  </div>

                  {/* INFO */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p
                      style={{
                        fontSize: 14,
                        fontWeight: 800,
                        color: "#1B1638",
                        margin: 0,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {item.name}
                    </p>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        marginTop: 3,
                        flexWrap: "wrap",
                      }}
                    >
                      <span
                        style={{
                          fontSize: 10,
                          color: rarityColor,
                          fontWeight: 800,
                          textTransform: "uppercase",
                        }}
                      >
                        {item.rarity || "epic"}
                      </span>
                      {owned.equipped && (
                        <span
                          style={{
                            fontSize: 10,
                            color: "#059669",
                            fontWeight: 800,
                          }}
                        >
                          • Active
                        </span>
                      )}
                    </div>

                    {/* EXPIRY TIMER */}
                    {expiresAt && (
                      <div
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          marginTop: 5,
                          padding: "2px 8px",
                          borderRadius: 999,
                          background:
                            expiresAt - now <= 10 * 60 * 1000
                              ? "rgba(220,38,38,0.12)"
                              : "rgba(217,119,6,0.12)",
                          color:
                            expiresAt - now <= 10 * 60 * 1000
                              ? "#dc2626"
                              : "#d97706",
                          fontSize: 10,
                          fontWeight: 800,
                        }}
                      >
                        {remaining}
                      </div>
                    )}
                  </div>

                  {/* ACTION: Equip / Unequip */}
                  {owned.equipped ? (
                    <button
                      onClick={() => handleUnequip(owned, item)}
                      disabled={loadingItem === owned.itemId}
                      style={{
                        padding: "9px 14px",
                        borderRadius: 12,
                        border: "1px solid rgba(220,38,38,0.3)",
                        cursor: "pointer",
                        background: "rgba(220,38,38,0.1)",
                        color: "#dc2626",
                        fontSize: 12,
                        fontWeight: 800,
                        fontFamily: "inherit",
                        flexShrink: 0,
                      }}
                    >
                      {loadingItem === owned.itemId ? "..." : "Unequip"}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleEquip(owned, item)}
                      disabled={loadingItem === owned.itemId}
                      style={{
                        padding: "9px 18px",
                        borderRadius: 12,
                        border: "none",
                        cursor: "pointer",
                        background:
                          "linear-gradient(135deg, #6C5CE7, #8B7CF6)",
                        color: "#fff",
                        fontSize: 12,
                        fontWeight: 800,
                        fontFamily: "inherit",
                        boxShadow: "0 4px 14px rgba(108,92,231,0.35)",
                        flexShrink: 0,
                      }}
                    >
                      {loadingItem === owned.itemId ? "..." : "Equip"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}l
