import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { LUMATONE_FIELD, SMALL_FIELD, SMALL_FIELD_CENTER } from "../fixtures.js";

const LUMATONE_KEY_COUNT = 280;

describe("Lumatone key field", () => {
    it("has the instrument's keys", () => {
        assert.equal(LUMATONE_FIELD.cells.length, LUMATONE_KEY_COUNT);
    });

    it("joins keys in mutual pairs of at most six neighbors", () => {
        LUMATONE_FIELD.neighbors.forEach((adjacent, index) => {
            assert.ok(adjacent.length <= 6);
            adjacent.forEach((neighbor) => assert.ok(LUMATONE_FIELD.neighbors[neighbor].includes(index)));
        });
    });

    it("keeps neighboring keys one spacing apart", () => {
        LUMATONE_FIELD.neighbors.forEach((adjacent, index) => {
            adjacent.forEach((neighbor) => {
                const distance = Math.hypot(
                    LUMATONE_FIELD.positionsX[neighbor] - LUMATONE_FIELD.positionsX[index],
                    LUMATONE_FIELD.positionsY[neighbor] - LUMATONE_FIELD.positionsY[index],
                );
                assert.ok(Math.abs(distance - 1) < 1e-9);
            });
        });
    });
});

describe("Rhombus key field", () => {
    it("has one key per row and column", () => {
        assert.equal(SMALL_FIELD.cells.length, 9);
    });

    it("gives an inner key six neighbors", () => {
        assert.equal(SMALL_FIELD.neighbors[SMALL_FIELD_CENTER].length, 6);
    });
});
