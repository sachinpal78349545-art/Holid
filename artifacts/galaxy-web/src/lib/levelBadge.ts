export interface LevelTier {
  name: string;
  min: number;
  max: number;
  badge: string;
  color: string;
}

export const LEVEL_TIERS: LevelTier[] = [
  { name: "Bronze Rider", min: 1, max: 10, badge: "/badges/badge_bronze.png", color: "#d97706" },
  { name: "Silver Rider", min: 11, max: 25, badge: "/badges/badge_silver.png", color: "#64748b" },
  { name: "Gold Rider", min: 26, max: 45, badge: "/badges/badge_gold.png", color: "#eab308" },
  { name: "Violet Elite", min: 46, max: 60, badge: "/badges/badge_purple.png", color: "#7c3aed" },
  { name: "Pink Royale", min: 61, max: 75, badge: "/badges/badge_pink.png", color: "#db2777" },
  { name: "Crimson Legend", min: 76, max: 90, badge: "/badges/badge_red.png", color: "#dc2626" },
  { name: "Emerald Galaxy King", min: 91, max: 100, badge: "/badges/badge_green.png", color: "#059669" },
];

export function getLevelTier(level: number): LevelTier {
  const lv = Math.max(1, Math.min(100, Number(level) || 1));
  return LEVEL_TIERS.find((t) => lv >= t.min && lv <= t.max) || LEVEL_TIERS[0];
}

export function getNextTier(level: number): LevelTier | null {
  const cur = getLevelTier(level);
  const idx = LEVEL_TIERS.findIndex((t) => t.name === cur.name);
  return idx >= 0 && idx < LEVEL_TIERS.length - 1 ? LEVEL_TIERS[idx + 1] : null;
}
