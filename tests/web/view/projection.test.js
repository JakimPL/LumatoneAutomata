import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { findCellAt, fitSpacing, projectKeyField } from "../../../web/js/view/projection.js";
import { LUMATONE_FIELD } from "../fixtures.js";

for (const orientation of /** @type {const} */ (["horizontal", "vertical"])) {
    describe(`${orientation} projection`, () => {
        const projection = projectKeyField(LUMATONE_FIELD, orientation, 20);

        it("finds every key at its own center", () => {
            LUMATONE_FIELD.cells.forEach((cell, index) => {
                assert.equal(findCellAt(projection, projection.centersX[index], projection.centersY[index]), index);
            });
        });

        it("finds nothing far from the keys", () => {
            assert.equal(findCellAt(projection, -500, -500), null);
        });

        it("keeps every key inside the keybed", () => {
            projection.centersX.forEach((x) => assert.ok(x > 0 && x < projection.width));
            projection.centersY.forEach((y) => assert.ok(y > 0 && y < projection.height));
        });
    });
}

describe("fitSpacing", () => {
    it("makes the keybed fit the available area", () => {
        const spacing = fitSpacing(LUMATONE_FIELD, "horizontal", 900, 300, 100);
        const projection = projectKeyField(LUMATONE_FIELD, "horizontal", spacing);
        assert.ok(projection.width <= 900 && projection.height <= 300);
    });

    it("stops at the largest spacing", () => {
        assert.equal(fitSpacing(LUMATONE_FIELD, "horizontal", 100000, 100000, 50), 50);
    });
});
