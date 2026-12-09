// @ts-check

import { MAXIMUM_NEIGHBOR_COUNT } from "../../automaton/rules.js";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const CORNER_COUNT = 6;
const KEY_DISTANCE = 10;
const KEY_COVERAGE = 0.84;
const FIRST_NEIGHBOR_ANGLE = -Math.PI / 3;
const OUTLINE_ALLOWANCE = 0.9;

const CIRCUMRADIUS = (KEY_DISTANCE / Math.sqrt(3)) * KEY_COVERAGE;
const HALF_WIDTH = KEY_DISTANCE + CIRCUMRADIUS * Math.cos(Math.PI / 6) + OUTLINE_ALLOWANCE;
const HALF_HEIGHT = KEY_DISTANCE * Math.sin(Math.PI / 3) + CIRCUMRADIUS + OUTLINE_ALLOWANCE;

/**
 * @param {number} centerX
 * @param {number} centerY
 * @returns {string} Corner coordinates of a key with a corner at the top.
 */
function listCorners(centerX, centerY) {
    /** @type {string[]} */
    const corners = [];
    for (let corner = 0; corner < CORNER_COUNT; corner += 1) {
        const angle = -Math.PI / 2 + (corner * Math.PI) / 3;
        const x = centerX + CIRCUMRADIUS * Math.cos(angle);
        const y = centerY + CIRCUMRADIUS * Math.sin(angle);
        corners.push(`${x.toFixed(2)},${y.toFixed(2)}`);
    }
    return corners.join(" ");
}

/**
 * @param {number} centerX
 * @param {number} centerY
 * @param {boolean} lit
 * @param {boolean} central
 * @returns {SVGPolygonElement}
 */
function createKey(centerX, centerY, lit, central) {
    const key = document.createElementNS(SVG_NAMESPACE, "polygon");
    key.setAttribute("points", listCorners(centerX, centerY));
    key.classList.add("rule-picture__key");
    key.classList.toggle("rule-picture__key--lit", lit);
    key.classList.toggle("rule-picture__key--central", central);
    return key;
}

/**
 * Draws one case of a rule: a key in the middle of its six neighbors. The lit
 * neighbors fill in clockwise from the upper right, so the pictures for 0 to 6
 * read like a gauge.
 * @param {number} litNeighborCount
 * @param {boolean} centerLit Whether the middle key is lit.
 * @returns {SVGSVGElement}
 */
export function createRulePicture(litNeighborCount, centerLit) {
    const picture = document.createElementNS(SVG_NAMESPACE, "svg");
    picture.setAttribute("viewBox", `${-HALF_WIDTH} ${-HALF_HEIGHT} ${2 * HALF_WIDTH} ${2 * HALF_HEIGHT}`);
    picture.setAttribute("aria-hidden", "true");
    picture.classList.add("rule-picture");
    for (let neighbor = 0; neighbor < MAXIMUM_NEIGHBOR_COUNT; neighbor += 1) {
        const angle = FIRST_NEIGHBOR_ANGLE + (neighbor * Math.PI) / 3;
        picture.append(
            createKey(
                KEY_DISTANCE * Math.cos(angle),
                KEY_DISTANCE * Math.sin(angle),
                neighbor < litNeighborCount,
                false,
            ),
        );
    }
    picture.append(createKey(0, 0, centerLit, true));
    return picture;
}
