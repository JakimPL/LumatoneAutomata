from pathlib import Path
from typing import Final

import fluidsynth
import numpy as np
import numpy.typing as npt

type StereoFrames = npt.NDArray[np.int16]

CHANNEL: Final = 0
BANK: Final = 0
LOAD_FAILED: Final = -1


def open_synth(sound_font: Path, program: int, sample_rate: int, gain: float) -> fluidsynth.Synth:
    """Creates a synthesizer that renders to memory, with one preset of the sound font ready on its channel.

    Raises:
        RuntimeError: When FluidSynth rejects the sound font file.
    """
    synth = fluidsynth.Synth(gain=gain, samplerate=sample_rate)
    sound_font_id = synth.sfload(str(sound_font))
    if sound_font_id == LOAD_FAILED:
        raise RuntimeError(f"FluidSynth could not load the sound font {sound_font}.")
    synth.program_select(CHANNEL, sound_font_id, BANK, program)
    return synth


def read_frames(synth: fluidsynth.Synth, seconds: float, sample_rate: int) -> StereoFrames:
    """Runs the synthesizer for a stretch of time and returns what it produced."""
    interleaved = np.asarray(synth.get_samples(round(seconds * sample_rate)), dtype=np.int16)
    # shape: (frame_count, 2)
    return interleaved.reshape(-1, 2)


def render_note(
    synth: fluidsynth.Synth,
    note: int,
    velocity: int,
    hold_seconds: float,
    release_seconds: float,
    sample_rate: int,
) -> StereoFrames:
    """Records one note the way a pianist plays it: struck, held, then released and left to fade."""
    synth.noteon(CHANNEL, note, velocity)
    held = read_frames(synth, hold_seconds, sample_rate)
    synth.noteoff(CHANNEL, note)
    released = read_frames(synth, release_seconds, sample_rate)
    return np.concatenate([held, released])


def settle(synth: fluidsynth.Synth, seconds: float, sample_rate: int) -> None:
    """Silences the synthesizer and lets its reverb ring out, so the next recording starts from quiet."""
    synth.all_sounds_off(CHANNEL)
    read_frames(synth, seconds, sample_rate)
