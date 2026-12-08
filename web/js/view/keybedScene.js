// @ts-check

import { CAP_LIFT, createKeySprites } from "./keySprites.js";
import { squareAround } from "./pixelRegion.js";

/** @typedef {import("../config/loader.js").NoteLabelMode} NoteLabelMode */
/** @typedef {import("./color.js").RgbColor} RgbColor */
/** @typedef {import("./keySprites.js").KeySprites} KeySprites */
/** @typedef {import("./keySprites.js").KeybedTokens} KeybedTokens */
/** @typedef {import("./pixelRegion.js").PixelRect} PixelRect */
/** @typedef {import("./projection.js").Projection} Projection */

/**
 * What the keybed painters share for one key size and placement.
 * @typedef {Object} KeybedScene
 * @property {Projection} projection
 * @property {number} pixelRatio Device pixels per CSS pixel on the keybed canvases.
 * @property {number} width Canvas width in device pixels.
 * @property {number} height Canvas height in device pixels.
 * @property {KeySprites} sprites
 * @property {KeybedTokens} tokens
 * @property {PixelRect[]} capRects Area each key's cap picture covers.
 * @property {PixelRect[]} glowRects Area each key's light reaches.
 * @property {boolean} labeled True when keys are large enough to carry note names.
 */

const LARGEST_PIXEL_RATIO = 3;
const LARGEST_CANVAS_AREA = 3_200_000;
const SMALLEST_LABELED_SPACING = 30;
const LABEL_SIZE = 0.25;

/**
 * Picks the canvas resolution: as sharp as the screen, within a pixel budget
 * that keeps very large keybeds quick to draw.
 * @param {Projection} projection
 * @returns {number}
 */
function choosePixelRatio(projection) {
    const budgetRatio = Math.sqrt(LARGEST_CANVAS_AREA / (projection.width * projection.height));
    return Math.min(LARGEST_PIXEL_RATIO, window.devicePixelRatio, budgetRatio);
}

/**
 * Prepares the key pictures and per-key areas for a projection.
 * @param {Object} options
 * @param {Projection} options.projection
 * @param {RgbColor[]} options.palette Lit color per pitch class.
 * @param {number} options.standbyBrightness
 * @param {KeybedTokens} options.tokens
 * @param {NoteLabelMode} options.noteLabels
 * @returns {KeybedScene}
 */
export function createKeybedScene({ projection, palette, standbyBrightness, tokens, noteLabels }) {
    const pixelRatio = choosePixelRatio(projection);
    const sprites = createKeySprites({
        spacing: projection.spacing,
        rotation: projection.hexagonRotation,
        pixelRatio,
        palette,
        standbyBrightness,
        tokens,
    });
    /**
     * @param {number} size
     * @returns {PixelRect[]}
     */
    const squaresOf = (size) =>
        Array.from(projection.centersX, (centerX, index) =>
            squareAround(centerX, projection.centersY[index], size, pixelRatio),
        );
    return {
        projection,
        pixelRatio,
        width: Math.round(projection.width * pixelRatio),
        height: Math.round(projection.height * pixelRatio),
        sprites,
        tokens,
        capRects: squaresOf(sprites.capSize),
        glowRects: squaresOf(sprites.glowSize),
        labeled: noteLabels === "always" || (noteLabels === "auto" && projection.spacing >= SMALLEST_LABELED_SPACING),
    };
}

/**
 * Draws a key picture centered on a key.
 * @param {CanvasRenderingContext2D} context Scaled to CSS pixels.
 * @param {KeybedScene} scene
 * @param {HTMLCanvasElement} sprite
 * @param {number} size Side length of the picture in CSS pixels.
 * @param {number} index Index of the key.
 * @returns {void}
 */
export function drawKeySprite(context, scene, sprite, size, index) {
    const { centersX, centersY } = scene.projection;
    context.drawImage(sprite, centersX[index] - size / 2, centersY[index] - size / 2, size, size);
}

/**
 * Writes note names on keys.
 * @param {CanvasRenderingContext2D} context Scaled to CSS pixels.
 * @param {KeybedScene} scene
 * @param {string[]} labels Note name per key.
 * @param {number[]} indexes Keys to label.
 * @returns {void}
 */
export function paintLabels(context, scene, labels, indexes) {
    if (!scene.labeled) {
        return;
    }
    const { centersX, centersY, spacing } = scene.projection;
    context.fillStyle = scene.tokens.label;
    context.font = `600 ${LABEL_SIZE * spacing}px ${scene.tokens.labelFont}`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (const index of indexes) {
        context.fillText(labels[index], centersX[index], centersY[index] - CAP_LIFT * spacing);
    }
}
