"""Sends the automaton's chords to a MIDI port: a hardware synthesizer, a
software instrument, or a virtual cable into a DAW.

Regular ports go through ``pygame.midi`` (PortMidi), which ships with
pygame-ce and works on Linux, macOS and Windows. A virtual port, which the
program creates itself so other programs can connect to it, needs
``python-rtmidi`` and works on Linux and macOS only. On Windows, create a
loopback port with loopMIDI or Windows MIDI Services and pick it by name.
"""

from typing import List, Optional, Protocol, Sequence

LOWEST_NOTE = 0
HIGHEST_NOTE = 127
CHANNEL_COUNT = 16
DEFAULT_VIRTUAL_PORT_NAME = "Lumatone Automata"


class MidiPortError(RuntimeError):
    """Raised when the requested MIDI port cannot be found or opened."""


class _Sink(Protocol):
    def note_on(self, note: int, velocity: int, channel: int) -> None: ...

    def note_off(self, note: int, channel: int) -> None: ...

    def close(self) -> None: ...


class _PortMidiSink:
    def __init__(self, device_id: int) -> None:
        import pygame.midi

        self._output = pygame.midi.Output(device_id)

    def note_on(self, note: int, velocity: int, channel: int) -> None:
        self._output.note_on(note, velocity, channel)

    def note_off(self, note: int, channel: int) -> None:
        self._output.note_off(note, 0, channel)

    def close(self) -> None:
        self._output.close()


class _VirtualSink:
    def __init__(self, name: str) -> None:
        try:
            import mido

            self._port = mido.open_output(name, virtual=True)
        except ImportError as error:
            raise MidiPortError(
                "A virtual MIDI port needs python-rtmidi. Install it with `uv pip install python-rtmidi`, "
                "or create a loopback port (loopMIDI on Windows, IAC Driver on macOS) and pass it with --midi-port."
            ) from error
        except (NotImplementedError, OSError, IOError) as error:
            raise MidiPortError(
                f"This system cannot create a virtual MIDI port ({error}). On Windows, create a loopback port "
                "with loopMIDI or Windows MIDI Services and pass its name with --midi-port."
            ) from error

    def note_on(self, note: int, velocity: int, channel: int) -> None:
        import mido

        self._port.send(mido.Message("note_on", note=note, velocity=velocity, channel=channel))

    def note_off(self, note: int, channel: int) -> None:
        import mido

        self._port.send(mido.Message("note_off", note=note, velocity=0, channel=channel))

    def close(self) -> None:
        self._port.close()


def _init_port_midi() -> None:
    import pygame.midi

    if not pygame.midi.get_init():
        pygame.midi.init()


def list_output_ports() -> List[str]:
    """Returns the names of the MIDI output ports, in PortMidi device order."""
    import pygame.midi

    _init_port_midi()
    names = []
    for device_id in range(pygame.midi.get_count()):
        info = pygame.midi.get_device_info(device_id)
        if info is not None and info[3]:
            names.append(info[1].decode(errors="replace"))
    return names


def _find_output_device(port: str) -> int:
    import pygame.midi

    _init_port_midi()
    outputs = []
    for device_id in range(pygame.midi.get_count()):
        info = pygame.midi.get_device_info(device_id)
        if info is not None and info[3]:
            outputs.append((device_id, info[1].decode(errors="replace")))

    if port.isdigit() and int(port) < len(outputs):
        return outputs[int(port)][0]
    for device_id, name in outputs:
        if name == port:
            return device_id
    matches = [(device_id, name) for device_id, name in outputs if port.lower() in name.lower()]
    if len(matches) == 1:
        return matches[0][0]

    available = "\n".join(f"  {index}: {name}" for index, (_, name) in enumerate(outputs)) or "  (none)"
    problem = "matches several ports" if matches else "matches no port"
    raise MidiPortError(f'"{port}" {problem}. MIDI outputs:\n{available}')


class MidiOutput:
    """Plays chords on a MIDI port. Each chord holds its notes until the next
    chord starts, like the built-in synthesizer."""

    def __init__(self, sink: _Sink, channel: int = 0) -> None:
        if not 0 <= channel < CHANNEL_COUNT:
            raise ValueError(f"MIDI channel must lie between 1 and {CHANNEL_COUNT}.")
        self._sink = sink
        self._channel = channel
        self._held: List[int] = []

    def play_chord(self, notes: Sequence[int], velocity: int) -> None:
        playable = sorted({note for note in notes if LOWEST_NOTE <= note <= HIGHEST_NOTE})
        level = max(1, min(127, velocity))
        self.release_all()
        for note in playable:
            self._sink.note_on(note, level, self._channel)
        self._held = playable

    def release_all(self) -> None:
        for note in self._held:
            self._sink.note_off(note, self._channel)
        self._held = []

    def close(self) -> None:
        self.release_all()
        self._sink.close()


def open_midi_output(port: Optional[str] = None, virtual: Optional[str] = None, channel: int = 0) -> MidiOutput:
    """Opens a MIDI output.

    :param port: Name, part of a name, or number (from ``--list-midi-ports``) of an existing output port.
    :param virtual: Name of a virtual port to create instead (Linux and macOS).
    :param channel: MIDI channel from 0 to 15.
    """
    if virtual is not None:
        return MidiOutput(_VirtualSink(virtual), channel)
    if port is None:
        raise ValueError("Give a port or a virtual port name.")
    return MidiOutput(_PortMidiSink(_find_output_device(port)), channel)
