from typing import Final, Literal

from pydantic import BaseModel, ConfigDict

from lumatone.sampling.sources import RecordedNote, iowa_vibraphone, vcsl_harp, vcsl_piano

IOWA_CREDIT: Final = "University of Iowa Musical Instrument Samples"
VCSL_CREDIT: Final = "Versilian Community Sample Library (CC0)"
PIZZICATO_TONE: Final = "volume=0.5,equalizer=f=250:t=q:w=1.2:g=-4,treble=g=6:f=3000"
PIANO_TONE: Final = "volume=0.5,treble=g=-6:f=2500"


class SoundFontInstrument(BaseModel):
    """A General MIDI preset the generator records, with key timing that suits how long its notes ring.

    The hold shrinks from the lowest to the highest recorded note, since low notes ring longest. An optional ffmpeg filter chain shapes the tone.
    """

    model_config = ConfigDict(frozen=True)

    kind: Literal["sound-font"]
    slug: str
    program: int
    longest_hold_seconds: float
    shortest_hold_seconds: float
    release_seconds: float
    tone_filter: str | None


class RecordedInstrument(BaseModel):
    """An instrument built from downloaded recordings of single notes.

    Each recording is cut to a length that shrinks from the lowest to the highest note, ending in a fade. An optional ffmpeg
    filter chain shapes the tone, and recordings played out of tune can have their pitch measured so the player corrects it.
    """

    model_config = ConfigDict(frozen=True)

    kind: Literal["recording"]
    slug: str
    source: str
    notes: tuple[RecordedNote, ...]
    longest_seconds: float
    shortest_seconds: float
    fade_seconds: float
    tone_filter: str | None
    retune: bool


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
        tone_filter=PIANO_TONE,
        retune=False,
    ),
    RecordedInstrument(
        kind="recording",
        slug="harp",
        source=VCSL_CREDIT,
        notes=vcsl_harp(),
        longest_seconds=3.0,
        shortest_seconds=1.2,
        fade_seconds=0.4,
        tone_filter=None,
        retune=True,
    ),
    SoundFontInstrument(
        kind="sound-font",
        slug="pizzicato",
        program=45,
        longest_hold_seconds=0.8,
        shortest_hold_seconds=0.4,
        release_seconds=0.3,
        tone_filter=PIZZICATO_TONE,
    ),
    SoundFontInstrument(
        kind="sound-font",
        slug="music-box",
        program=10,
        longest_hold_seconds=2.0,
        shortest_hold_seconds=0.8,
        release_seconds=0.4,
        tone_filter=None,
    ),
    RecordedInstrument(
        kind="recording",
        slug="vibraphone",
        source=IOWA_CREDIT,
        notes=iowa_vibraphone(range(49, 89, 3)),
        longest_seconds=3.2,
        shortest_seconds=2.0,
        fade_seconds=0.6,
        tone_filter=None,
        retune=True,
    ),
)

INSTRUMENTS_BY_SLUG: Final = {instrument.slug: instrument for instrument in INSTRUMENTS}
