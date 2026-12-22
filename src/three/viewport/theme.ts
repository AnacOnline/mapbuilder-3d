/**
 * Colour palette for the Three.js stage.
 * Values are numeric hex colours because Three.js materials do not read CSS
 * custom properties directly; they mirror the tokens in src/styles/tokens.css.
 */
export const VIEWPORT_THEME = {
  background: 0x0b1714,
  ground: 0x122a22,
  gridMajor: 0x4d7a68,
  gridMinor: 0x25453a,
  axisX: 0xe07a5f,
  axisY: 0x79c2a3,
  axisZ: 0x6aa9d8,
  skyLight: 0xd9f3e8,
  groundLight: 0x0b1c17,
  keyLight: 0xfff1dc,
  rimLight: 0x7ad9d2,
  gizmoActive: 0xf4ac62,
  selection: 0xfff4dc,
} as const;
