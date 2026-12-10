from typing import Final
from urllib.parse import quote, unquote

from pydantic import BaseModel, ConfigDict

from lumatone.sampling.notes import flat_name, parse_note_name, sharp_name

IOWA_ROOT: Final = "https://theremin.music.uiowa.edu/sound files/MIS Pitches - 2014"
VCSL_ROOT: Final = "https://raw.githubusercontent.com/sgossner/VCSL/master"
VCSL_PIANO_FOLDER: Final = "Chordophones/Zithers/Grand Piano, Steinway B/Sus"
VCSL_HARP_FOLDER: Final = "Chordophones/Composite Chordophones/Concert Harp"
VCSL_PIANO_LAYER: Final = "vl3"


class RecordedNote(BaseModel):
    """One downloadable recording of a single note."""

    model_config = ConfigDict(frozen=True)

    note: int
    url: str

    @property
    def file_name(self) -> str:
        """The name the recording is kept under in the download folder."""
        return unquote(self.url.rsplit("/", 1)[1])


class InstrumentString(BaseModel):
    """One string of an Iowa string instrument, named as in its file names, with the note it sounds when open."""

    model_config = ConfigDict(frozen=True)

    name: str
    open_note: int


class StringSection(BaseModel):
    """An Iowa string instrument whose pizzicato covers the notes up to its highest one."""

    model_config = ConfigDict(frozen=True)

    folder: str
    prefix: str
    highest_note: int
    strings: tuple[InstrumentString, ...]


PIZZICATO_SECTIONS: Final = (
    StringSection(
        folder="Double Bass",
        prefix="Bass",
        highest_note=35,
        strings=(
            InstrumentString(name="sulC", open_note=24),
            InstrumentString(name="sulE", open_note=28),
            InstrumentString(name="sulA", open_note=33),
        ),
    ),
    StringSection(
        folder="Cello",
        prefix="Cello",
        highest_note=54,
        strings=(
            InstrumentString(name="sulC", open_note=36),
            InstrumentString(name="sulG", open_note=43),
            InstrumentString(name="sulD", open_note=50),
        ),
    ),
    StringSection(
        folder="Violin",
        prefix="Violin",
        highest_note=100,
        strings=(
            InstrumentString(name="sulG", open_note=55),
            InstrumentString(name="sulD", open_note=62),
            InstrumentString(name="sulA", open_note=69),
            InstrumentString(name="sulE", open_note=76),
        ),
    ),
)

VCSL_HARP_FILES: Final = (
    "KSHarp_E1_f1.wav",
    "KSHarp_G1_f1.wav",
    "KSHarp_B1_f1.wav",
    "KSHarp_D2_f1.wav",
    "KSHarp_F2_f1.wav",
    "KSHarp_A2_f1.wav",
    "KSHarp_C3_f2.wav",
    "KSHarp_E3_f1.wav",
    "KSHarp_G3_f1.wav",
    "KSHarp_B3_f1.wav",
    "KSHarp_D4_f1.wav",
    "KSHarp_F4_f1.wav",
    "KSHarp_A4_f1.wav",
    "KSHarp_C5_f1.wav",
    "KSHarp_E5_f1.wav",
    "KSHarp_G5_f1.wav",
    "KSHarp_B5_f1.wav",
    "KSHarp_D6_f1.wav",
    "KSHarp_F6_f1.wav",
    "KSHarp_A6_f1.wav",
    "KSHarp_B6_f1.wav",
    "KSHarp_D7_f1.wav",
    "KSHarp_F7_f1.wav",
)


def build_url(root: str, path: str) -> str:
    """Joins a root and a path, escaping the characters a URL path cannot hold as they are."""
    return f"{quote(root, safe=':/')}/{quote(path, safe='/')}"


def iowa_vibraphone(notes: range) -> tuple[RecordedNote, ...]:
    """Lists the University of Iowa vibraphone recordings, struck hard and left to ring, of the given notes."""
    return tuple(
        RecordedNote(
            note=note,
            url=build_url(IOWA_ROOT, f"Percussion/Vibraphone/Vibraphone.sustain.ff.{flat_name(note)}.stereo.aif"),
        )
        for note in notes
    )


def choose_string(section: StringSection, note: int) -> InstrumentString:
    """Picks the highest string whose open note lies at or below the note, where the note rings brightest."""
    return [string for string in section.strings if string.open_note <= note][-1]


def iowa_pizzicato(notes: range) -> tuple[RecordedNote, ...]:
    """Lists University of Iowa pizzicato recordings of the given notes: double bass at the bottom, cello in the middle and violin at the top.

    Raises:
        ValueError: When a note lies outside the reach of the instruments.
    """
    recordings: list[RecordedNote] = []
    for note in notes:
        section = next((candidate for candidate in PIZZICATO_SECTIONS if note <= candidate.highest_note), None)
        if section is None or note < section.strings[0].open_note:
            raise ValueError(f"No pizzicato recording reaches note {note}.")
        string = choose_string(section, note)
        file_name = f"{section.prefix}.pizz.ff.{string.name}.{flat_name(note)}.stereo.aif"
        recordings.append(RecordedNote(note=note, url=build_url(IOWA_ROOT, f"Strings/{section.folder}/{file_name}")))
    return tuple(recordings)


def vcsl_piano(notes: range) -> tuple[RecordedNote, ...]:
    """Lists the VCSL Steinway B recordings, played with the sustain pedal at a middle velocity, of the given notes."""
    return tuple(
        RecordedNote(
            note=note,
            url=build_url(VCSL_ROOT, f"{VCSL_PIANO_FOLDER}/JHPiano_Sus_Close_{sharp_name(note)}_{VCSL_PIANO_LAYER}_rr1.wav"),
        )
        for note in notes
    )


def vcsl_harp() -> tuple[RecordedNote, ...]:
    """Lists the VCSL concert harp recordings plucked forte."""
    return tuple(
        RecordedNote(note=parse_note_name(file_name.split("_")[1]), url=build_url(VCSL_ROOT, f"{VCSL_HARP_FOLDER}/{file_name}"))
        for file_name in VCSL_HARP_FILES
    )
