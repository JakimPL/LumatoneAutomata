// @ts-check

/** @typedef {import("./engine.js").Strike} Strike */

/**
 * A MIDI output port the browser offers.
 * @typedef {Object} MidiPort
 * @property {string} id
 * @property {string} name
 */

/**
 * Where access to MIDI devices stands.
 * - "idle": not asked for yet.
 * - "pending": the browser is asking the person.
 * - "ready": the ports are listed.
 * - "denied": the person or the browser refused.
 * - "unsupported": the browser has no Web MIDI.
 * @typedef {"idle" | "pending" | "ready" | "denied" | "unsupported"} MidiStatus
 */

/**
 * @typedef {Object} MidiOutput
 * @property {() => Promise<void>} connect Asks the browser for MIDI access and lists the output ports.
 * @property {(portId: string | null) => void} select Sends notes to the given port from now on, or to none.
 * @property {(channel: number) => void} setChannel Sends on the given channel, from 0 to 15.
 * @property {(enabled: boolean) => void} setOneNoteAtATime
 *   Ends every note as the next one starts, for monophonic and duophonic synthesizers, which would
 *   otherwise keep sounding only the lowest or the last of the held notes.
 * @property {(strikes: Strike[], leadSeconds: number, velocity: number) => number}
 *   playChord Schedules a chord to start the given time from now and returns the seconds until it starts.
 *   Notes of the previous chord end in the order they were struck as the new chord unfolds.
 * @property {(delaySeconds: number) => void} releaseAll Ends every held note the given time from now.
 * @property {() => boolean} isActive Tells whether a port is selected and open.
 */

const NOTE_ON = 0x90;
const NOTE_OFF = 0x80;
const CONTROL_CHANGE = 0xb0;
const ALL_NOTES_OFF = 123;
const CHANNEL_COUNT = 16;
const MILLISECONDS_PER_SECOND = 1000;
const SCHEDULING_DELAY_SECONDS = 0.01;
const RETRIGGER_GAP_MILLISECONDS = 1;
const HIGHEST_MIDI_VALUE = 127;

/**
 * Sends the automaton's notes to a MIDI port, such as a hardware synthesizer,
 * a software instrument or a virtual cable into a DAW. Notes are timestamped,
 * so the rhythm stays even however busy the page is.
 * @param {Object} callbacks
 * @param {(status: MidiStatus, ports: MidiPort[]) => void} callbacks.onPortsChange
 *   Called whenever access changes or ports come and go.
 * @returns {MidiOutput}
 */
export function createMidiOutput({ onPortsChange }) {
    /** @type {MIDIAccess | null} */
    let access = null;
    /** @type {string | null} */
    let selectedId = null;
    let channel = 0;
    let oneNoteAtATime = false;
    /** @type {{ note: number, onTime: number, delayMilliseconds: number }[]} */
    let held = [];

    /**
     * @returns {MidiPort[]}
     */
    function listPorts() {
        if (access === null) {
            return [];
        }
        return Array.from(access.outputs.values(), (port) => ({ id: port.id, name: port.name ?? port.id }));
    }

    /**
     * @returns {MIDIOutput | null}
     */
    function currentPort() {
        if (access === null || selectedId === null) {
            return null;
        }
        const port = access.outputs.get(selectedId);
        return port !== undefined && port.state === "connected" ? port : null;
    }

    /**
     * Ends the held notes on the current port at once and silences anything left over.
     * @returns {void}
     */
    function silence() {
        const port = currentPort();
        if (port !== null) {
            held.forEach(({ note }) => port.send([NOTE_OFF | channel, note, 0]));
            port.send([CONTROL_CHANGE | channel, ALL_NOTES_OFF, 0]);
        }
        held = [];
    }

    return {
        async connect() {
            if (typeof navigator.requestMIDIAccess !== "function") {
                onPortsChange("unsupported", []);
                return;
            }
            if (access !== null) {
                onPortsChange("ready", listPorts());
                return;
            }
            onPortsChange("pending", []);
            try {
                access = await navigator.requestMIDIAccess({ sysex: false });
            } catch (error) {
                console.warn("MIDI access was refused.", error);
                onPortsChange("denied", []);
                return;
            }
            access.addEventListener("statechange", () => onPortsChange("ready", listPorts()));
            onPortsChange("ready", listPorts());
        },
        select(portId) {
            if (portId === selectedId) {
                return;
            }
            silence();
            selectedId = portId;
            const port = currentPort();
            if (port !== null) {
                void port.open();
            }
        },
        setChannel(nextChannel) {
            if (nextChannel === channel) {
                return;
            }
            silence();
            channel = Math.max(0, Math.min(CHANNEL_COUNT - 1, Math.round(nextChannel)));
        },
        setOneNoteAtATime(enabled) {
            if (enabled !== oneNoteAtATime) {
                silence();
                oneNoteAtATime = enabled;
            }
        },
        playChord(strikes, leadSeconds, velocity) {
            const startsInSeconds = leadSeconds + SCHEDULING_DELAY_SECONDS;
            const port = currentPort();
            if (port === null) {
                held = [];
                return startsInSeconds;
            }
            const chordTime = performance.now() + startsInSeconds * MILLISECONDS_PER_SECOND;
            const level = Math.max(1, Math.min(HIGHEST_MIDI_VALUE, Math.round(velocity)));

            if (oneNoteAtATime) {
                held.forEach(({ note, onTime }) =>
                    port.send([NOTE_OFF | channel, note, 0], Math.max(onTime, chordTime - RETRIGGER_GAP_MILLISECONDS)),
                );
                /** @type {{ note: number, onTime: number, delayMilliseconds: number } | null} */
                let previous = null;
                strikes.forEach(({ note, delaySeconds }) => {
                    const delayMilliseconds = delaySeconds * MILLISECONDS_PER_SECOND;
                    const onTime = chordTime + delayMilliseconds;
                    if (previous !== null) {
                        port.send(
                            [NOTE_OFF | channel, previous.note, 0],
                            Math.max(previous.onTime, onTime - RETRIGGER_GAP_MILLISECONDS),
                        );
                    }
                    port.send([NOTE_ON | channel, note, level], onTime);
                    previous = { note, onTime, delayMilliseconds };
                });
                held = previous === null ? [] : [previous];
                return startsInSeconds;
            }

            /** @type {Map<number, number>} */
            const nextOnTimes = new Map();
            strikes.forEach(({ note, delaySeconds }) => {
                const onTime = chordTime + delaySeconds * MILLISECONDS_PER_SECOND;
                nextOnTimes.set(note, Math.min(onTime, nextOnTimes.get(note) ?? onTime));
            });

            held.forEach(({ note, onTime, delayMilliseconds }) => {
                let offTime = Math.max(onTime, chordTime + delayMilliseconds);
                const retriggerTime = nextOnTimes.get(note);
                if (retriggerTime !== undefined) {
                    offTime = Math.max(onTime, Math.min(offTime, retriggerTime - RETRIGGER_GAP_MILLISECONDS));
                }
                port.send([NOTE_OFF | channel, note, 0], offTime);
            });

            /** @type {Map<number, { note: number, onTime: number, delayMilliseconds: number }>} */
            const struck = new Map();
            strikes.forEach(({ note, delaySeconds }) => {
                const delayMilliseconds = delaySeconds * MILLISECONDS_PER_SECOND;
                const onTime = chordTime + delayMilliseconds;
                const earlier = struck.get(note);
                if (earlier !== undefined) {
                    port.send([NOTE_OFF | channel, note, 0], Math.max(earlier.onTime, onTime - RETRIGGER_GAP_MILLISECONDS));
                }
                port.send([NOTE_ON | channel, note, level], onTime);
                struck.set(note, { note, onTime, delayMilliseconds });
            });
            held = [...struck.values()];
            return startsInSeconds;
        },
        releaseAll(delaySeconds) {
            const port = currentPort();
            if (port !== null) {
                const releaseTime = performance.now() + delaySeconds * MILLISECONDS_PER_SECOND;
                held.forEach(({ note, onTime }) =>
                    port.send([NOTE_OFF | channel, note, 0], Math.max(onTime, releaseTime)),
                );
            }
            held = [];
        },
        isActive() {
            return currentPort() !== null;
        },
    };
}
