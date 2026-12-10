import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { placeDropDown } from "../../../../web/js/view/midi/dropDownPlacement.js";

const PANEL = { width: 320, height: 300 };
const VIEWPORT = { width: 1400, height: 800 };

/**
 * @param {{ left: number, top: number }} position
 * @param {{ width: number, height: number }} viewport
 * @returns {boolean} Whether the panel lies inside the viewport.
 */
function staysInside(position, viewport) {
    return (
        position.left >= 0 &&
        position.top >= 0 &&
        position.left + PANEL.width <= viewport.width &&
        position.top + PANEL.height <= viewport.height
    );
}

describe("placeDropDown", () => {
    it("hangs the panel under the control with their right edges in line", () => {
        const anchor = { left: 1200, top: 40, right: 1300, bottom: 120 };
        const position = placeDropDown(anchor, PANEL, VIEWPORT);
        assert.equal(position.left + PANEL.width, anchor.right);
        assert.ok(position.top > anchor.bottom);
    });

    it("keeps the panel inside the left edge of the viewport", () => {
        const position = placeDropDown({ left: 20, top: 40, right: 120, bottom: 120 }, PANEL, VIEWPORT);
        assert.ok(staysInside(position, VIEWPORT));
    });

    it("keeps the panel inside the right edge of the viewport", () => {
        const position = placeDropDown({ left: 1350, top: 40, right: 1450, bottom: 120 }, PANEL, VIEWPORT);
        assert.ok(staysInside(position, VIEWPORT));
    });

    it("rises above the control when the space under it is too short", () => {
        const anchor = { left: 1200, top: 660, right: 1300, bottom: 740 };
        const position = placeDropDown(anchor, PANEL, VIEWPORT);
        assert.ok(position.top + PANEL.height < anchor.top);
        assert.ok(staysInside(position, VIEWPORT));
    });

    it("stays inside the viewport when neither side of the control has room", () => {
        const viewport = { width: 1400, height: 420 };
        const position = placeDropDown({ left: 1200, top: 180, right: 1300, bottom: 260 }, PANEL, viewport);
        assert.ok(staysInside(position, viewport));
    });
});
