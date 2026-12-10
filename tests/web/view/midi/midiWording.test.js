import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { formatMessage, getMessage } from "../../../../web/js/messages.js";
import { createMidiPreferenceStore } from "../../../../web/js/state/midiPreferences.js";
import { describeMidiNotice, listPortRows, readMidiLamp } from "../../../../web/js/view/midi/midiWording.js";
import { createMemoryStorage } from "../../state/fakeStorage.js";
import { openMidiSession } from "../../state/midiSession.js";

const THROUGH = { id: "through", name: "Midi Through Port-0" };
const SYNTHESIZER = { id: "synthesizer", name: "SL STUDIO MIDI 1" };

function openFirstVisit() {
    return openMidiSession(createMidiPreferenceStore(createMemoryStorage().openStorage));
}

describe("Sending notes to a synthesizer scenario", () => {
    const { store, actions } = openFirstVisit();
    const readMidi = () => store.getState().midi;

    it("offers the search for devices before access is asked for", () => {
        assert.deepEqual(describeMidiNotice(readMidi()), { text: "", offersSearch: true });
        assert.equal(readMidiLamp(readMidi()), "off");
    });

    it("tells that the browser is asking", () => {
        actions.receivePorts("pending", []);
        assert.deepEqual(describeMidiNotice(readMidi()), {
            text: getMessage("midi.notice.pending"),
            offersSearch: false,
        });
    });

    it("lists no port and every offered port once access is granted", () => {
        actions.receivePorts("ready", [THROUGH, SYNTHESIZER]);
        assert.equal(describeMidiNotice(readMidi()), null);
        assert.deepEqual(listPortRows(readMidi()), [
            { text: getMessage("midi.port.off"), portId: null, selectable: true, chosen: true, alert: false },
            { text: THROUGH.name, portId: THROUGH.id, selectable: true, chosen: false, alert: false },
            { text: SYNTHESIZER.name, portId: SYNTHESIZER.id, selectable: true, chosen: false, alert: false },
        ]);
    });

    it("marks the chosen port and lights the lamp", () => {
        actions.selectPort(SYNTHESIZER.id);
        const chosen = listPortRows(readMidi()).filter((row) => row.chosen);
        assert.deepEqual(
            chosen.map((row) => row.portId),
            [SYNTHESIZER.id],
        );
        assert.equal(readMidiLamp(readMidi()), "on");
    });

    it("keeps an unplugged port in the list as the choice that needs the person", () => {
        actions.receivePorts("ready", [THROUGH]);
        assert.deepEqual(listPortRows(readMidi()).at(-1), {
            text: formatMessage("midi.port.lost", { name: SYNTHESIZER.name }),
            portId: null,
            selectable: false,
            chosen: true,
            alert: true,
        });
        assert.equal(readMidiLamp(readMidi()), "alert");
    });

    it("returns to the port when it is plugged back in", () => {
        actions.receivePorts("ready", [THROUGH, SYNTHESIZER]);
        assert.equal(listPortRows(readMidi()).length, 3);
        assert.equal(readMidiLamp(readMidi()), "on");
    });

    it("marks a port that stopped taking notes as busy and leaves it open to another try", () => {
        actions.markPortUnavailable(SYNTHESIZER.id);
        assert.deepEqual(listPortRows(readMidi()).at(-1), {
            text: formatMessage("midi.port.busy", { name: SYNTHESIZER.name }),
            portId: SYNTHESIZER.id,
            selectable: true,
            chosen: true,
            alert: true,
        });
        assert.equal(readMidiLamp(readMidi()), "alert");
    });

    it("clears the choice when the person turns MIDI off", () => {
        actions.selectPort(null);
        const rows = listPortRows(readMidi());
        assert.deepEqual(
            rows.map((row) => [row.chosen, row.alert]),
            [
                [true, false],
                [false, false],
                [false, false],
            ],
        );
        assert.equal(readMidiLamp(readMidi()), "off");
    });
});

describe("describeMidiNotice", () => {
    it("offers another search after the person declined", () => {
        const { store, actions } = openFirstVisit();
        actions.receivePorts("denied", []);
        assert.deepEqual(describeMidiNotice(store.getState().midi), {
            text: getMessage("midi.notice.denied"),
            offersSearch: true,
        });
    });

    for (const status of /** @type {const} */ (["insecure", "unsupported"])) {
        it(`names what stands in the way on an ${status} page`, () => {
            const { store, actions } = openFirstVisit();
            actions.receivePorts(status, []);
            assert.deepEqual(describeMidiNotice(store.getState().midi), {
                text: getMessage(`midi.notice.${status}`),
                offersSearch: false,
            });
        });
    }
});

describe("listPortRows", () => {
    it("says so when the browser offers no ports", () => {
        const { store, actions } = openFirstVisit();
        actions.receivePorts("ready", []);
        assert.deepEqual(listPortRows(store.getState().midi), [
            { text: getMessage("midi.port.off"), portId: null, selectable: true, chosen: true, alert: false },
            { text: getMessage("midi.ports.none"), portId: null, selectable: false, chosen: false, alert: false },
        ]);
    });
});

describe("readMidiLamp", () => {
    for (const status of /** @type {const} */ (["denied", "insecure", "unsupported"])) {
        it(`asks for attention when access is ${status}`, () => {
            const { store, actions } = openFirstVisit();
            actions.receivePorts(status, []);
            assert.equal(readMidiLamp(store.getState().midi), "alert");
        });
    }

    it("stays dark while the browser is asking", () => {
        const { store, actions } = openFirstVisit();
        actions.receivePorts("pending", []);
        assert.equal(readMidiLamp(store.getState().midi), "off");
    });
});
