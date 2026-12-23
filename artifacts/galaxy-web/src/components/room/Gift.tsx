import React, { useEffect, useRef, useState } from "react";
import { get, ref as dbRef } from "firebase/database";
import { db } from "../../lib/firebase";
import { STORE_ITEMS } from "../../lib/storeService";
import { X } from "lucide-react";

export interface GiftItem {
  id?: string;
  emoji: string;
  name: string;
  cost: number;
}

const DEFAULT_GIFTS: GiftItem[] = [
  { id: "rose", emoji: "🌹", name: "Rose", cost: 100 },
  { id: "heart", emoji: "💖", name: "Love", cost: 150 },
  { id: "teddy", emoji: "🧸", name: "Teddy", cost: 300 },
  { id: "cake", emoji: "🎂", name: "Cake", cost: 500 },
  { id: "diamond", emoji: "💎", name: "Diamond", cost: 1000 },
  { id: "crown", emoji: "👑", name: "Crown", cost: 1500 },
  { id: "rocket", emoji: "🚀", name: "Rocket", cost: 2000 },
  { id: "sportscar", emoji: "🏎️", name: "Super Car", cost: 5000 },
];

function normalizeGiftList(raw: any): GiftItem[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : Object.values(raw);
  const out: GiftItem[] = [];
  arr.forEach((g: any) => {
    if (!g || g.enabled === false || g.disabled === true) return;
    const emoji = g.emoji || g.icon || g.symbol || "";
    const name = g.name || g.title || "Gift";
    const cost = Number(g.cost ?? g.price ?? g.coins ?? 100);
    if (emoji) {
      out.push({
        id: g.id || String(g.name || emoji),
        emoji,
        name,
        cost: isNaN(cost) ? 100 : cost,
      });
    }
  });
  return out;
}

export function useGiftsCatalog() {
  const [gifts, setGifts] = useState<GiftItem[]>(DEFAULT_GIFTS);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const paths = ["appConfig/gifts", "appConfig/store/gifts", "gifts"];
        for (const p of paths) {
          const snap = await get(dbRef(db, p));
          if (snap.exists()) {
            const list = normalizeGiftList(snap.val());
            if (list.length > 0) {
              if (active) setGifts(list);
              return;
            }
          }
        }
        const storeGifts = STORE_ITEMS.filter(
          (i: any) => i.category === "gift" || i.category === "gifts"
        );
        const list = normalizeGiftList(storeGifts);
        if (active && list.length > 0) setGifts(list);
      } catch {
        // fallback defaults
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return gifts;
}

/* ───────── Gift Animations Hook ───────── */

export interface GiftFlyState {
  emoji: string;
  label: string;
}
export interface FloatItem {
  id: number;
  item: string;
  x: number;
  big?: boolean;
}
export interface SeatFloatItem {
  id: number;
  emoji: string;
  left: number;
  top: number;
}
export interface GiftAnimationState {
  giftFly: GiftFlyState | null;
  giftMarquee: string | null;
  floats: FloatItem[];
  seatFloats: SeatFloatItem[];
}

export function useGiftAnimations(userUid?: string) {
  const [giftFly, setGiftFly] = useState<GiftFlyState | null>(null);
  const [giftMarquee, setGiftMarquee] = useState<string | null>(null);
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const [seatFloats, setSeatFloats] = useState<SeatFloatItem[]>([]);
  const floatId = useRef(0);

  const spawnFloat = (item: string, big = false) => {
    const id = floatId.current++;
    const x = 10 + Math.random() * 60;
    setFloats((prev) => [...prev, { id, item, x, big }]);
    setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), big ? 3200 : 2800);
  };

  // Emoji rises specifically from the user's seat
  const spawnFloatAtSeat = (emoji: string) => {
    const seatEls = document.querySelectorAll<HTMLElement>("[data-seat-uid]");
    let target: HTMLElement | null = null;

    seatEls.forEach((el) => {
      if (userUid && el.dataset.seatUid === userUid) target = el;
    });

    if (!target) {
      // User not on seat -> fallback to normal float
      spawnFloat(emoji);
      return;
    }

    const r = (target as HTMLElement).getBoundingClientRect();
    const left = r.left + r.width / 2;
    const top = r.top + r.height / 2;

    const id = floatId.current++;
    setSeatFloats((prev) => [...prev, { id, emoji, left, top }]);
    setTimeout(() => setSeatFloats((prev) => prev.filter((f) => f.id !== id)), 2200);
  };

  const triggerGift = (
    gift: { emoji: string; name: string },
    combo: number,
    recipientName: string
  ) => {
    const comboLabel = combo > 1 ? ` x${combo}` : "";
    setGiftFly({ emoji: gift.emoji, label: `${gift.name}${comboLabel}` });
    setGiftMarquee(`Hi sent ${gift.emoji} ${gift.name}${comboLabel} to ${recipientName}`);
    setTimeout(() => setGiftFly(null), 2400);
    setTimeout(() => setGiftMarquee(null), 3600);

    const floatCount = Math.min(combo * 3, 15);
    for (let i = 0; i < floatCount; i++) {
      setTimeout(() => spawnFloat(gift.emoji, true), i * 200);
    }
  };

  const triggerReaction = (emoji: string) => {
    spawnFloatAtSeat(emoji);
  };

  const state: GiftAnimationState = {
    giftFly,
    giftMarquee,
    floats,
    seatFloats,
  };

  return {
    state,
    spawnFloat,
    spawnFloatAtSeat,
    triggerGift,
    triggerReaction,
  };
}

export function GiftVisuals({
  giftFly,
  giftMarquee,
  floats,
  seatFloats,
}: GiftAnimationState) {
  return (
    <>
      {floats.map((f) => (
        <div
          key={f.id}
          style={{
            position: "fixed",
            bottom: "42%",
            right: `${f.x}%`,
            fontSize: f.big ? 52 : 38,
            zIndex: 500,
            pointerEvents: "none",
            animation: "emojiFloat 2.8s ease-out forwards",
          }}
        >
          {f.item}
        </div>
      ))}

      {giftFly && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1500,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              animation: "flyGift 2.4s forwards ease-out",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <span
              style={{
                fontSize: 78,
                filter: "drop-shadow(0 0 25px rgba(255,215,0,0.9))",
              }}
            >
              {giftFly.emoji}
            </span>
            <span
              style={{
                color: "#fcd34d",
                fontWeight: 900,
                fontSize: 14,
                marginTop: 4,
                textShadow: "0 1px 4px #000",
              }}
            >
              {giftFly.label}
            </span>
          </div>
        </div>
      )}

      {giftMarquee && (
        <div
          style={{
            position: "fixed",
            top: 90,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 1400,
            width: "calc(100% - 28px)",
            maxWidth: 440,
            background:
              "linear-gradient(90deg, rgba(107,33,168,0.95), rgba(162,28,175,0.9), rgba(67,56,202,0.95))",
            border: "1px solid rgba(252,211,77,0.7)",
            borderRadius: 999,
            padding: "6px 14px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            boxShadow: "0 6px 20px rgba(0,0,0,0.5)",
            animation: "bannerSlide 3.5s forwards ease-in-out",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, overflow: "hidden" }}>
            <span style={{ fontSize: 16 }}>🎁</span>
            <span
              style={{
                fontSize: 12,
                fontWeight: 700,
                color: "#fff",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {giftMarquee}
            </span>
          </div>
          <span
            style={{
              fontSize: 10,
              background: "#fbbf24",
              color: "#000",
              fontWeight: 900,
              padding: "2px 6px",
              borderRadius: 999,
            }}
          >
            LIVE
          </span>
        </div>
      )}

      {seatFloats.map((f) => (
        <div
          key={f.id}
          style={{
            position: "fixed",
            left: f.left,
            top: f.top,
            zIndex: 1600,
            pointerEvents: "none",
            fontSize: 30,
            transform: "translate(-50%, -50%)",
            animation: "seatFloatRise 2.2s ease-out forwards",
            filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.6))",
          }}
        >
          {f.emoji}
        </div>
      ))}
    </>
  );
}

/* ───────── Compact Gift Bottom Panel ───────── */

export function GiftPanel({
  open,
  onClose,
  onSelectGift,
}: {
  open: boolean;
  onClose: () => void;
  onSelectGift: (gift: GiftItem) => void;
}) {
  const gifts = useGiftsCatalog();
  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1600,
        background: "rgba(0,0,0,0.55)",
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "center",
        maxWidth: 480,
        margin: "0 auto",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: "100%",
          background: "#171426",
          borderTopLeftRadius: 20,
          borderTopRightRadius: 20,
          borderTop: "1px solid rgba(255,255,255,0.12)",
          padding: "12px 14px 18px",
          maxHeight: "44vh",
          display: "flex",
          flexDirection: "column",
          color: "#fff",
          animation: "slideUp 0.22s ease",
        }}
      >
        <div
          style={{
            width: 38,
            height: 4,
            borderRadius: 2,
            background: "rgba(255,255,255,0.25)",
            margin: "0 auto 10px",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 10,
          }}
        >
          <span style={{ fontSize: 14, fontWeight: 800, color: "#fcd34d" }}>
            🎁 Send Gift
          </span>
          <button
            onClick={onClose}
            style={{
              width: 28,
              height: 28,
              borderRadius: "50%",
              background: "rgba(255,255,255,0.1)",
              border: "none",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
          >
            <X size={15} />
          </button>
        </div>

        <div
          style={{
            overflowY: "auto",
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            gap: 8,
            paddingBottom: 4,
          }}
        >
          {gifts.map((g, idx) => (
            <button
              key={g.id || idx}
              onClick={() => onSelectGift(g)}
              style={{
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: 14,
                padding: "10px 4px",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 3,
                cursor: "pointer",
                color: "#fff",
              }}
            >
              <span style={{ fontSize: 28, lineHeight: 1 }}>{g.emoji}</span>
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  maxWidth: "100%",
                }}
              >
                {g.name}
              </span>
              <span style={{ fontSize: 10, color: "#fbbf24", fontWeight: 800 }}>
                🪙 {g.cost}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
