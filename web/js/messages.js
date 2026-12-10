// @ts-check

export const MESSAGES = Object.freeze({
    "case.label": "Lumatone keyboard running a cellular automaton",
    "keybed.label": "Keyboard. Drag across keys to light them and hear their notes. Drag with the right mouse button to turn them off.",
    "panel.title": "Lumatone Automata",

    "readout.generation": "Gen",
    "readout.lit": "Lit",
    "readout.key": "Key",
    "readout.sound": "Sound",
    "readout.sound.piano": "Piano",
    "readout.sound.synth": "Synth",
    "readout.sound.midi": "MIDI",
    "readout.sound.withMidi": "{source}+MIDI",
    "readout.empty": "–",

    "controls.stepBack.legend": "Back",
    "controls.stepBack.label": "Go back one generation (Left arrow)",
    "controls.stepSilently.legend": "Next",
    "controls.stepSilently.label": "Advance one generation silently (Right arrow)",
    "controls.play.legend": "Play",
    "controls.play.label": "Play the lit keys. Each further press advances one generation and plays it (Space)",
    "controls.toggleAutoplay.legend": "Auto",
    "controls.toggleAutoplay.label": "Start or stop automatic playing (P)",
    "controls.slower.label": "Slower (minus key)",
    "controls.faster.label": "Faster (plus key)",
    "controls.tempo.unit": "BPM",
    "controls.tempo.label": "Tempo in beats per minute. Type a number and press Enter (T)",
    "controls.tempo.announcement": "{tempo} BPM",
    "controls.randomize.legend": "Random",
    "controls.randomize.label": "Light keys at random (R)",
    "controls.clear.legend": "Clear",
    "controls.clear.label": "Turn all keys off (Backspace)",
    "controls.copyKeys.legend": "Keys",
    "controls.copyKeys.label": "Copy the lit keys (Enter)",
    "controls.copySetup.legend": "Setup",
    "controls.copySetup.label": "Copy the full setup as JSON (C)",
    "controls.openSettings.label": "Settings (S)",

    "toast.keysCopied": "Copied {count} lit keys",
    "toast.setupCopied": "Setup copied",
    "toast.nothingLit": "Light a few keys first, or press Random",

    "copy.dialog.title": "Copy this text",
    "copy.dialog.note": "The browser blocked the clipboard. Select the text below and copy it yourself.",
    "copy.dialog.close": "Done",

    "settings.title": "Settings",
    "settings.close": "Close settings",
    "settings.done": "Done",
    "settings.reset": "Reset to defaults",
    "settings.advanced.title": "Advanced settings",
    "settings.advanced.heading": "Advanced",
    "settings.rule.label": "Rule",
    "settings.rule.code": "Rule as text",
    "settings.rule.neighbors": "Lit neighbors",
    "settings.rule.surviveRow": "Lit key stays lit",
    "settings.rule.bornRow": "Dark key lights up",
    "settings.rule.survive": "A lit key stays lit next to {neighbors}.",
    "settings.rule.surviveNever": "A lit key always goes dark.",
    "settings.rule.born": "A dark key lights up next to {neighbors}.",
    "settings.rule.bornNever": "A dark key stays dark.",
    "settings.rule.neighbors.one": "1 lit key",
    "settings.rule.neighbors.many": "{counts} lit keys",
    "settings.rule.case.surviveOn": "A lit key next to {neighbors} stays lit.",
    "settings.rule.case.surviveOff": "A lit key next to {neighbors} goes dark.",
    "settings.rule.case.bornOn": "A dark key next to {neighbors} lights up.",
    "settings.rule.case.bornOff": "A dark key next to {neighbors} stays dark.",
    "settings.rule.invalid": "Write the counts as numbers from 0 to 6, like 3,4;2 or 2-4;1.",
    "settings.rule.listSeparator": ", ",
    "settings.rule.listFinalSeparator": " or ",
    "settings.intervals.label": "Scale steps",
    "settings.intervals.note": "Semitones between neighboring notes of the scale, repeated up the keyboard.",
    "settings.intervals.invalid": "Write whole numbers from 1 to 12 separated by commas, like 2,2,3,2,3.",
    "settings.mapping.label": "Note mapping",
    "settings.mapping.column": "Along a row",
    "settings.mapping.row": "Row to row",
    "settings.mapping.range": "Scale steps between neighboring keys. Notes run from {lowest} to {highest}.",
    "settings.mapping.silent": "Scale steps between neighboring keys. {count} keys fall outside the playable range and stay silent.",
    "settings.mapping.invalid": "Use whole numbers from -12 to 12.",
    "settings.density.label": "Random fill",
    "settings.density.value": "{percent}% · {count} keys",
    "settings.density.note": "Share of the keys the Random button lights.",
    "settings.arpeggio.label": "Arpeggio",
    "settings.arpeggio.value": "{amount}",
    "settings.midi.label": "MIDI output",
    "settings.midi.connect": "Find MIDI devices",
    "settings.midi.reconnect": "Reconnect",
    "settings.midi.reconnectHint": "Use after plugging the device back in.",
    "settings.midi.port": "Port",
    "settings.midi.portNone": "Off",
    "settings.midi.channel": "Channel",
    "settings.midi.channelValue": "{channel}",
    "settings.midi.builtIn": "Also play the built-in sound",
    "settings.midi.oneNote": "One note at a time (for mono synths)",
    "settings.midi.oneNoteNeedsArpeggio": "With Arpeggio at 0 only the last note of each chord sounds. Set Arpeggio above 0.",
    "settings.midi.idle": "Send the notes to a synthesizer, a software instrument or a DAW.",
    "settings.midi.pending": "Waiting for MIDI access. Allow it in the browser's prompt; the page only sends notes to your devices.",
    "settings.midi.insecure": "MIDI works only on secure pages. Open the page over https, or on this computer at localhost.",
    "settings.midi.unsupported": "This browser has no MIDI. Open the page in Chrome, Edge or Firefox.",
    "settings.midi.denied": "The browser refused MIDI access. Allow MIDI for this page in the site settings, then try again.",
    "settings.midi.noPorts": "No MIDI outputs found. Connect a device, or create a virtual port: loopMIDI on Windows, the IAC Driver on macOS.",
    "settings.midi.ready": "To reach a DAW, pick a virtual port: loopMIDI on Windows, the IAC Driver on macOS, Midi Through on Linux.",
    "settings.midi.missing": "{name} is not connected. Notes go out again once it returns.",
    "settings.midi.unavailable": "{name} is busy or stopped answering. Close the program that uses it, then choose the port again.",
    "settings.arpeggio.note": "0 plays the lit keys together. Higher values spread them from left to right, and 1 fills the whole beat.",
});

/** @typedef {keyof typeof MESSAGES} MessageKey */

/**
 * Returns the text of a message with its placeholders filled in.
 * @param {MessageKey} key
 * @param {Record<string, string | number>} values
 * @returns {string}
 */
export function formatMessage(key, values) {
    return MESSAGES[key].replace(/\{(\w+)\}/g, (placeholder, name) =>
        name in values ? String(values[name]) : placeholder,
    );
}

/**
 * Returns the text of a message that has no placeholders.
 * @param {MessageKey} key
 * @returns {string}
 */
export function getMessage(key) {
    return MESSAGES[key];
}
