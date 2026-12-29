import React, { useState } from "react";
import { getLevelTier } from "../lib/levelBadge";

/* ─── Compact Lv.X Nameplate (Screenshot 2 style) ─── */
export function LevelNameplate({
  level,
  width = 112,
}: {
  level: number;
  name?: string;
  width?: number;
  darkBg?: boolean;
}) {
  const tier = getLevelTier(level);
  const [imgError, setImgError] = useState(false);

  // height ~38px, width ~112px (2.95:1 ratio matching your 2000x680 badges)
  return (
    <div
      style={{
        position: "relative",
        width,
        height: 38,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "flex-end",
        flexShrink: 0,
      }}
    >
      {!imgError ? (
        <img
          src={tier.badge}
          alt={`Lv.${level}`}
          onError={() => setImgError(true)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            pointerEvents: "none",
          }}
        />
      ) : (
        <div
          style={{
            width: "100%",
            height: 34,
            borderRadius: 999,
            background: `linear-gradient(90deg, #1d4ed8, ${tier.color})`,
            border: "2px solid #fbbf24",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingRight: 12,
            boxSizing: "border-box",
            boxShadow: "0 2px 8px rgba(0,0,0,0.2)",
          }}
        >
          <span style={{ fontSize: 12, fontWeight: 900, color: "#fff" }}>Lv.{level}</span>
        </div>
      )}

      {!imgError && (
        <span
          style={{
            position: "relative",
            zIndex: 2,
            marginRight: 12,
            fontSize: 12,
            fontWeight: 900,
            color: "#fff",
            textShadow: "0 1px 4px rgba(0,0,0,0.95)",
            letterSpacing: 0.3,
            whiteSpace: "nowrap",
          }}
        >
          Lv.{level}
        </span>
      )}
    </div>
  );
}

/* ─── Small Corner Badge (Room Seats / Lists) ─── */
export function LevelBadgeMini({
  level,
  size = 18,
}: {
  level: number;
  size?: number;
}) {
  const tier = getLevelTier(level);
  const [imgError, setImgError] = useState(false);

  if (imgError) {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          width: size,
          height: size,
          borderRadius: size / 2,
          background: tier.color,
          color: "#fff",
          fontSize: Math.max(8, size * 0.45),
          fontWeight: 900,
        }}
      >
        {level}
      </span>
    );
  }

  return (
    <img
      src={tier.badge}
      alt={tier.name}
      onError={() => setImgError(true)}
      style={{
        width: size,
        height: size,
        objectFit: "contain",
        filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.5))",
        pointerEvents: "none",
      }}
    />
  );
}
