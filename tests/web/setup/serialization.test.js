import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatLitKeys, formatSetup } from "../../../web/js/setup/serialization.js";
import { LUMATONE_FIELD, SMALL_FIELD, SMALL_FIELD_CENTER, SMALL_FIELD_DEFINITION } from "../fixtures.js";

const SETTINGS = { rule: "3,4;2", intervals: [2, 2, 3], coefficients: /** @type {[number, number]} */ ([1, -1]), randomDensity: 0.1, tempo: 90, arpeggio: 0 };

/**
 * @returns {Uint8Array}
 */
function lightFirstAndCenter() {
    const cells = new Uint8Array(SMALL_FIELD.cells.length);
    cells[0] = 1;
    cells[SMALL_FIELD_CENTER] = 1;
    return cells;
}

describe("formatLitKeys", () => {
    it("writes the lit keys as a Python list of row and column pairs", () => {
        assert.equal(formatLitKeys(SMALL_FIELD, lightFirstAndCenter()), "[(0, 0), (1, 1)]");
    });
});

describe("formatSetup", () => {
    it("carries the rows and columns of a rhombus", () => {
        const setup = JSON.parse(formatSetup(SMALL_FIELD_DEFINITION, SMALL_FIELD, SETTINGS, lightFirstAndCenter()));
        assert.equal(setup.rows, 3);
        assert.equal(setup.columns, 3);
        assert.deepEqual(setup.notes, [[0, 0], [1, 1]]);
        assert.equal(setup.rule, SETTINGS.rule);
    });

    it("leaves the shape out for the Lumatone", () => {
        const cells = new Uint8Array(LUMATONE_FIELD.cells.length);
        const setup = JSON.parse(formatSetup({ type: "lumatone", coefficients: [1, -2] }, LUMATONE_FIELD, SETTINGS, cells));
        assert.equal("rows" in setup, false);
        assert.deepEqual(setup.notes, []);
    });
});
