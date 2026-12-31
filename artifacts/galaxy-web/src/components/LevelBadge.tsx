import React, { useState } from "react";
import { getLevelTier } from "../lib/levelBadge";

/* ─── Compact Lv.X Nameplate (exact aspect ratio, text always inside) ─── */
export function LevelNameplate({
  level,
  width = 120,
}: {
  level: number;
  name?: string;
  width?: number;
  darkBg?: boolean;
}) {
  const tier = getLevelTier(level);
  const [imgError, setImgError] = useState(false);

  // Aapke badge images ka ratio ~2.95:1 hai (2000x680)
  const height = Math.round(width / 2.95);

  return (
    <div
      style={{
        position: "relative",
        width,
        height,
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
            objectFit: "fill",
            pointerEvents: "none",
          }}
        />
      ) : (
        <div
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 999,
            background: `linear-gradient(90deg, #1d4ed8, ${tier.color})`,
            border: "2px solid #fbbf24",
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingRight: width * 0.09,
            boxSizing: "border-box",
          }}
        >
          <span style={{ fontSize: Math.max(10, height * 0.3), fontWeight: 900, color: "#fff" }}>
            Lv.{level}
          </span>
        </div>
      )}

      {!imgError && (
        <span
          style={{
            position: "relative",
            zIndex: 2,
            marginRight: width * 0.09,
            fontSize: Math.max(10, height * 0.3),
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
