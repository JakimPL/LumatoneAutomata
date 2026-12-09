// @ts-check

import { applyRule } from "./rules.js";

/** @typedef {import("./rules.js").Rule} Rule */

/**
 * @param {Uint8Array} cells One entry per key, 1 for lit.
 * @param {number[][]} neighbors Indexes of the adjacent keys of every key.
 * @param {number} index
 * @returns {number} How many keys next to the given key are lit.
 */
export function countLitNeighbors(cells, neighbors, index) {
    let litNeighborCount = 0;
    for (const neighbor of neighbors[index]) {
        litNeighborCount += cells[neighbor];
    }
    return litNeighborCount;
}

/**
 * Computes the next generation.
 * @param {Uint8Array} cells One entry per key, 1 for lit.
 * @param {number[][]} neighbors Indexes of the adjacent keys of every key.
 * @param {Rule} rule
 * @returns {Uint8Array}
 */
export function stepCells(cells, neighbors, rule) {
    const nextCells = new Uint8Array(cells.length);
    for (let index = 0; index < cells.length; index += 1) {
        const litNeighborCount = countLitNeighbors(cells, neighbors, index);
        nextCells[index] = applyRule(rule, cells[index] === 1, litNeighborCount) ? 1 : 0;
    }
    return nextCells;
}

/**
 * @param {Uint8Array} cells One entry per key, 1 for lit.
 * @param {Rule} rule
 * @returns {boolean} Whether every key is dark and the rule keeps them so in every later generation.
 */
export function staysDark(cells, rule) {
    return !cells.includes(1) && !rule.born.has(0);
}

/**
 * Lights a fixed share of the keys at random positions.
 * @param {number} cellCount
 * @param {number} density Share of keys to light, from 0 to 1.
 * @param {() => number} randomSource Returns numbers from 0 (inclusive) to 1 (exclusive).
 * @returns {Uint8Array}
 */
export function createRandomCells(cellCount, density, randomSource) {
    const cells = new Uint8Array(cellCount);
    cells.fill(1, 0, Math.round(density * cellCount));
    for (let index = cellCount - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(randomSource() * (index + 1));
        const held = cells[index];
        cells[index] = cells[swapIndex];
        cells[swapIndex] = held;
    }
    return cells;
}

/**
 * @param {Uint8Array} cells
 * @returns {number[]} Indexes of the lit keys, in ascending order.
 */
export function listLitCells(cells) {
    /** @type {number[]} */
    const litCells = [];
    cells.forEach((value, index) => {
        if (value === 1) {
            litCells.push(index);
        }
    });
    return litCells;
}
