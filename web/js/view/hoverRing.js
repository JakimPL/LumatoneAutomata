// @ts-check

import { getDrawingContext } from "./dom.js";
import { traceRoundedHexagon } from "./hexagonPath.js";
import { CAP_CIRCUMRADIUS, CAP_CORNER_RADIUS, CAP_LIFT } from "./keySprites.js";

/** @typedef {import("./keybedScene.js").KeybedScene} KeybedScene */

/**
 * @typedef {Object} HoverRing
 * @property {(scene: KeybedScene) => void} setScene Adopts a new key size and placement.
 * @property {(cell: number | null) => void} show Rings the given key, or hides the ring.
 */

const RING_REACH = 0.93;
const RING_WIDTH = 0.06;
const THINNEST_RING = 1.5;

/**
 * Creates the outline that marks the key under the pointer. The outline is a
 * small picture of its own that slides from key to key.
 * @param {HTMLCanvasElement} canvas
 * @returns {HoverRing}
 */
export function createHoverRing(canvas) {
    const context = getDrawingContext(canvas);
    /** @type {KeybedScene | null} */
    let scene = null;
    /** @type {number | null} */
    let ringedCell = null;

    function place() {
        if (scene === null || ringedCell === null) {
            canvas.style.visibility = "hidden";
            return;
        }
        const { centersX, centersY } = scene.projection;
        const offset = scene.sprites.capSize / 2;
        canvas.style.transform = `translate(${centersX[ringedCell] - offset}px, ${centersY[ringedCell] - offset}px)`;
        canvas.style.visibility = "visible";
    }

    return {
        setScene(nextScene) {
            scene = nextScene;
            const { spacing, hexagonRotation } = nextScene.projection;
            const size = nextScene.sprites.capSize;
            canvas.width = Math.ceil(size * nextScene.pixelRatio);
            canvas.height = canvas.width;
            canvas.style.width = `${size}px`;
            canvas.style.height = `${size}px`;
            context.setTransform(nextScene.pixelRatio, 0, 0, nextScene.pixelRatio, 0, 0);
            traceRoundedHexagon(
                context,
                size / 2,
                size / 2 - CAP_LIFT * spacing,
                CAP_CIRCUMRADIUS * RING_REACH * spacing,
                hexagonRotation,
                CAP_CORNER_RADIUS * spacing,
            );
            context.lineWidth = Math.max(THINNEST_RING, RING_WIDTH * spacing);
            context.strokeStyle = nextScene.tokens.hoverRing;
            context.stroke();
            place();
        },
        show(cell) {
            if (cell !== ringedCell) {
                ringedCell = cell;
                place();
            }
        },
    };
}
