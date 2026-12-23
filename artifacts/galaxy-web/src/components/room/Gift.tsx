import React, { useRef, useState } from "react";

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

  const spawnFloatAtSeat = (emoji: string) => {
    const seatEls = document.querySelectorAll<HTMLElement>("[data-seat-uid]");
    let target: HTMLElement | null = null;
    seatEls.forEach((el) => {
      if (el.dataset.seatUid === userUid) target = el;
    });

    let left = window.innerWidth / 2;
    let top = window.innerHeight * 0.35;

    if (target) {
      const r = (target as HTMLElement).getBoundingClientRect();
      left = r.left + r.width / 2;
      top = r.top + r.height / 2;
    }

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
    spawnFloat(emoji);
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
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              overflow: "hidden",
            }}
          >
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
            zIndex: 1500,
            pointerEvents: "none",
            fontSize: 38,
            transform: "translate(-50%, -50%)",
            animation: "seatFloatRise 2.2s ease-out forwards",
          }}
        >
          {f.emoji}
        </div>
      ))}
    </>
  );
}
