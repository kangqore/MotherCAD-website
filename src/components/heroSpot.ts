/**
 * The canvas spans the whole hero; this shifts the picture (without changing the perspective) so the machine
 * sits in the free area between the tagline and the 300 px cards, whatever the screen width. From 1208 px up the
 * hero content is a fixed 1208 px column, so that area is always centred 95 px right of the middle, 444 px down.
 * The "Live" label in HeroMachineLazy is centred on the same spot. Kept in its own file so the label can use it
 * without loading the 3D code.
 */
export const HERO_SPOT = { dx: 95, y: 444 };
