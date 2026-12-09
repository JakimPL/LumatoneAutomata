import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createStore } from "../../../web/js/state/store.js";

describe("createStore", () => {
    it("merges changes and tells subscribers the state before and after", () => {
        const store = createStore({ first: 1, second: 2 });
        /** @type {[number, number][]} */
        const seen = [];
        store.subscribe((state, previousState) => seen.push([previousState.first, state.first]));
        store.setState({ first: 3 });
        assert.deepEqual(store.getState(), { first: 3, second: 2 });
        assert.deepEqual(seen, [[1, 3]]);
    });
});
