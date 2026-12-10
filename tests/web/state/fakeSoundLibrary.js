/** @typedef {import("../../../web/js/audio/instruments.js").InstrumentId} InstrumentId */
/** @typedef {import("../../../web/js/audio/soundLibrary.js").Sound} Sound */
/** @typedef {import("../../../web/js/audio/soundLibrary.js").SoundLibrary} SoundLibrary */

/**
 * A sound library whose loads the test finishes or fails by hand.
 * @typedef {Object} ManualSoundLibrary
 * @property {SoundLibrary} library
 * @property {(id: InstrumentId) => Promise<void>} finish Delivers the instrument's sound and lets the waiting code run.
 * @property {(id: InstrumentId, error: Error) => Promise<void>} fail Fails the instrument's load and lets the waiting code run.
 * @property {InstrumentId[]} requested Every instrument asked for, in order.
 */

/**
 * @param {InstrumentId} id
 * @returns {Sound} A sound that tells which instrument it belongs to.
 */
export function createTaggedSound(id) {
    return { kind: "samples", samples: { notes: [], cents: [], buffers: [], leadIns: [], gain: id.length }, space: 0 };
}

/**
 * @returns {Promise<void>} Resolves once the promise callbacks queued so far have run.
 */
function settle() {
    return new Promise((resolve) => setImmediate(resolve));
}

/**
 * @returns {ManualSoundLibrary}
 */
export function createManualSoundLibrary() {
    /** @type {Map<InstrumentId, { resolve: (sound: Sound) => void, reject: (error: Error) => void }>} */
    const pending = new Map();
    /** @type {InstrumentId[]} */
    const requested = [];
    return {
        requested,
        library: {
            load(instrument) {
                requested.push(instrument.id);
                return new Promise((resolve, reject) => pending.set(instrument.id, { resolve, reject }));
            },
        },
        async finish(id) {
            pending.get(id)?.resolve(createTaggedSound(id));
            pending.delete(id);
            await settle();
        },
        async fail(id, error) {
            pending.get(id)?.reject(error);
            pending.delete(id);
            await settle();
        },
    };
}
