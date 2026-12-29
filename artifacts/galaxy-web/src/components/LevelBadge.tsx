import React from "react";
import { getLevelTier } from "../lib/levelBadge";

/* ─── Full Nameplate Banner (Profile / MiniProfile / Header) ─── */
export function LevelNameplate({
  level,
  name,
  width = 210,
  darkBg = false,
}: {
  level: number;
  name?: string;
  width?: number;
  darkBg?: boolean;
}) {
  const tier = getLevelTier(level);

  return (
    <div
      style={{
        position: "relative",
        width,
        height: width * 0.36,
        backgroundImage: `url("${tier.badge}")`,
        backgroundSize: "contain",
        backgroundRepeat: "no-repeat",
        backgroundPosition: "center",
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        paddingRight: width * 0.08,
        boxSizing: "border-box",
      }}
    >
      <span
        style={{
          fontSize: Math.max(10, width * 0.06),
          fontWeight: 900,
          color: "#fff",
          textShadow: "0 1px 4px rgba(0,0,0,0.85)",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          maxWidth: "58%",
          textAlign: "right",
        }}
      >
        {name || tier.name} · Lv.{level}
      </span>
    </div>
  );
}

/* ─── Small Corner Badge (Room Seats / Lists / Chat) ─── */
export function LevelBadgeMini({
  level,
  size = 18,
}: {
  level: number;
  size?: number;
}) {
  const tier = getLevelTier(level);
  return (
    <img
      src={tier.badge}
      alt={tier.name}
      title={`${tier.name} (Lv.${level})`}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.6))",
        pointerEvents: "none",
      }}
    />
  );
}
