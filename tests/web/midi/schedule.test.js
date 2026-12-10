import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
    MIDI_CHANNEL_COUNT,
    planChord,
    planClickedNote,
    planRelease,
    planReset,
    planSilence,
    readStruckNote,
} from "../../../web/js/midi/schedule.js";
import { describeMessages, findSoundingNotes, readChannels, readVelocities } from "./midiTraffic.js";

const CHORD_TIME = 1000;
const VELOCITY = 80;

/** @typedef {import("../../../web/js/audio/engine.js").Strike} Strike */
/** @typedef {import("../../../web/js/midi/schedule.js").HeldNote} HeldNote */

/**
 * @param {HeldNote[]} held
 * @param {Strike[]} strikes
 * @param {boolean} oneNoteAtATime
 */
function planOnFirstChannel(held, strikes, oneNoteAtATime) {
    return planChord({ held, strikes, chordTime: CHORD_TIME, velocity: VELOCITY, channel: 0, oneNoteAtATime });
}

describe("planChord with notes that stay on together", () => {
    it("starts each note at its delay after the chord", () => {
        const plan = planOnFirstChannel([], [{ note: 60, delaySeconds: 0 }, { note: 64, delaySeconds: 0.25 }], false);
        assert.deepEqual(describeMessages(plan.messages), ["on 60 at 1000", "on 64 at 1250"]);
        assert.deepEqual(plan.held, [
            { note: 60, onTime: 1000, delayMilliseconds: 0 },
            { note: 64, onTime: 1250, delayMilliseconds: 250 },
        ]);
    });

    it("ends the notes of the previous chord in the order they were struck", () => {
        const held = [
            { note: 60, onTime: 0, delayMilliseconds: 0 },
            { note: 64, onTime: 250, delayMilliseconds: 250 },
        ];
        const plan = planOnFirstChannel(held, [{ note: 67, delaySeconds: 0 }, { note: 71, delaySeconds: 0.25 }], false);
        assert.deepEqual(describeMessages(plan.messages), [
            "off 60 at 1000",
            "on 67 at 1000",
            "off 64 at 1250",
            "on 71 at 1250",
        ]);
    });

    it("ends a held note struck again just before its new start", () => {
        const held = [{ note: 60, onTime: 250, delayMilliseconds: 250 }];
        const plan = planOnFirstChannel(held, [{ note: 60, delaySeconds: 0 }], false);
        assert.deepEqual(describeMessages(plan.messages), ["off 60 at 999", "on 60 at 1000"]);
    });

    it("plays a note twice within one chord", () => {
        const plan = planOnFirstChannel([], [{ note: 60, delaySeconds: 0 }, { note: 60, delaySeconds: 0.25 }], false);
        assert.deepEqual(describeMessages(plan.messages), ["on 60 at 1000", "off 60 at 1249", "on 60 at 1250"]);
        assert.deepEqual(plan.held, [{ note: 60, onTime: 1250, delayMilliseconds: 250 }]);
    });

    it("ends a held note after it has started", () => {
        const held = [{ note: 60, onTime: 1100, delayMilliseconds: 0 }];
        const plan = planOnFirstChannel(held, [{ note: 64, delaySeconds: 0 }], false);
        assert.deepEqual(describeMessages(plan.messages), ["on 64 at 1000", "off 60 at 1101"]);
    });
});

describe("planChord one note at a time", () => {
    it("ends each note as the next one starts", () => {
        const strikes = [
            { note: 60, delaySeconds: 0 },
            { note: 64, delaySeconds: 0.25 },
            { note: 67, delaySeconds: 0.5 },
        ];
        const plan = planOnFirstChannel([], strikes, true);
        assert.deepEqual(describeMessages(plan.messages), [
            "on 60 at 1000",
            "off 60 at 1249",
            "on 64 at 1250",
            "off 64 at 1499",
            "on 67 at 1500",
        ]);
        assert.deepEqual(plan.held, [{ note: 67, onTime: 1500, delayMilliseconds: 500 }]);
    });

    it("ends the last note of the previous chord before the chord starts", () => {
        const held = [{ note: 67, onTime: 500, delayMilliseconds: 500 }];
        const plan = planOnFirstChannel(held, [{ note: 60, delaySeconds: 0 }], true);
        assert.deepEqual(describeMessages(plan.messages), ["off 67 at 999", "on 60 at 1000"]);
    });
});

describe("planChord messages", () => {
    const strikes = [{ note: 60, delaySeconds: 0 }];

    it("go out on the chosen channel", () => {
        const plan = planChord({ held: [], strikes, chordTime: CHORD_TIME, velocity: VELOCITY, channel: 9, oneNoteAtATime: false });
        assert.deepEqual(readChannels(plan.messages), new Set([9]));
    });

    it("carry velocities within the range of a note-on", () => {
        const velocities = [500, -3, 63.6].flatMap((velocity) =>
            readVelocities(planChord({ held: [], strikes, chordTime: CHORD_TIME, velocity, channel: 0, oneNoteAtATime: false }).messages),
        );
        assert.deepEqual(velocities, [127, 1, 64]);
    });
});

/**
 * @param {HeldNote[]} held
 * @param {HeldNote | null} clicked
 * @param {number} note
 * @param {boolean} oneNoteAtATime
 */
function planClickOnFirstChannel(held, clicked, note, oneNoteAtATime) {
    return planClickedNote({ held, clicked, note, onTime: CHORD_TIME, velocity: VELOCITY, channel: 0, oneNoteAtATime });
}

describe("planClickedNote", () => {
    const chordNotes = [
        { note: 60, onTime: 500, delayMilliseconds: 0 },
        { note: 64, onTime: 500, delayMilliseconds: 0 },
    ];

    it("starts the note at the requested time and keeps it sounding", () => {
        const plan = planClickOnFirstChannel([], null, 60, false);
        assert.deepEqual(describeMessages(plan.messages), ["on 60 at 1000"]);
        assert.deepEqual(plan.clicked, { note: 60, onTime: 1000, delayMilliseconds: 0 });
    });

    it("ends the previous clicked note just before the new one", () => {
        const plan = planClickOnFirstChannel([], { note: 64, onTime: 500, delayMilliseconds: 0 }, 60, false);
        assert.deepEqual(describeMessages(plan.messages), ["off 64 at 999", "on 60 at 1000"]);
    });

    it("strikes a chord note of the same pitch afresh and leaves the others sounding", () => {
        const plan = planClickOnFirstChannel(chordNotes, null, 60, false);
        assert.deepEqual(describeMessages(plan.messages), ["off 60 at 999", "on 60 at 1000"]);
        assert.deepEqual(plan.held, [chordNotes[1]]);
    });

    it("ends every chord note one note at a time", () => {
        const plan = planClickOnFirstChannel(chordNotes, null, 67, true);
        assert.deepEqual(describeMessages(plan.messages), ["off 60 at 999", "off 64 at 999", "on 67 at 1000"]);
        assert.deepEqual(plan.held, []);
    });

    it("moves the start past a note of the same pitch that starts later", () => {
        const plan = planClickOnFirstChannel([], { note: 60, onTime: 1005, delayMilliseconds: 0 }, 60, false);
        assert.deepEqual(describeMessages(plan.messages), ["off 60 at 1006", "on 60 at 1007"]);
    });
});

describe("planRelease", () => {
    it("ends every held note at the release time, or just after a later start", () => {
        const held = [
            { note: 60, onTime: 500, delayMilliseconds: 0 },
            { note: 64, onTime: 1500, delayMilliseconds: 1000 },
        ];
        assert.deepEqual(describeMessages(planRelease(held, 1000, 0)), ["off 60 at 1000", "off 64 at 1501"]);
    });
});

describe("planSilence", () => {
    const held = [
        { note: 60, onTime: 900, delayMilliseconds: 0 },
        { note: 64, onTime: 1300, delayMilliseconds: 400 },
    ];

    it("follows the last start with an All Notes Off", () => {
        assert.deepEqual(describeMessages(planSilence(held, 1000, 0)), ["off 60 at 1000", "all off at 1301", "off 64 at 1301"]);
    });

    it("leaves no note on, notes still waiting to start included", () => {
        const starts = planChord({
            held: [],
            strikes: [{ note: 60, delaySeconds: 0 }, { note: 64, delaySeconds: 0.4 }],
            chordTime: 900,
            velocity: VELOCITY,
            channel: 0,
            oneNoteAtATime: false,
        });
        assert.deepEqual(findSoundingNotes([...starts.messages, ...planSilence(starts.held, 1000, 0)]), []);
    });

    it("silences an idle channel at once", () => {
        assert.deepEqual(describeMessages(planSilence([], 1000, 0)), ["all off at 1000"]);
    });
});

describe("planReset", () => {
    it("sends an All Notes Off on every channel", () => {
        const messages = planReset(1000);
        assert.equal(readChannels(messages).size, MIDI_CHANNEL_COUNT);
        assert.ok(describeMessages(messages).every((text) => text === "all off at 1000"));
    });
});

describe("readStruckNote", () => {
    it("reads the note of a note-on on any channel", () => {
        assert.equal(readStruckNote([0x90, 60, 100]), 60);
        assert.equal(readStruckNote([0x9f, 61, 1]), 61);
    });

    it("reads no note from a note-on of velocity 0, a note-off or another message", () => {
        assert.equal(readStruckNote([0x90, 60, 0]), null);
        assert.equal(readStruckNote([0x80, 60, 64]), null);
        assert.equal(readStruckNote([0xb0, 123, 0]), null);
        assert.equal(readStruckNote([0xf8]), null);
    });
});
