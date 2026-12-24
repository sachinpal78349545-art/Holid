import React, { useState, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import { ref, onValue, off } from "firebase/database";
import { db } from "../../lib/firebase";
import { LiveGift } from "./giftTypes";

const TABS = ["Backpack", "Gift", "Intimacy", "VIP", "PK"];
const BANNER_NUMS = [59, 79, 99, 199, 299];
const GIFT_COMBOS = [1, 10, 50, 100];

export function formatCoins(n: number): string {
  const val = Number(n) || 0;
  if (val >= 1_000_000) {
    const m = val / 1_000_000;
    return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
  }
  if (val >= 1_000) {
    const k = val / 1_000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
  }
  return String(val);
}

interface RecipientOption {
  uid: string;
  name: string;
  avatar?: string;
}

interface GiftPanelProps {
  userCoins: number;
  recipients?: RecipientOption[];
  defaultTargetUid?: string | "all";
  onSendGift: (gift: LiveGift, combo: number, targetUid: string | "all") => void;
  onClose: () => void;
}

export default function GiftPanel({
  userCoins,
  recipients = [],
  defaultTargetUid,
  onSendGift,
  onClose,
}: GiftPanelProps) {
  const [activeTab, setActiveTab] = useState("Gift");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [combo, setCombo] = useState(1);
  const [comboOpen, setComboOpen] = useState(false);
  const [liveGifts, setLiveGifts] = useState<LiveGift[]>([]);
  const [giftsLoading, setGiftsLoading] = useState(true);

  // Recipient: "all" or specific uid (default Host/first)
  const [targetUid, setTargetUid] = useState<string | "all">(
    defaultTargetUid || (recipients[0]?.uid ?? "all")
  );
  const [targetOpen, setTargetOpen] = useState(false);

  useEffect(() => {
    if (defaultTargetUid) setTargetUid(defaultTargetUid);
  }, [defaultTargetUid]);

  useEffect(() => {
    const id = "gift-premium-animation-sheet";
    if (!document.getElementById(id)) {
      const s = document.createElement("style");
      s.id = id;
      s.innerText = `
        @keyframes premiumGiftGlow {
          0%   { transform:scale(1);    box-shadow:0 0 4px rgba(139,92,246,0.2);  border-color:rgba(255,255,255,0.06); }
          50%  { transform:scale(1.03); box-shadow:0 0 16px rgba(236,72,153,0.5),inset 0 0 8px rgba(124,58,237,0.3); border-color:#f472b6; }
          100% { transform:scale(1);    box-shadow:0 0 4px rgba(139,92,246,0.2);  border-color:rgba(255,255,255,0.06); }
        }
        .premium-gift-selected { animation:premiumGiftGlow 2s infinite ease-in-out !important; }
      `;
      document.head.appendChild(s);
    }
  }, []);

  useEffect(() => {
    const r = ref(db, "appConfig/gifts");
    const unsub = onValue(
      r,
      (snap) => {
        if (snap.exists()) {
          const val = snap.val() as Record<string, LiveGift>;
          const list = Object.values(val)
            .filter((g) => g && g.enabled !== false)
            .map((g: any, idx) => ({
              ...g,
              id: g.id || `gift_${idx}`,
              emoji: g.emoji || g.icon || "🎁",
              name: g.name || g.title || "Gift",
              cost: Number(g.cost ?? g.price ?? 100),
              url: g.url || g.imageUrl || g.svg || "",
            }))
            .sort((a, b) => a.cost - b.cost);
          setLiveGifts(list);
        } else {
          setLiveGifts([]);
        }
        setGiftsLoading(false);
      },
      () => setGiftsLoading(false)
    );
    return () => off(r, "value", unsub);
  }, []);

  const selectedGift = liveGifts.find((g) => g.id === selectedId);
  const selectedRecipient =
    targetUid === "all"
      ? { uid: "all", name: "All" }
      : recipients.find((r) => r.uid === targetUid) || { uid: targetUid, name: "Host" };

  const handleSend = () => {
    if (!selectedGift) return;
    const total = selectedGift.cost * combo;
    if (userCoins < total) return;
    onSendGift(selectedGift, combo, targetUid);
    onClose();
  };

  const formattedBalance = formatCoins(userCoins);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1500,
        background: "rgba(0,0,0,0.45)",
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
          background: "rgba(18,10,36,0.98)",
          backdropFilter: "blur(20px)",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          borderTop: "1px solid rgba(236,72,153,0.25)",
          padding: "14px 12px 20px",
          boxShadow: "0 -10px 30px rgba(0,0,0,0.5)",
          color: "#fff",
          animation: "slideUp 0.22s ease",
        }}
      >
        {/* Header: coins (formatted) + tabs */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: 10,
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <div
            style={{
              fontSize: 13,
              color: "#38bdf8",
              fontWeight: 800,
              display: "flex",
              alignItems: "center",
              gap: 4,
              background: "rgba(56,189,248,0.1)",
              border: "1px solid rgba(56,189,248,0.25)",
              padding: "4px 10px",
              borderRadius: 999,
              flexShrink: 0,
            }}
          >
            <span>💎 {formattedBalance}</span>
          </div>

          <div
            style={{
              display: "flex",
              gap: 12,
              overflowX: "auto",
              whiteSpace: "nowrap",
              paddingBottom: 2,
              flex: 1,
              justifyContent: "flex-end",
            }}
          >
            {TABS.map((t) => (
              <button
                key={t}
                onClick={() => setActiveTab(t)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                  color: activeTab === t ? "#fff" : "rgba(255,255,255,0.4)",
                  position: "relative",
                  padding: "2px 4px",
                  transition: "color 0.2s",
                }}
              >
                {t}
                {activeTab === t && (
                  <div
                    style={{
                      position: "absolute",
                      bottom: -4,
                      left: 0,
                      right: 0,
                      height: 2,
                      background: "linear-gradient(90deg,#ec4899,#8b5cf6)",
                      borderRadius: 1,
                    }}
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* VIP banner */}
        <div
          style={{
            background:
              "linear-gradient(90deg,rgba(236,72,153,0.15),rgba(124,58,237,0.15))",
            borderRadius: 12,
            padding: "5px 10px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 10,
            border: "1px solid rgba(255,255,255,0.05)",
          }}
        >
          <span style={{ fontSize: 11, color: "#f472b6", fontWeight: 700 }}>
            🎁 VIP Store Gifts Enabled
          </span>
          <div style={{ display: "flex", gap: 5 }}>
            {BANNER_NUMS.map((n) => (
              <div
                key={n}
                style={{
                  background: "rgba(255,255,255,0.08)",
                  borderRadius: 10,
                  fontSize: 9,
                  padding: "2px 5px",
                  color: "#c4b5fd",
                }}
              >
                {n}
              </div>
            ))}
          </div>
        </div>

        {/* 6-column Gift Grid */}
        {activeTab === "Gift" ? (
          giftsLoading ? (
            <div
              style={{
                height: 120,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "rgba(255,255,255,0.3)",
                fontSize: 12,
              }}
            >
              Loading gifts…
            </div>
          ) : liveGifts.length === 0 ? (
            <div
              style={{
                height: 120,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "rgba(255,255,255,0.3)",
                fontSize: 12,
              }}
            >
              No gifts available
            </div>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(6, minmax(0, 1fr))",
                gap: 6,
                marginBottom: 12,
                maxHeight: 196,
                overflowY: "auto",
                padding: "2px 1px",
              }}
            >
              {liveGifts.map((g: any) => {
                const sel = selectedId === g.id;
                const hasImg = typeof g.url === "string" && g.url.trim().length > 0;
                return (
                  <div
                    key={g.id}
                    onClick={() => setSelectedId(g.id)}
                    className={sel ? "premium-gift-selected" : ""}
                    style={{
                      background: sel
                        ? "rgba(236,72,153,0.1)"
                        : "rgba(255,255,255,0.035)",
                      border: `1px solid ${
                        sel ? "rgba(236,72,153,0.45)" : "rgba(255,255,255,0.06)"
                      }`,
                      borderRadius: 12,
                      padding: "6px 2px",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      cursor: "pointer",
                      transition: "all 0.2s",
                      position: "relative",
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        marginBottom: 3,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      {hasImg ? (
                        <img
                          src={g.url}
                          alt={g.name}
                          style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "contain",
                          }}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <span style={{ fontSize: 26 }}>{g.emoji}</span>
                      )}
                    </div>
                    <span
                      style={{
                        fontSize: 8.5,
                        color: "rgba(255,255,255,0.85)",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        width: "100%",
                        textAlign: "center",
                        fontWeight: 600,
                      }}
                    >
                      {g.name}
                    </span>
                    <span
                      style={{
                        fontSize: 8.5,
                        color: "#ffb703",
                        fontWeight: 800,
                      }}
                    >
                      💎 {g.cost}
                    </span>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          <div
            style={{
              height: 120,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(255,255,255,0.3)",
              fontSize: 12,
            }}
          >
            Empty Content Stream
          </div>
        )}

        {/* Footer: recipient (All + users) + combo + send */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid rgba(255,255,255,0.06)",
            paddingTop: 10,
            gap: 8,
          }}
        >
          {/* Recipient selector with ALL option */}
          <div style={{ position: "relative" }}>
            <button
              onClick={() => {
                setTargetOpen((v) => !v);
                setComboOpen(false);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                background: "rgba(255,255,255,0.06)",
                border: "1px solid rgba(255,255,255,0.12)",
                padding: "5px 10px",
                borderRadius: 20,
                cursor: "pointer",
                color: "#fff",
              }}
            >
              <div
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  background:
                    targetUid === "all"
                      ? "linear-gradient(135deg,#ec4899,#8b5cf6)"
                      : "#ec4899",
                  fontSize: 9,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#fff",
                  fontWeight: 800,
                }}
              >
                {targetUid === "all" ? "ALL" : (selectedRecipient.name || "H").slice(0, 1).toUpperCase()}
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, maxWidth: 74, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {targetUid === "all" ? "All" : selectedRecipient.name}
              </span>
              <ChevronDown size={12} color="rgba(255,255,255,0.5)" />
            </button>

            {targetOpen && (
              <div
                style={{
                  position: "absolute",
                  bottom: 36,
                  left: 0,
                  minWidth: 150,
                  maxHeight: 180,
                  overflowY: "auto",
                  background: "#1e1b4b",
                  borderRadius: 12,
                  border: "1px solid rgba(255,255,255,0.12)",
                  display: "flex",
                  flexDirection: "column",
                  zIndex: 1600,
                  boxShadow: "0 -6px 20px rgba(0,0,0,0.5)",
                }}
              >
                <button
                  onClick={() => {
                    setTargetUid("all");
                    setTargetOpen(false);
                  }}
                  style={{
                    padding: "8px 12px",
                    background:
                      targetUid === "all"
                        ? "rgba(236,72,153,0.25)"
                        : "transparent",
                    border: "none",
                    color: "#fcd34d",
                    fontSize: 11,
                    fontWeight: 800,
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  🌍 All (Everyone)
                </button>
                {recipients.map((r) => (
                  <button
                    key={r.uid}
                    onClick={() => {
                      setTargetUid(r.uid);
                      setTargetOpen(false);
                    }}
                    style={{
                      padding: "8px 12px",
                      background:
                        targetUid === r.uid
                          ? "rgba(236,72,153,0.25)"
                          : "transparent",
                      border: "none",
                      color: "#fff",
                      fontSize: 11,
                      fontWeight: 600,
                      textAlign: "left",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8, position: "relative" }}>
            <button
              onClick={() => {
                setComboOpen((v) => !v);
                setTargetOpen(false);
              }}
              style={{
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.1)",
                color: "#fff",
                borderRadius: 20,
                padding: "5px 10px",
                fontSize: 12,
                display: "flex",
                alignItems: "center",
                gap: 4,
                cursor: "pointer",
              }}
            >
              <span>x{combo}</span>
              <ChevronDown size={12} />
            </button>

            {comboOpen && (
              <div
                style={{
                  position: "absolute",
                  bottom: 36,
                  right: 70,
                  background: "#1e1b4b",
                  borderRadius: 10,
                  border: "1px solid rgba(255,255,255,0.1)",
                  display: "flex",
                  flexDirection: "column",
                  overflow: "hidden",
                  zIndex: 1600,
                }}
              >
                {GIFT_COMBOS.map((c) => (
                  <button
                    key={c}
                    onClick={() => {
                      setCombo(c);
                      setComboOpen(false);
                    }}
                    style={{
                      padding: "6px 16px",
                      background: combo === c ? "rgba(236,72,153,0.25)" : "none",
                      border: "none",
                      color: "#fff",
                      fontSize: 11,
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    x{c}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={handleSend}
              disabled={!selectedGift}
              style={{
                background: selectedGift
                  ? "linear-gradient(90deg,#db2777,#7c3aed)"
                  : "rgba(255,255,255,0.1)",
                color: "#fff",
                fontWeight: 700,
                fontSize: 13,
                border: "none",
                padding: "7px 20px",
                borderRadius: 20,
                cursor: selectedGift ? "pointer" : "not-allowed",
                boxShadow: selectedGift
                  ? "0 4px 12px rgba(124,58,237,0.35)"
                  : "none",
                opacity: selectedGift ? 1 : 0.5,
              }}
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
