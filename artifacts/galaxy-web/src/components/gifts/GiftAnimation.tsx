// artifacts/galaxy-web/src/components/gifts/GiftAnimation.tsx
import React, { useRef, useState } from "react";

/* ───────── Types ───────── */
export interface GiftFlyState {
  emoji: string;
  url?: string;
  label: string;
  giftName?: string;
  sender?: string;
  receiver?: string;
  combo?: number;
  animationType?: string;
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

export interface FlyingGiftItem {
  id: number;
  emoji: string;
  url?: string;
  name: string;
  combo: number;
  targetX: number;
  targetY: number;
  startX: number;
  startY: number;
  animationType?: string;
}

export interface GiftAnimationState {
  giftFly: GiftFlyState | null;
  giftMarquee: string | null;
  floats: FloatItem[];
  seatFloats: SeatFloatItem[];
  flyingGifts: FlyingGiftItem[];
}

interface TriggerGiftOpts {
  senderName?: string;
  playSound?: boolean;
}

/* Durations (ms) – tune here */
const D_FLOAT_FLY = 3500;
const D_MARQUEE = 4200;
const D_FLYING_ITEM = 2200;

/* ───────── Hook ───────── */
export function useGiftAnimations(userUid?: string) {
  const [giftFly, setGiftFly] = useState<GiftFlyState | null>(null);
  const [giftMarquee, setGiftMarquee] = useState<string | null>(null);
  const [floats, setFloats] = useState<FloatItem[]>([]);
  const [seatFloats, setSeatFloats] = useState<SeatFloatItem[]>([]);
  const [flyingGifts, setFlyingGifts] = useState<FlyingGiftItem[]>([]);
  const floatId = useRef(0);

  const spawnFloat = (item: string, big = false) => {
    const id = floatId.current++;
    const x = 10 + Math.random() * 60;
    setFloats((prev) => [...prev, { id, item, x, big }]);
    setTimeout(() => setFloats((prev) => prev.filter((f) => f.id !== id)), big ? 3600 : 3000);
  };

  const spawnFloatAtSeat = (emoji: string) => {
    const seatEls = document.querySelectorAll<HTMLElement>("[data-seat-uid]");
    let target: HTMLElement | null = null;
    seatEls.forEach((el) => {
      if (userUid && el.dataset.seatUid === userUid) target = el;
    });

    if (!target) {
      spawnFloat(emoji);
      return;
    }

    const r = (target as HTMLElement).getBoundingClientRect();
    const left = r.left + r.width / 2;
    const top = r.top + r.height / 2;

    const id = floatId.current++;
    setSeatFloats((prev) => [...prev, { id, emoji, left, top }]);
    setTimeout(() => setSeatFloats((prev) => prev.filter((f) => f.id !== id)), 2400);
  };

  const triggerGift = (
    gift: { emoji: string; name: string; url?: string; soundUrl?: string; animationType?: string },
    combo: number,
    recipientName: string,
    targetUid?: string | "all",
    opts?: TriggerGiftOpts,
  ) => {
    const senderName = opts?.senderName || "You";
    const playSound = opts?.playSound !== false;
    const comboLabel = combo > 1 ? ` x${combo}` : "";
    const giftUrl = typeof gift.url === "string" && gift.url.trim() ? gift.url.trim() : undefined;

    if (playSound && gift.soundUrl) {
      try {
        const audio = new Audio(gift.soundUrl);
        audio.volume = 0.7;
        audio.play().catch(() => {});
      } catch {}
    }

    // Center / top / fullscreen animation
    setGiftFly({
      emoji: gift.emoji || "🎁",
      url: giftUrl,
      label: `${gift.name}${comboLabel}`,
      giftName: gift.name,
      sender: senderName,
      receiver: recipientName,
      combo,
      animationType: gift.animationType || "float",
    });
    setGiftMarquee(
      `${senderName} sent ${gift.emoji || "🎁"} ${gift.name}${comboLabel} to ${recipientName}`,
    );

    setTimeout(() => setGiftFly(null), D_FLOAT_FLY);
    setTimeout(() => setGiftMarquee(null), D_MARQUEE);

    // Flying gifts from bottom to target DP(s)
    const seatEls = Array.from(
      document.querySelectorAll<HTMLElement>("[data-seat-uid]"),
    ).filter((el) => !!el.dataset.seatUid);

    const startX = window.innerWidth / 2;
    const startY = window.innerHeight - 75;

    const targets: Array<{ x: number; y: number }> = [];

    if (targetUid === "all") {
      seatEls.forEach((el) => {
        const r = el.getBoundingClientRect();
        targets.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      });
    } else if (targetUid) {
      const el = seatEls.find((e) => e.dataset.seatUid === targetUid);
      if (el) {
        const r = el.getBoundingClientRect();
        targets.push({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      } else if (targetUid === userUid) {
        // Self-gift: seat element na mile (ghost / left seat) to bhi apne center par dikhao
        targets.push({ x: window.innerWidth / 2, y: window.innerHeight * 0.22 });
      }
    }

    if (targets.length === 0) {
      targets.push({ x: window.innerWidth / 2, y: window.innerHeight * 0.22 });
    }

    targets.forEach((t, idx) => {
      const id = floatId.current++;
      const item: FlyingGiftItem = {
        id,
        emoji: gift.emoji || "🎁",
        url: giftUrl,
        name: gift.name,
        combo,
        targetX: t.x,
        targetY: t.y,
        startX,
        startY,
        animationType: gift.animationType,
      };
      setTimeout(() => {
        setFlyingGifts((prev) => [...prev, item]);
        setTimeout(() => {
          setFlyingGifts((prev) => prev.filter((f) => f.id !== id));
        }, D_FLYING_ITEM);
      }, idx * 80);
    });

    // Extra small float emojis
    const floatCount = Math.min(combo * 2, 10);
    for (let i = 0; i < floatCount; i++) {
      setTimeout(() => spawnFloat(gift.emoji || "🎁", true), i * 160);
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
    flyingGifts,
  };

  return {
    state,
    spawnFloat,
    spawnFloatAtSeat,
    triggerGift,
    triggerReaction,
  };
}

/* ───────── Visuals Component ───────── */
const SPARKLE_POSITIONS = [
  { t: "12%", l: "8%" },
  { t: "20%", l: "82%" },
  { t: "38%", l: "4%" },
  { t: "35%", l: "91%" },
  { t: "58%", l: "10%" },
  { t: "62%", l: "80%" },
  { t: "72%", l: "28%" },
  { t: "70%", l: "68%" },
  { t: "18%", l: "48%" },
  { t: "80%", l: "48%" },
  { t: "44%", l: "48%" },
  { t: "8%", l: "55%" },
];
const SPARKLE_CHARS = "✨🌟💫⭐🎆";

export function GiftVisuals({
  giftFly,
  giftMarquee,
  floats,
  seatFloats,
  flyingGifts,
}: GiftAnimationState) {
  const animType = giftFly?.animationType || "float";

  return (
    <>
      <style>{`
        @keyframes giftReveal {
          0% { opacity: 0; transform: translateX(-50%) scale(0.6); }
          15% { opacity: 1; transform: translateX(-50%) scale(1.08); }
          80% { opacity: 1; transform: translateX(-50%) scale(1); }
          100% { opacity: 0; transform: translateX(-50%) scale(0.9); }
        }
        @keyframes giftBounce {
          from { transform: translateY(0); }
          to { transform: translateY(-10px); }
        }
        @keyframes particleOut {
          0% { opacity: 1; transform: rotate(var(--pdeg)) translateY(0) scale(1); }
          100% { opacity: 0; transform: rotate(var(--pdeg)) translateY(-74px) scale(0.4); }
        }
        @keyframes fsGiftEntry {
          0% { opacity: 0; transform: scale(0.85); }
          100% { opacity: 1; transform: scale(1); }
        }
        @keyframes fsSparkle {
          0% { opacity: 0.25; transform: scale(0.8); }
          100% { opacity: 1; transform: scale(1.25); }
        }
        @keyframes vipGiftBounce {
          from { transform: translateY(0) scale(1); }
          to { transform: translateY(-14px) scale(1.05); }
        }
        @keyframes flyGiftToSeat {
          0% {
            transform: translate(-50%, -50%) translate(var(--dx), var(--dy)) scale(0.4);
            opacity: 0;
          }
          18% {
            transform: translate(-50%, -50%) translate(calc(var(--dx) * 0.78), calc(var(--dy) * 0.78)) scale(1.12);
            opacity: 1;
          }
          72% {
            transform: translate(-50%, -50%) translate(0px, 0px) scale(1);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) translate(0px, -12px) scale(0.2);
            opacity: 0;
          }
        }
        @keyframes bannerSlide {
          0% { transform: translateX(-110%); opacity: 0; }
          15% { transform: translateX(0); opacity: 1; }
          85% { transform: translateX(0); opacity: 1; }
          100% { transform: translateX(110%); opacity: 0; }
        }
        @keyframes emojiFloat {
          0% { transform: translateY(0) scale(1); opacity: 1; }
          100% { transform: translateY(-220px) scale(1.4); opacity: 0; }
        }
        @keyframes seatFloatRise {
          0% { transform: translate(-50%, -50%) scale(0.7); opacity: 1; }
          100% { transform: translate(-50%, -220%) scale(1.35); opacity: 0; }
        }
      `}</style>

      {/* Small floating emojis */}
      {floats.map((f) => (
        <div
          key={f.id}
          style={{
            position: "fixed",
            bottom: "42%",
            right: `${f.x}%`,
            fontSize: f.big ? 46 : 32,
            zIndex: 500,
            pointerEvents: "none",
            animation: "emojiFloat 3s ease-out forwards",
          }}
        >
          {f.item}
        </div>
      ))}

      {/* Flying gifts from bottom to each target DP */}
      {flyingGifts.map((fg) => {
        const dx = fg.startX - fg.targetX;
        const dy = fg.startY - fg.targetY;
        const isFull = fg.animationType === "fullscreen";
        const isParticle = fg.animationType === "particle";
        return (
          <div
            key={fg.id}
            style={{
              position: "fixed",
              left: fg.targetX,
              top: fg.targetY,
              zIndex: 1600,
              pointerEvents: "none",
              // @ts-ignore
              "--dx": `${dx}px`,
              "--dy": `${dy}px`,
              animation: "flyGiftToSeat 2s cubic-bezier(0.22, 1, 0.36, 1) forwards",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            {fg.url ? (
              <img
                src={fg.url}
                alt={fg.name}
                style={{
                  width: isFull ? 54 : 42,
                  height: isFull ? 54 : 42,
                  objectFit: "contain",
                  filter: isParticle
                    ? "drop-shadow(0 0 14px #a855f7)"
                    : "drop-shadow(0 4px 10px rgba(0,0,0,0.75))",
                }}
              />
            ) : (
              <span
                style={{
                  fontSize: isFull ? 46 : 36,
                  filter: isParticle
                    ? "drop-shadow(0 0 14px #a855f7)"
                    : "drop-shadow(0 4px 10px rgba(0,0,0,0.75))",
                }}
              >
                {fg.emoji}
              </span>
            )}
            {fg.combo > 1 && (
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 900,
                  color: "#fcd34d",
                  textShadow: "0 1px 3px #000",
                  background: "rgba(0,0,0,0.65)",
                  padding: "1px 5px",
                  borderRadius: 8,
                  marginTop: -4,
                }}
              >
                x{fg.combo}
              </span>
            )}
          </div>
        );
      })}

      {/* Main gift animation overlay */}
      {giftFly && (
        <>
          {/* FULLSCREEN */}
          {animType === "fullscreen" && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 2000,
                background: "rgba(4,2,16,0.93)",
                backdropFilter: "blur(12px)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none",
                animation: "fsGiftEntry 0.4s cubic-bezier(0.175,0.885,0.32,1.275) forwards",
              }}
            >
              {SPARKLE_POSITIONS.map((pos, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    top: pos.t,
                    left: pos.l,
                    fontSize: 18 + (i % 3) * 4,
                    animation: `fsSparkle ${1.2 + (i % 4) * 0.25}s ease-in-out ${i * 0.12}s infinite alternate`,
                    opacity: 0.75,
                    pointerEvents: "none",
                  }}
                >
                  {SPARKLE_CHARS[i % 5]}
                </div>
              ))}

              <div
                style={{
                  animation: "vipGiftBounce 0.65s ease-in-out infinite alternate",
                  marginBottom: 22,
                }}
              >
                {giftFly.url ? (
                  <img
                    src={giftFly.url}
                    alt={giftFly.label}
                    style={{
                      width: 168,
                      height: 168,
                      objectFit: "contain",
                      borderRadius: 24,
                      filter:
                        "drop-shadow(0 0 40px rgba(191,0,255,0.8)) drop-shadow(0 0 80px rgba(255,215,0,0.35))",
                    }}
                  />
                ) : (
                  <span
                    style={{
                      fontSize: 144,
                      filter: "drop-shadow(0 0 40px rgba(191,0,255,0.8))",
                    }}
                  >
                    {giftFly.emoji}
                  </span>
                )}
              </div>

              <div
                style={{
                  fontSize: 22,
                  fontWeight: 900,
                  color: "#fff",
                  letterSpacing: 0.5,
                  marginBottom: 12,
                  textShadow:
                    "0 0 30px rgba(255,215,0,0.9),0 2px 12px rgba(0,0,0,0.9)",
                }}
              >
                🎁 {giftFly.giftName || giftFly.label}
              </div>

              <div
                style={{
                  background: "rgba(255,255,255,0.07)",
                  backdropFilter: "blur(8px)",
                  border: "1px solid rgba(255,255,255,0.18)",
                  borderRadius: 32,
                  padding: "9px 24px",
                  fontSize: 14,
                  fontWeight: 700,
                  color: "#FFD700",
                  textShadow: "0 0 16px rgba(255,215,0,0.7)",
                }}
              >
                {giftFly.sender || "You"} ➤ {giftFly.receiver || ""}
              </div>

              {giftFly.combo && giftFly.combo > 1 && (
                <div
                  style={{
                    marginTop: 14,
                    background: "linear-gradient(135deg,#bf00ff,#ff6b00)",
                    borderRadius: 22,
                    padding: "5px 20px",
                    fontSize: 20,
                    fontWeight: 900,
                    color: "#fff",
                    boxShadow: "0 6px 24px rgba(191,0,255,0.55)",
                    letterSpacing: 1,
                  }}
                >
                  ×{giftFly.combo}
                </div>
              )}
            </div>
          )}

          {/* PARTICLE */}
          {animType === "particle" && (
            <div
              style={{
                position: "fixed",
                top: "28%",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 1500,
                textAlign: "center",
                pointerEvents: "none",
              }}
            >
              <div
                style={{
                  position: "relative",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {["✨", "🌟", "💫", "⭐", "✨", "🌟", "💫", "⭐"].map((s, i) => (
                  <div
                    key={i}
                    style={{
                      position: "absolute",
                      fontSize: 20,
                      animation: `particleOut 1.4s ease-out ${i * 0.08}s forwards`,
                      "--pdeg": `${i * 45}deg`,
                    } as React.CSSProperties}
                  >
                    {s}
                  </div>
                ))}
                <div style={{ animation: "popIn 0.35s cubic-bezier(0.175,0.885,0.32,1.275) forwards" }}>
                  {giftFly.url ? (
                    <img
                      src={giftFly.url}
                      alt={giftFly.label}
                      style={{
                        width: 110,
                        height: 110,
                        objectFit: "contain",
                        borderRadius: 16,
                        filter: "drop-shadow(0 0 24px rgba(191,0,255,0.7))",
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        fontSize: 90,
                        filter: "drop-shadow(0 0 24px rgba(191,0,255,0.7))",
                      }}
                    >
                      {giftFly.emoji}
                    </span>
                  )}
                </div>
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "#FFD700",
                  fontWeight: 800,
                  marginTop: 12,
                  textShadow: "0 2px 8px rgba(0,0,0,0.9)",
                }}
              >
                {giftFly.sender || "You"} ➤ {giftFly.receiver || ""}
              </div>
            </div>
          )}

          {/* FLOAT / DEFAULT */}
          {(animType === "float" || (!["fullscreen", "particle"].includes(animType))) && (
            <div
              style={{
                position: "fixed",
                top: "22%",
                left: "50%",
                transform: "translateX(-50%)",
                zIndex: 1500,
                textAlign: "center",
                pointerEvents: "none",
                animation: "giftReveal 3.5s ease forwards",
              }}
            >
              <div
                style={{
                  display: "inline-block",
                  animation: "giftBounce 0.8s ease infinite alternate",
                }}
              >
                {giftFly.url ? (
                  <img
                    src={giftFly.url}
                    alt={giftFly.label}
                    style={{
                      width: 80,
                      height: 80,
                      objectFit: "contain",
                      borderRadius: 8,
                    }}
                  />
                ) : (
                  <span style={{ fontSize: 80 }}>{giftFly.emoji}</span>
                )}
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "#FFD700",
                  fontWeight: 800,
                  marginTop: 8,
                  textShadow: "0 2px 8px rgba(0,0,0,0.8)",
                }}
              >
                {giftFly.sender || "You"} ➤ {giftFly.receiver || ""}
              </div>
            </div>
          )}
        </>
      )}

      {/* Marquee Banner */}
      {giftMarquee && (
        <div
          style={{
            position: "fixed",
            top: 88,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 1450,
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
            animation: "bannerSlide 4.2s forwards ease-in-out",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, overflow: "hidden" }}>
            <span style={{ fontSize: 15 }}>🎁</span>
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

      {/* Emoji reaction floats from user seat */}
      {seatFloats.map((f) => (
        <div
          key={f.id}
          style={{
            position: "fixed",
            left: f.left,
            top: f.top,
            zIndex: 1650,
            pointerEvents: "none",
            fontSize: 30,
            transform: "translate(-50%, -50%)",
            animation: "seatFloatRise 2.4s ease-out forwards",
            filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.6))",
          }}
        >
          {f.emoji}
        </div>
      ))}
    </>
  );
}

export default GiftVisuals;
