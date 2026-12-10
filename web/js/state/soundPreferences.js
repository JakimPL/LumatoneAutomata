// @ts-check

import { isInstrumentId } from "../audio/instruments.js";
import { readStoredValue, writeStoredValue } from "./storage.js";

/** @typedef {import("../audio/instruments.js").InstrumentId} InstrumentId */

/**
 * Keeps the chosen instrument between visits.
 * @typedef {Object} SoundPreferenceStore
 * @property {() => InstrumentId | null}
 *   load Returns the instrument of an earlier visit, or null when there is none, it left the catalog, or the browser
 *   keeps no storage.
 * @property {(instrument: InstrumentId) => void} save Remembers the instrument; it lasts for this visit only when storage is blocked.
 */

const STORAGE_KEY = "lumatone-automata.sound";
const SUBJECT = "Sound choices";

/**
 * Creates the store of the instrument choice on top of the browser's storage.
 * @param {() => Storage} openStorage Returns the storage; browsers that block storage throw a SecurityError here.
 * @returns {SoundPreferenceStore}
 */
export function createSoundPreferenceStore(openStorage) {
    return {
        load() {
            const stored = readStoredValue(openStorage, STORAGE_KEY);
            if (!stored.found || typeof stored.value !== "object" || stored.value === null) {
                return null;
            }
            const { instrument } = /** @type {Record<string, unknown>} */ (stored.value);
            return isInstrumentId(instrument) ? instrument : null;
        },
        save(instrument) {
            writeStoredValue(openStorage, STORAGE_KEY, { instrument }, SUBJECT);
        },
    };
}
