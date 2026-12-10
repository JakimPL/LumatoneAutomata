import assert from "node:assert/strict";
import { before, describe, it, mock } from "node:test";

import { createSoundPreferenceStore } from "../../../web/js/state/soundPreferences.js";
import { createMemoryStorage } from "./fakeStorage.js";

before(() => {
    mock.method(console, "warn", () => {});
});

/**
 * @param {string} text
 * @returns {import("../../../web/js/audio/instruments.js").InstrumentId | null}
 *   The instrument read back after the stored text was replaced with the given one.
 */
function loadStoredText(text) {
    const memory = createMemoryStorage();
    const preferences = createSoundPreferenceStore(memory.openStorage);
    preferences.save("harp");
    const [key] = memory.items.keys();
    memory.items.set(key, text);
    return preferences.load();
}

describe("createSoundPreferenceStore", () => {
    it("reads back the saved instrument", () => {
        const preferences = createSoundPreferenceStore(createMemoryStorage().openStorage);
        preferences.save("vibraphone");
        assert.equal(preferences.load(), "vibraphone");
    });

    it("finds nothing on a first visit", () => {
        assert.equal(createSoundPreferenceStore(createMemoryStorage().openStorage).load(), null);
    });

    it("forgets an instrument that left the catalog", () => {
        assert.equal(loadStoredText(JSON.stringify({ instrument: "theremin" })), null);
    });

    it("forgets a damaged value", () => {
        assert.equal(loadStoredText("{"), null);
        assert.equal(loadStoredText("7"), null);
    });

    it("keeps working when the browser blocks storage", () => {
        const memory = createMemoryStorage();
        memory.openFailure = new DOMException("Blocked", "SecurityError");
        const preferences = createSoundPreferenceStore(memory.openStorage);
        preferences.save("harp");
        assert.equal(preferences.load(), null);
    });
});
