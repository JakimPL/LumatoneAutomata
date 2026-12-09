import time
from typing import Any, List, Tuple

import numpy as np

SOUND_FONT = "/usr/share/sounds/sf2/FluidR3_GM.sf2"


def chord_velocity(note_count: int) -> int:
    """Softens every note as chords grow, so loudness stays even."""
    if note_count == 0:
        return 0
    return max(1, min(100, round(200 / np.sqrt(note_count))))


def get_synth() -> Tuple[Any, int]:
    import fluidsynth

    synth = fluidsynth.Synth()
    synth.start(driver="alsa")
    sfid = synth.sfload(SOUND_FONT)
    synth.program_select(0, sfid, 0, 0)
    return synth, sfid


def play_chord(synth: Any, notes: List[int]) -> None:
    velocity = chord_velocity(len(notes))
    for note in notes:
        synth.noteoff(0, note)
        time.sleep(0.001)
        synth.noteon(0, note, velocity)
