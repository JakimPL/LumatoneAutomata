// @ts-check

/**
 * How loud the speaker glyph shows the sound: silent, soft or loud.
 * @typedef {"off" | "low" | "high"} VolumeLevel
 */

const LOUD_FROM = 0.5;

/**
 * @param {number} volume From 0 to 1.
 * @returns {VolumeLevel}
 */
export function readVolumeLevel(volume) {
    if (volume === 0) {
        return "off";
    }
    return volume < LOUD_FROM ? "low" : "high";
}
