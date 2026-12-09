// @ts-check

import { getNoteName, getPitchClass, isPlayableNote } from "../music/noteNames.js";
import { parseHexColor } from "./color.js";
import { createFader } from "./crossfade.js";
import { getDrawingContext } from "./dom.js";
import { createFlashLayer } from "./flashLayer.js";
import { createHoverRing } from "./hoverRing.js";
import { SILENT_LOOK, readKeybedTokens } from "./keySprites.js";
import { paintBase } from "./keybedPainters.js";
import { createKeybedScene } from "./keybedScene.js";
import { createLightPicture } from "./lightPicture.js";

/** @typedef {import("../config/loader.js").NoteLabelMode} NoteLabelMode */
/** @typedef {import("../keyfield/keyfield.js").KeyField} KeyField */
/** @typedef {import("../state/appState.js").PlayedChord} PlayedChord */
/** @typedef {import("./keybedScene.js").KeybedScene} KeybedScene */
/** @typedef {import("./projection.js").Projection} Projection */

/**
 * @typedef {Object} KeybedRenderer
 * @property {(projection: Projection) => void} setProjection Adopts a new key size and placement.
 * @property {(cells: Uint8Array, noteValues: Int16Array, hoveredCell: number | null) => void} show
 * @property {(chord: PlayedChord) => void} flashKeys
 *   Makes each key of the chord burst white once its delay has passed, counted from the start of the chord.
 */

const FADE_MILLISECONDS = 120;
const LAYER_CLASS = "keybed__layer";
const LIGHT_CLASS = "keybed__light";
const FLASHES_CLASS = "keybed__flashes";
const RING_CLASS = "keybed__ring";

/**
 * @param {HTMLElement} parent
 * @param {string} className
 * @returns {HTMLCanvasElement}
 */
function addCanvas(parent, className) {
    const canvas = document.createElement("canvas");
    canvas.className = className;
    canvas.setAttribute("aria-hidden", "true");
    parent.append(canvas);
    return canvas;
}

/**
 * @param {HTMLElement} parent
 * @param {string} className
 * @returns {HTMLDivElement}
 */
function addGroup(parent, className) {
    const group = document.createElement("div");
    group.className = className;
    group.setAttribute("aria-hidden", "true");
    parent.append(group);
    return group;
}

/**
 * @param {Uint8Array} first
 * @param {Uint8Array} second
 * @returns {boolean}
 */
function sameCells(first, second) {
    return first.every((value, index) => value === second[index]);
}

/**
 * Creates the painter of the keybed. The keybed is a stack of pictures: the
 * instrument at rest, the lit keys, the bursts of sounding keys and the ring
 * under the pointer. Each is repainted only where and when it changes, and
 * the browser's compositor runs the fades and bursts.
 * @param {Object} options
 * @param {HTMLElement} options.container Element the pictures are stacked in.
 * @param {KeyField} options.keyField
 * @param {string[]} options.pitchClassColors
 * @param {number} options.standbyBrightness
 * @param {NoteLabelMode} options.noteLabels
 * @returns {KeybedRenderer}
 */
export function createKeybedRenderer({ container, keyField, pitchClassColors, standbyBrightness, noteLabels }) {
    const cellCount = keyField.cells.length;
    const baseCanvas = addCanvas(container, LAYER_CLASS);
    const lightGroup = addGroup(container, LIGHT_CLASS);
    const origin = createLightPicture(addCanvas(lightGroup, LAYER_CLASS));
    const target = createLightPicture(addCanvas(lightGroup, LAYER_CLASS));
    const fader = createFader(origin.canvas, target.canvas);
    const flashLayer = createFlashLayer(addGroup(container, FLASHES_CLASS), cellCount);
    const hoverRing = createHoverRing(addCanvas(container, RING_CLASS));

    const baseContext = getDrawingContext(baseCanvas);
    const tokens = readKeybedTokens(container);
    const palette = pitchClassColors.map(parseHexColor);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const looks = new Uint8Array(cellCount);
    /** @type {string[]} */
    let labels = [];
    /** @type {KeybedScene | null} */
    let scene = null;
    /** @type {Uint8Array} */
    let cells = new Uint8Array(cellCount);
    /** @type {Int16Array | null} */
    let shownNoteValues = null;

    /**
     * Brings the lit picture up to date. The origin picture first takes over
     * what is on screen, then the target picture changes and fades in. A
     * change that arrives during a fade joins it.
     * @returns {void}
     */
    function showLight() {
        const shownCells = target.getCells();
        if (shownCells === null) {
            target.show(cells, looks, labels);
            fader.fade(0);
            return;
        }
        if (sameCells(shownCells, cells)) {
            return;
        }
        if (fader.isFading()) {
            target.show(cells, looks, labels);
            return;
        }
        const fadeMilliseconds = reducedMotion.matches ? 0 : FADE_MILLISECONDS;
        if (fadeMilliseconds > 0) {
            origin.show(shownCells, looks, labels);
        }
        target.show(cells, looks, labels);
        fader.fade(fadeMilliseconds);
    }

    /**
     * @param {Int16Array} noteValues
     * @returns {void}
     */
    function adoptNoteValues(noteValues) {
        shownNoteValues = noteValues;
        labels = Array.from(noteValues, (note) => (isPlayableNote(note) ? getNoteName(note) : ""));
        noteValues.forEach((note, index) => {
            looks[index] = isPlayableNote(note) ? getPitchClass(note) : SILENT_LOOK;
        });
        origin.forget();
        target.forget();
        if (scene !== null) {
            paintBase(baseContext, scene, looks, labels);
        }
    }

    return {
        setProjection(projection) {
            scene = createKeybedScene({ projection, palette, standbyBrightness, tokens, noteLabels });
            baseCanvas.width = scene.width;
            baseCanvas.height = scene.height;
            origin.setScene(scene);
            target.setScene(scene);
            flashLayer.setScene(scene);
            hoverRing.setScene(scene);
            paintBase(baseContext, scene, looks, labels);
            showLight();
        },
        show(nextCells, noteValues, hoveredCell) {
            cells = nextCells;
            if (noteValues !== shownNoteValues) {
                adoptNoteValues(noteValues);
            }
            if (scene !== null) {
                showLight();
            }
            hoverRing.show(hoveredCell);
        },
        flashKeys: flashLayer.schedule,
    };
}
