import React from "react";
import { Smile } from "lucide-react";

export const EMOJIS = [
  "❤️", "🔥", "✨", "😂", "🎵", "👏",
  "🌟", "💯", "🚀", "😍", "🎉", "💎",
];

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
  if (!open) return null;

  return (
    <div
      style={{
        position: "fixed",
        bottom: 74,
        left: "50%",
        transform: "translateX(-50%)",
        width: 250,
        zIndex: 1100,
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
        {EMOJIS.map((e) => (
          <button
            key={e}
            onClick={() => onPick(e)}
            style={{
              width: 40,
              height: 40,
              background: "rgba(255,255,255,0.08)",
              border: "none",
              borderRadius: 10,
              fontSize: 22,
              cursor: "pointer",
            }}
          >
            {e}
          </button>
        ))}
      </div>
    </div>
  );
}
