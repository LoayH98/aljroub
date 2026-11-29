export const WIDTH = 1080;
export const HEIGHT = 1920;

// Safe zones (estimates, to be checked against a real Shorts/Reels overlay):
// keep important content above the bottom ~20% (description + controls)
// and away from the right edge (like/comment buttons).
export const SAFE_BOTTOM_Y = Math.round(HEIGHT * 0.8); // 1536
export const SAFE_RIGHT = 130;
export const SAFE_LEFT = 48;

export const HEADER_HEIGHT = 250;
export const COMPOSER_TOP = 1416;
export const COMPOSER_HEIGHT = 100;
/** Space kept free at the bottom of the message list for the typing bubble. */
export const TYPING_SLOT = 100;
