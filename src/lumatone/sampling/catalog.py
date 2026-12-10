from typing import Final

from pydantic import BaseModel, ConfigDict


class SampledInstrument(BaseModel):
    """A General MIDI preset the generator records, with key timing that suits how long its notes ring.

    The hold shrinks from the lowest to the highest recorded note, since low notes ring longest.
    """

    model_config = ConfigDict(frozen=True)

    slug: str
    program: int
    longest_hold_seconds: float
    shortest_hold_seconds: float
    release_seconds: float


INSTRUMENTS: Final = (
    SampledInstrument(
        slug="piano", program=0, longest_hold_seconds=4.0, shortest_hold_seconds=1.5, release_seconds=0.6
    ),
    SampledInstrument(
        slug="electric-piano", program=4, longest_hold_seconds=3.0, shortest_hold_seconds=1.2, release_seconds=0.5
    ),
    SampledInstrument(
        slug="harp", program=46, longest_hold_seconds=2.5, shortest_hold_seconds=1.0, release_seconds=0.4
    ),
    SampledInstrument(
        slug="nylon-guitar", program=24, longest_hold_seconds=2.5, shortest_hold_seconds=1.0, release_seconds=0.4
    ),
    SampledInstrument(
        slug="koto", program=107, longest_hold_seconds=2.0, shortest_hold_seconds=0.8, release_seconds=0.4
    ),
    SampledInstrument(
        slug="pizzicato", program=45, longest_hold_seconds=0.8, shortest_hold_seconds=0.4, release_seconds=0.3
    ),
    SampledInstrument(
        slug="music-box", program=10, longest_hold_seconds=2.0, shortest_hold_seconds=0.8, release_seconds=0.4
    ),
    SampledInstrument(
        slug="kalimba", program=108, longest_hold_seconds=1.5, shortest_hold_seconds=0.6, release_seconds=0.3
    ),
    SampledInstrument(
        slug="vibraphone", program=11, longest_hold_seconds=2.5, shortest_hold_seconds=1.2, release_seconds=0.5
    ),
    SampledInstrument(
        slug="marimba", program=12, longest_hold_seconds=1.0, shortest_hold_seconds=0.4, release_seconds=0.3
    ),
    SampledInstrument(
        slug="celesta", program=8, longest_hold_seconds=1.6, shortest_hold_seconds=0.7, release_seconds=0.3
    ),
)

INSTRUMENTS_BY_SLUG: Final = {instrument.slug: instrument for instrument in INSTRUMENTS}
