from typing import Final

SEMITONES_PER_OCTAVE: Final = 12
MIDI_NOTE_OF_C0: Final = 12
PITCH_CLASSES: Final = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
ACCIDENTALS: Final = {"": 0, "#": 1, "b": -1}
FLAT_NAMES: Final = ("C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B")
SHARP_NAMES: Final = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")


def parse_note_name(name: str) -> int:
    """Returns the MIDI note of a name such as C4, Db3 or A#0, where C4 is middle C.

    Raises:
        ValueError: When the name is not a letter, an optional accidental and an octave number.
    """
    letter, rest = name[:1], name[1:]
    accidental = rest[:1] if rest[:1] in ("#", "b") else ""
    octave = rest[len(accidental) :]
    if letter not in PITCH_CLASSES or not octave.lstrip("-").isdigit():
        raise ValueError(f"{name} is not a note name.")
    return MIDI_NOTE_OF_C0 + int(octave) * SEMITONES_PER_OCTAVE + PITCH_CLASSES[letter] + ACCIDENTALS[accidental]


def flat_name(note: int) -> str:
    """Names a MIDI note with flats, such as Eb3."""
    return f"{FLAT_NAMES[note % SEMITONES_PER_OCTAVE]}{note // SEMITONES_PER_OCTAVE - 1}"


def sharp_name(note: int) -> str:
    """Names a MIDI note with sharps, such as D#3."""
    return f"{SHARP_NAMES[note % SEMITONES_PER_OCTAVE]}{note // SEMITONES_PER_OCTAVE - 1}"
