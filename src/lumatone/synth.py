import numpy as np
from typing import List

import fluidsynth
import time


def get_synth():
    synth = fluidsynth.Synth()
    synth.start(driver="alsa")
    sfid = synth.sfload("/usr/share/sounds/sf2/FluidR3_GM.sf2")
    synth.program_select(0, sfid, 0, 0)
    return synth, sfid


def play_chord(synth: fluidsynth.Synth, notes: List[int]):
    velocity = max(1, min(100, round(200 / np.sqrt(len(notes))))) if notes else 0
    for note in notes:
        synth.noteoff(0, note)
        time.sleep(0.001)
        synth.noteon(0, note, velocity)
