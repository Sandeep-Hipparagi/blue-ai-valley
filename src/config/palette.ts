/**
 * Master Design Tokens — Single Source of Truth
 * Blue-wildflower valley atmosphere, botanical foliage, and editorial UI surfaces.
 */

export const PALETTE = {
  sky: {
    /** Top sky dome & deepest shadow tint */
    zenithDeep: '#03195b',
    /** Upper sky band & far dark ridge shadow */
    upperRoyal: '#0b2cb1',
    /** Mid sky atmosphere & deep flower petals */
    midElectric: '#1951fc',
    /** Lower sky scatter & mid-tone petals */
    lowerAzure: '#3781fc',
    /** Interpolated transition glow & light petals */
    softSky: '#6cb6fe',
    /** Luminous valley horizon, mist core, highlight petal tips, floating pollen motes */
    horizonIce: '#cbe9fd',
  },
  foliage: {
    foliageShadow: '#06150c',
    foliageMid: '#122e19',
    foliageHighlight: '#244d28',
  },
  ui: {
    textPrimary: '#ffffff',
    ctaBg: '#ffffff',
    ctaText: '#03195b',
    glassSurface: 'rgba(11, 44, 177, 0.28)',
    glassBackdropBlur: '14px',
    glassBorder: 'rgba(203, 233, 253, 0.24)',
    textShadow: '0 4px 28px rgba(3, 25, 91, 0.55)',
  },
} as const;

export const PALETTE_RGB = {
  zenithDeep: [3 / 255, 25 / 255, 91 / 255] as const,
  upperRoyal: [11 / 255, 44 / 255, 177 / 255] as const,
  midElectric: [25 / 255, 81 / 255, 252 / 255] as const,
  lowerAzure: [55 / 255, 129 / 255, 252 / 255] as const,
  softSky: [108 / 255, 182 / 255, 254 / 255] as const,
  horizonIce: [203 / 255, 233 / 255, 253 / 255] as const,
  foliageShadow: [6 / 255, 21 / 255, 12 / 255] as const,
  foliageMid: [18 / 255, 46 / 255, 25 / 255] as const,
  foliageHighlight: [36 / 255, 77 / 255, 40 / 255] as const,
} as const;
