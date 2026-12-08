// @ts-check

import { getDrawingContext } from "./dom.js";
import { paintLight } from "./keybedPainters.js";
import { boundsOf, clipToRects, joinRects } from "./pixelRegion.js";

/** @typedef {import("./keybedScene.js").KeybedScene} KeybedScene */
/** @typedef {import("./pixelRegion.js").PixelRect} PixelRect */

/**
 * A picture of the lit keys that repaints only where keys have changed.
 * @typedef {Object} LightPicture
 * @property {HTMLCanvasElement} canvas
 * @property {(scene: KeybedScene) => void} setScene Adopts a new key size and placement and empties the picture.
 * @property {() => void} forget Marks the whole picture for repainting, for when the looks of keys change.
 * @property {() => Uint8Array | null} getCells The cells the picture shows, once it has been painted.
 * @property {(cells: Uint8Array, looks: Uint8Array, labels: string[]) => void} show
 *   Repaints the areas around the keys that differ from the cells the picture shows.
 */

/**
 * @param {HTMLCanvasElement} canvas
 * @returns {LightPicture}
 */
export function createLightPicture(canvas) {
    const context = getDrawingContext(canvas);
    /** @type {KeybedScene | null} */
    let scene = null;
    /** @type {Uint8Array | null} */
    let paintedCells = null;

    /**
     * @param {KeybedScene} currentScene
     * @param {Uint8Array} cells
     * @returns {PixelRect[]}
     */
    function findChangedAreas(currentScene, cells) {
        if (paintedCells === null) {
            return [{ left: 0, top: 0, right: currentScene.width, bottom: currentScene.height }];
        }
        /** @type {PixelRect[]} */
        const changedRects = [];
        for (let index = 0; index < cells.length; index += 1) {
            if (cells[index] !== paintedCells[index]) {
                changedRects.push(currentScene.glowRects[index]);
            }
        }
        return joinRects(changedRects, []);
    }

    return {
        canvas,
        setScene(nextScene) {
            scene = nextScene;
            canvas.width = nextScene.width;
            canvas.height = nextScene.height;
            paintedCells = null;
        },
        forget() {
            paintedCells = null;
        },
        getCells: () => paintedCells,
        show(cells, looks, labels) {
            if (scene === null) {
                return;
            }
            const areas = findChangedAreas(scene, cells);
            if (areas.length === 0) {
                return;
            }
            context.save();
            clipToRects(context, areas);
            context.clearRect(0, 0, scene.width, scene.height);
            paintLight(context, scene, cells, looks, labels, boundsOf(areas));
            context.restore();
            paintedCells = cells.slice();
        },
    };
}
