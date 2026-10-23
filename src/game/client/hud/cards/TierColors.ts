// Color de cada rareza (avisos al desenterrar y barra del detector).
export const TIER_COLORS: Record<string, Color3> = {
  loose: Color3.fromRGB(110, 200, 140),
  common: Color3.fromRGB(110, 200, 140),
  uncommon: Color3.fromRGB(110, 160, 240),
  rare: Color3.fromRGB(190, 120, 240),
  lost: Color3.fromRGB(240, 190, 70),
};

export function tierColor(tier: string | undefined): Color3 {
  if (tier === undefined) {
    return TIER_COLORS.common;
  }
  return TIER_COLORS[tier] ?? TIER_COLORS.common;
}
