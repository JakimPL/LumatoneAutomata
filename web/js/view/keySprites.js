// @ts-check

import { BLACK, WHITE, mixColors, parseHexColor, toCssColor } from "./color.js";
import { getDrawingContext } from "./dom.js";
import { traceRoundedHexagon } from "./hexagonPath.js";

/** @typedef {import("./color.js").RgbColor} RgbColor */

/**
 * Colors of the keybed that follow the page's theme.
 * @typedef {Object} KeybedTokens
 * @property {RgbColor} floor
 * @property {RgbColor} rimLight
 * @property {RgbColor} rimDark
 * @property {RgbColor} capHigh
 * @property {RgbColor} capLow
 * @property {RgbColor} capWall
 * @property {string} label
 * @property {string} hoverRing
 * @property {string} labelFont
 */

/**
 * Pre-drawn pictures of a key. Each list holds one picture per look: the
 * twelve pitch classes, then the silent look for keys whose note lies outside
 * the playable range. Sizes are in CSS pixels; every sprite is drawn centered
 * on its key.
 * @typedef {Object} KeySprites
 * @property {number} capSize
 * @property {number} glowSize
 * @property {HTMLCanvasElement[]} standby Dark key with a faint tint.
 * @property {HTMLCanvasElement[]} lit
 * @property {HTMLCanvasElement[]} glow Light a lit key casts around itself.
 * @property {HTMLCanvasElement} flash White burst shown when a key sounds.
 * @property {HTMLCanvasElement} silhouette Solid outline of a key, used to cut the light of neighbors away from it.
 */

export const CELL_CIRCUMRADIUS = 1 / Math.sqrt(3);
export const CAP_CIRCUMRADIUS = 0.87 / Math.sqrt(3);
export const CAP_LIFT = 0.035;
export const CAP_CORNER_RADIUS = 0.1;

const CAP_WALL_DROP = 0.085;
const CAP_SPRITE_SIZE = 1.36;
const GLOW_SPRITE_SIZE = 2.7;
const GLOW_RADIUS = 1.3;
const SILENT_SHADE = 0.2;
/** @type {RgbColor} */
const SILENT_LIGHT = [214, 220, 230];
const SOLID = toCssColor(BLACK, 1);

export const SILENT_LOOK = 12;

/**
 * Reads the keybed colors from the page's design tokens.
 * @param {HTMLElement} element
 * @returns {KeybedTokens}
 */
export function readKeybedTokens(element) {
    const style = getComputedStyle(element);
    /**
     * @param {string} name
     * @returns {string}
     */
    const read = (name) => style.getPropertyValue(name).trim();
    return {
        floor: parseHexColor(read("--keybed-floor")),
        rimLight: parseHexColor(read("--keybed-rim-light")),
        rimDark: parseHexColor(read("--keybed-rim-dark")),
        capHigh: parseHexColor(read("--keycap-high")),
        capLow: parseHexColor(read("--keycap-low")),
        capWall: parseHexColor(read("--keycap-wall")),
        label: read("--keycap-label"),
        hoverRing: read("--key-hover-ring"),
        labelFont: read("--font-legend"),
    };
}

/**
 * @param {number} size Side length in CSS pixels.
 * @param {number} pixelRatio
 * @param {(context: CanvasRenderingContext2D) => void} paint Draws around the origin.
 * @returns {HTMLCanvasElement}
 */
function createSprite(size, pixelRatio, paint) {
    const sprite = document.createElement("canvas");
    sprite.width = Math.ceil(size * pixelRatio);
    sprite.height = sprite.width;
    const context = getDrawingContext(sprite);
    context.scale(pixelRatio, pixelRatio);
    context.translate(size / 2, size / 2);
    paint(context);
    return sprite;
}

/**
 * Draws a keycap seen from above and slightly in front: a side wall below a
 * raised top face.
 * @param {CanvasRenderingContext2D} context
 * @param {number} spacing
 * @param {number} rotation
 * @param {string} wallColor
 * @param {string | CanvasGradient} faceFill
 * @param {string} rimColor
 * @returns {void}
 */
function paintCap(context, spacing, rotation, wallColor, faceFill, rimColor) {
    const radius = CAP_CIRCUMRADIUS * spacing;
    const cornerRadius = CAP_CORNER_RADIUS * spacing;
    traceRoundedHexagon(context, 0, CAP_WALL_DROP * spacing, radius, rotation, cornerRadius);
    context.fillStyle = wallColor;
    context.fill();
    traceRoundedHexagon(context, 0, -CAP_LIFT * spacing, radius, rotation, cornerRadius);
    context.fillStyle = faceFill;
    context.fill();
    context.lineWidth = Math.max(0.75, spacing * 0.02);
    context.strokeStyle = rimColor;
    context.stroke();
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {number} spacing
 * @param {RgbColor} high
 * @param {RgbColor} low
 * @returns {CanvasGradient}
 */
function createMatteFace(context, spacing, high, low) {
    const reach = CAP_CIRCUMRADIUS * spacing;
    const gradient = context.createLinearGradient(0, -reach, 0, reach);
    gradient.addColorStop(0, toCssColor(high, 1));
    gradient.addColorStop(1, toCssColor(low, 1));
    return gradient;
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {number} spacing
 * @param {RgbColor} color
 * @returns {CanvasGradient}
 */
function createLitFace(context, spacing, color) {
    const reach = CAP_CIRCUMRADIUS * spacing;
    const gradient = context.createRadialGradient(0, -reach * 0.16, 0, 0, -reach * 0.06, reach);
    gradient.addColorStop(0, toCssColor(mixColors(color, WHITE, 0.92), 1));
    gradient.addColorStop(0.36, toCssColor(mixColors(color, WHITE, 0.5), 1));
    gradient.addColorStop(0.8, toCssColor(color, 1));
    gradient.addColorStop(1, toCssColor(mixColors(color, BLACK, 0.08), 1));
    return gradient;
}

/**
 * Draws all key pictures for one key size and orientation.
 * @param {Object} options
 * @param {number} options.spacing
 * @param {number} options.rotation
 * @param {number} options.pixelRatio
 * @param {RgbColor[]} options.palette Lit color per pitch class.
 * @param {number} options.standbyBrightness
 * @param {KeybedTokens} options.tokens
 * @returns {KeySprites}
 */
export function createKeySprites({ spacing, rotation, pixelRatio, palette, standbyBrightness, tokens }) {
    const capSize = CAP_SPRITE_SIZE * spacing;
    const glowSize = GLOW_SPRITE_SIZE * spacing;

    /**
     * @param {RgbColor} tint
     * @param {number} amount
     * @returns {HTMLCanvasElement}
     */
    const createMatteCap = (tint, amount) =>
        createSprite(capSize, pixelRatio, (context) => {
            paintCap(
                context,
                spacing,
                rotation,
                toCssColor(mixColors(tokens.capWall, tint, amount), 1),
                createMatteFace(
                    context,
                    spacing,
                    mixColors(tokens.capHigh, tint, amount),
                    mixColors(tokens.capLow, tint, amount),
                ),
                toCssColor(WHITE, 0.7),
            );
        });

    const lights = [...palette, SILENT_LIGHT];

    return {
        capSize,
        glowSize,
        standby: [...palette.map((color) => createMatteCap(color, standbyBrightness)), createMatteCap(BLACK, SILENT_SHADE)],
        lit: lights.map((color) =>
            createSprite(capSize, pixelRatio, (context) => {
                paintCap(
                    context,
                    spacing,
                    rotation,
                    toCssColor(mixColors(color, BLACK, 0.26), 1),
                    createLitFace(context, spacing, color),
                    toCssColor(mixColors(color, WHITE, 0.7), 0.9),
                );
            }),
        ),
        glow: lights.map((color) =>
            createSprite(glowSize, pixelRatio, (context) => {
                const gradient = context.createRadialGradient(0, 0, 0, 0, 0, GLOW_RADIUS * spacing);
                gradient.addColorStop(0, toCssColor(color, 0.85));
                gradient.addColorStop(0.42, toCssColor(color, 0.5));
                gradient.addColorStop(0.7, toCssColor(color, 0.16));
                gradient.addColorStop(1, toCssColor(color, 0));
                context.fillStyle = gradient;
                context.fillRect(-glowSize / 2, -glowSize / 2, glowSize, glowSize);
            }),
        ),
        flash: createSprite(capSize, pixelRatio, (context) => {
            traceRoundedHexagon(
                context,
                0,
                -CAP_LIFT * spacing,
                CAP_CIRCUMRADIUS * spacing,
                rotation,
                CAP_CORNER_RADIUS * spacing,
            );
            context.fillStyle = toCssColor(WHITE, 1);
            context.fill();
        }),
        silhouette: createSprite(capSize, pixelRatio, (context) => {
            paintCap(context, spacing, rotation, SOLID, SOLID, SOLID);
        }),
    };
}
