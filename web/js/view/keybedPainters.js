// @ts-check

import { traceRoundedHexagon } from "./hexagonPath.js";
import { CELL_CIRCUMRADIUS } from "./keySprites.js";
import { drawKeySprite, paintLabels } from "./keybedScene.js";
import { rectsOverlap } from "./pixelRegion.js";
import { toCssColor } from "./color.js";

/** @typedef {import("./keybedScene.js").KeybedScene} KeybedScene */
/** @typedef {import("./pixelRegion.js").PixelRect} PixelRect */

const GLOW_STRENGTH = 0.9;
const FLOOR_CORNER_RADIUS = 0.08;
const FLOOR_PASSES = /** @type {const} */ ([
    { token: "rimLight", reach: 1.13, shift: 0.05 },
    { token: "rimDark", reach: 1.13, shift: -0.045 },
    { token: "floor", reach: 1.07, shift: 0 },
]);

/**
 * Paints the instrument at rest: the recess the keys sit in, with the lit and
 * shaded edges of the surrounding plate, and every key dark with its note name.
 * @param {CanvasRenderingContext2D} context
 * @param {KeybedScene} scene
 * @param {Uint8Array} looks Look of each key.
 * @param {string[]} labels Note name per key.
 * @returns {void}
 */
export function paintBase(context, scene, looks, labels) {
    const { projection, pixelRatio, sprites } = scene;
    const { centersX, centersY, spacing } = projection;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, scene.width, scene.height);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    for (const pass of FLOOR_PASSES) {
        context.fillStyle = toCssColor(scene.tokens[pass.token], 1);
        for (let index = 0; index < centersX.length; index += 1) {
            traceRoundedHexagon(
                context,
                centersX[index],
                centersY[index] + pass.shift * spacing,
                CELL_CIRCUMRADIUS * pass.reach * spacing,
                projection.hexagonRotation,
                FLOOR_CORNER_RADIUS * spacing,
            );
            context.fill();
        }
    }
    const indexes = Array.from(looks.keys());
    for (const index of indexes) {
        drawKeySprite(context, scene, sprites.standby[looks[index]], sprites.capSize, index);
    }
    paintLabels(context, scene, labels, indexes);
}

/**
 * Paints the lit keys onto a clear picture that lies over the base: the light
 * each one casts into the gaps around it, its glowing cap and its note name.
 * Dark keys stay clear, so the base shows through them.
 * @param {CanvasRenderingContext2D} context
 * @param {KeybedScene} scene
 * @param {Uint8Array} cells One entry per key, 1 for lit.
 * @param {Uint8Array} looks Look of each key.
 * @param {string[]} labels Note name per key.
 * @param {PixelRect} bounds Area being repainted; keys outside it are left out.
 * @returns {void}
 */
export function paintLight(context, scene, cells, looks, labels, bounds) {
    const { pixelRatio, sprites, capRects, glowRects } = scene;
    /** @type {number[]} */
    const litCaps = [];
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    context.globalAlpha = GLOW_STRENGTH;
    for (let index = 0; index < cells.length; index += 1) {
        if (cells[index] === 1 && rectsOverlap(glowRects[index], bounds)) {
            drawKeySprite(context, scene, sprites.glow[looks[index]], sprites.glowSize, index);
        }
    }

    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-out";
    for (let index = 0; index < cells.length; index += 1) {
        if (rectsOverlap(capRects[index], bounds)) {
            drawKeySprite(context, scene, sprites.silhouette, sprites.capSize, index);
            if (cells[index] === 1) {
                litCaps.push(index);
            }
        }
    }

    context.globalCompositeOperation = "source-over";
    for (const index of litCaps) {
        drawKeySprite(context, scene, sprites.lit[looks[index]], sprites.capSize, index);
    }
    paintLabels(context, scene, labels, litCaps);
}
