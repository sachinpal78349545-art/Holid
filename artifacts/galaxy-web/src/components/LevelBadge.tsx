import React, { useState, useEffect } from "react";
import { getLevelTier } from "../lib/levelBadge";

/* ─── Compact Nameplate: Badge + Lv.X inside ─── */
export function LevelNameplate({
  level,
  width = 130,
}: {
  level: number;
  name?: string;
  width?: number;
  darkBg?: boolean;
}) {
  const tier = getLevelTier(level);
  const [imgError, setImgError] = useState(false);

  // Aapke badges ka ratio ~2.95:1 hai (2000x680)
  const height = Math.max(28, Math.round(width / 2.95));

  useEffect(() => {
    setImgError(false);
    const img = new Image();
    img.onerror = () => setImgError(true);
    img.src = tier.badge;
  }, [tier.badge]);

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
        borderRadius: 999,
        overflow: "hidden",
        background: !imgError
          ? `url("${tier.badge}") center / 100% 100% no-repeat`
          : `linear-gradient(90deg, #1d4ed8, ${tier.color})`,
        border: imgError ? "2px solid #fbbf24" : "none",
        boxSizing: "border-box",
        boxShadow: "0 3px 10px rgba(0,0,0,0.16)",
      }}
    >
      <span
        style={{
          position: "relative",
          zIndex: 2,
          marginRight: width * 0.085,
          fontSize: Math.max(10, Math.round(height * 0.33)),
          fontWeight: 900,
          color: "#fff",
          textShadow: "0 1px 4px rgba(0,0,0,0.95), 0 0 2px rgba(0,0,0,0.85)",
          letterSpacing: 0.2,
          whiteSpace: "nowrap",
          lineHeight: 1,
        }}
      >
        Lv.{level}
      </span>
    </div>
  );
}

/* ─── Small Badge for Lists / Requests / Admin ─── */
export function LevelBadgeMini({
  level,
  size = 16,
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
          fontSize: Math.max(8, Math.round(size * 0.45)),
          fontWeight: 900,
          flexShrink: 0,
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
        filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.45))",
        pointerEvents: "none",
        flexShrink: 0,
      }}
    />
  );
}
