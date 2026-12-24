import React, { useEffect, useState } from "react";
import { Smile } from "lucide-react";
import { get, ref as dbRef } from "firebase/database";
import { db } from "../../lib/firebase";
import { STORE_ITEMS } from "../../lib/storeService";

export const DEFAULT_EMOJIS = [
  "❤️", "🔥", "✨", "😂", "🎵", "👏",
  "🌟", "💯", "🚀", "😍", "🎉", "💎",
  "😘", "😎", "🥰", "👍", "🙏", "💖",
  "🌸", "⚡", "👑", "🎁", "🌹", "🤩",
];

function normalizeEmojiList(raw: any): string[] {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : Object.values(raw);
  const out: string[] = [];
  arr.forEach((item: any) => {
    if (!item) return;
    if (typeof item === "string") {
      out.push(item);
    } else if (typeof item === "object") {
      if (item.enabled === false || item.disabled === true) return;
      const e = item.emoji || item.icon || item.symbol || "";
      if (e) out.push(String(e));
    }
  });
  return out;
}

export function useEmojisCatalog() {
  const [emojis, setEmojis] = useState<string[]>(DEFAULT_EMOJIS);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const paths = ["appConfig/emojis", "appConfig/store/emojis", "emojis"];
        for (const p of paths) {
          const snap = await get(dbRef(db, p));
          if (snap.exists()) {
            const list = normalizeEmojiList(snap.val());
            if (list.length > 0) {
              if (active) setEmojis(list);
              return;
            }
          }
        }
        const storeEmojis = STORE_ITEMS.filter(
          (i: any) => i.category === "emoji" || i.category === "emojis"
        );
        const list = normalizeEmojiList(storeEmojis);
        if (active && list.length > 0) setEmojis(list);
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, []);

  return emojis;
}

export function EmojiButton({
  active,
  onClick,
}: {
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        width: 44,
        height: 44,
        borderRadius: "50%",
        border: "1px solid #ffffff70",
        background: "#ffffff32",
        backdropFilter: "blur(6px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        padding: 0,
        flexShrink: 0,
      }}
    >
      <Smile size={20} color={active ? "#d9a6ff" : "#fff"} />
    </button>
  );
}

export function EmojiPicker({
  open,
  onPick,
}: {
  open: boolean;
  onPick: (emoji: string) => void;
}) {
  const emojis = useEmojisCatalog();
  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 74,
        left: "50%",
        transform: "translateX(-50%)",
        width: 276,
        maxHeight: 196,
        overflowY: "auto",
        zIndex: 1450,
        background: "#14283efb",
        backdropFilter: "blur(18px)",
        border: "1px solid rgba(255,255,255,0.2)",
        borderRadius: 18,
        padding: 12,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          justifyContent: "center",
        }}
      >
        {emojis.map((e, idx) => (
          <button
            key={`${e}_${idx}`}
            onClick={() => onPick(e)}
            style={{
              width: 38,
              height: 38,
              background: "rgba(255,255,255,0.08)",
              border: "none",
              borderRadius: 10,
              fontSize: 20,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
