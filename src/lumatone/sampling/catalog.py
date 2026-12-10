from typing import Final, Literal

from pydantic import BaseModel, ConfigDict

from lumatone.sampling.sources import RecordedNote, iowa_pizzicato, iowa_vibraphone, vcsl_harp, vcsl_piano

IOWA_CREDIT: Final = "University of Iowa Musical Instrument Samples"
VCSL_CREDIT: Final = "Versilian Community Sample Library (CC0)"


class SoundFontInstrument(BaseModel):
    """A General MIDI preset the generator records, with key timing that suits how long its notes ring.

    The hold shrinks from the lowest to the highest recorded note, since low notes ring longest.
    """

    model_config = ConfigDict(frozen=True)

    kind: Literal["sound-font"]
    slug: str
    program: int
    longest_hold_seconds: float
    shortest_hold_seconds: float
    release_seconds: float


class RecordedInstrument(BaseModel):
    """An instrument built from downloaded recordings of single notes.

    Each recording is cut to a length that shrinks from the lowest to the highest note, ending in a fade.
    """

    model_config = ConfigDict(frozen=True)

    kind: Literal["recording"]
    slug: str
    source: str
    notes: tuple[RecordedNote, ...]
    longest_seconds: float
    shortest_seconds: float
    fade_seconds: float


type Instrument = SoundFontInstrument | RecordedInstrument

INSTRUMENTS: Final[tuple[Instrument, ...]] = (
    RecordedInstrument(
        kind="recording",
        slug="piano",
        source=VCSL_CREDIT,
        notes=vcsl_piano(range(28, 101, 4)),
        longest_seconds=4.0,
        shortest_seconds=1.8,
        fade_seconds=0.6,
    ),
    RecordedInstrument(
        kind="recording",
        slug="harp",
        source=VCSL_CREDIT,
        notes=vcsl_harp(),
        longest_seconds=3.0,
        shortest_seconds=1.2,
        fade_seconds=0.4,
    ),
    RecordedInstrument(
        kind="recording",
        slug="pizzicato",
        source=IOWA_CREDIT,
        notes=iowa_pizzicato(range(24, 100, 3)),
        longest_seconds=1.4,
        shortest_seconds=0.7,
        fade_seconds=0.2,
    ),
    SoundFontInstrument(
        kind="sound-font",
        slug="music-box",
        program=10,
        longest_hold_seconds=2.0,
        shortest_hold_seconds=0.8,
        release_seconds=0.4,
    ),
    RecordedInstrument(
        kind="recording",
        slug="vibraphone",
        source=IOWA_CREDIT,
        notes=iowa_vibraphone(range(49, 89, 3)),
        longest_seconds=3.2,
        shortest_seconds=2.0,
        fade_seconds=0.6,
    ),
)

INSTRUMENTS_BY_SLUG: Final = {instrument.slug: instrument for instrument in INSTRUMENTS}
