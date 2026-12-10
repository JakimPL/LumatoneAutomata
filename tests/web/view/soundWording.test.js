import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { getMessage } from "../../../web/js/messages.js";
import { createMidiPreferenceStore } from "../../../web/js/state/midiPreferences.js";
import { describeSound, listSoundNames } from "../../../web/js/view/soundWording.js";
import { createMemoryStorage } from "../state/fakeStorage.js";
import { openMidiSession } from "../state/midiSession.js";

const SYNTHESIZER = { id: "synthesizer", name: "SL STUDIO MIDI 1" };

describe("Sending the notes to MIDI alone scenario", () => {
    const { store, actions } = openMidiSession(createMidiPreferenceStore(createMemoryStorage().openStorage));
    const readSound = () => describeSound(store.getState());

    it("names the built-in sound before a port is chosen", () => {
        assert.equal(readSound(), getMessage("readout.sound.synth"));
    });

    it("keeps naming the built-in sound while it plays next to MIDI", () => {
        actions.receivePorts("ready", { output: [SYNTHESIZER], input: [] });
        actions.selectPort("output", SYNTHESIZER.id);
        assert.equal(readSound(), getMessage("readout.sound.synth"));
    });

    it("names MIDI once the built-in sound is switched off", () => {
        actions.setBuiltInSound(false);
        assert.equal(readSound(), getMessage("readout.sound.midi"));
    });

    it("returns to the built-in sound when the port goes away", () => {
        actions.receivePorts("ready", { output: [], input: [] });
        assert.equal(readSound(), getMessage("readout.sound.synth"));
    });
});

describe("describeSound", () => {
    it("names the instrument once it plays", () => {
        const { store } = openMidiSession(createMidiPreferenceStore(createMemoryStorage().openStorage));
        store.setState({ sound: { ...store.getState().sound, heard: "harp" } });
        assert.equal(describeSound(store.getState()), getMessage("instrument.harp"));
    });
});

describe("listSoundNames", () => {
    it("covers every name the display shows", () => {
        const { store, actions } = openMidiSession(createMidiPreferenceStore(createMemoryStorage().openStorage));
        const shown = [describeSound(store.getState())];
        store.setState({ sound: { ...store.getState().sound, heard: "soft-pluck" } });
        shown.push(describeSound(store.getState()));
        actions.receivePorts("ready", { output: [SYNTHESIZER], input: [] });
        actions.selectPort("output", SYNTHESIZER.id);
        actions.setBuiltInSound(false);
        shown.push(describeSound(store.getState()));
        const names = listSoundNames();
        assert.ok(shown.every((name) => names.includes(name)));
    });
});
