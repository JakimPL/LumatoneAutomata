import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    countLitNeighbors,
    createRandomCells,
    listLitCells,
    staysDark,
    stepCells,
} from "../../../web/js/automaton/grid.js";
import { parseRule } from "../../../web/js/automaton/rules.js";
import { SMALL_FIELD, SMALL_FIELD_CENTER } from "../fixtures.js";

/**
 * @param {number[]} litCells
 * @returns {Uint8Array}
 */
function lightCells(litCells) {
    const cells = new Uint8Array(SMALL_FIELD.cells.length);
    litCells.forEach((index) => {
        cells[index] = 1;
    });
    return cells;
}

describe("countLitNeighbors", () => {
    it("counts the lit keys around a key", () => {
        const [first, second] = SMALL_FIELD.neighbors[SMALL_FIELD_CENTER];
        const cells = lightCells([first, second, SMALL_FIELD_CENTER]);
        assert.equal(countLitNeighbors(cells, SMALL_FIELD.neighbors, SMALL_FIELD_CENTER), 2);
    });
});

describe("stepCells", () => {
    it("applies the rule to every key at once", () => {
        const cells = lightCells([SMALL_FIELD_CENTER]);
        const next = stepCells(cells, SMALL_FIELD.neighbors, parseRule("0;1"));
        const expected = [SMALL_FIELD_CENTER, ...SMALL_FIELD.neighbors[SMALL_FIELD_CENTER]].sort((first, second) => first - second);
        assert.deepEqual(listLitCells(next), expected);
    });

    it("leaves the given generation unchanged", () => {
        const cells = lightCells([SMALL_FIELD_CENTER]);
        stepCells(cells, SMALL_FIELD.neighbors, parseRule(";1"));
        assert.deepEqual(listLitCells(cells), [SMALL_FIELD_CENTER]);
    });
});

describe("staysDark", () => {
    const darkCells = lightCells([]);

    it("holds for a dark board under a rule that lights nothing from darkness", () => {
        assert.equal(staysDark(darkCells, parseRule("3,4;2")), true);
    });

    it("fails for a rule that lights keys with no lit neighbors", () => {
        assert.equal(staysDark(darkCells, parseRule("3,4;0,2")), false);
    });

    it("fails while any key is lit", () => {
        assert.equal(staysDark(lightCells([0]), parseRule(";")), false);
    });
});

describe("createRandomCells", () => {
    it("lights the requested share of the keys", () => {
        let seed = 1;
        const random = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        const cells = createRandomCells(40, 0.25, random);
        assert.equal(listLitCells(cells).length, 10);
    });
});
