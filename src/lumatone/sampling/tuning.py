from typing import Final

import numpy as np

from lumatone.sampling.render import AudioFrames

CONCERT_PITCH: Final = 440.0
CONCERT_PITCH_NOTE: Final = 69
CENTS_PER_SEMITONE: Final = 100
SEMITONES_PER_OCTAVE: Final = 12
ANALYSIS_DELAY_SECONDS: Final = 0.08
ANALYSIS_FRAMES: Final = 2**15
SPECTRUM_LENGTH: Final = 2**18
SEARCH_CENTS: Final = 50
MEASURED_HARMONICS: Final = (1, 2)


class TuningError(ValueError):
    """Raised when a recording's pitch lies beyond the reach of the search, so its tuning cannot be read reliably."""


def note_frequency(note: int) -> float:
    """Returns the frequency of a MIDI note in equal temperament."""
    return CONCERT_PITCH * 2 ** ((note - CONCERT_PITCH_NOTE) / SEMITONES_PER_OCTAVE)


def measure_cents(frames: AudioFrames, note: int, sample_rate: int) -> float:
    """Measures how far a recording of a note lies from equal temperament, in cents; positive when sharp.

    The pitch comes from the strongest spectral peak near the note's fundamental or its octave, read shortly after the attack.

    Raises:
        TuningError: When the strongest peak lies at the edge of the search, which means the pitch lies further away.
    """
    start = round(ANALYSIS_DELAY_SECONDS * sample_rate)
    signal = frames[start : start + ANALYSIS_FRAMES].astype(np.float64).mean(axis=1)
    signal = np.pad(signal, (0, ANALYSIS_FRAMES - len(signal)))
    spectrum = np.abs(np.fft.rfft(signal * np.hanning(ANALYSIS_FRAMES), n=SPECTRUM_LENGTH))
    frequencies = np.fft.rfftfreq(SPECTRUM_LENGTH, 1 / sample_rate)
    expected = note_frequency(note)
    width = 2 ** (SEARCH_CENTS / (CENTS_PER_SEMITONE * SEMITONES_PER_OCTAVE))
    strongest = (0.0, expected)
    for harmonic in MEASURED_HARMONICS:
        band = np.flatnonzero((frequencies > expected * harmonic / width) & (frequencies < expected * harmonic * width))
        peak = band[np.argmax(spectrum[band])]
        if peak in (band[0], band[-1]):
            continue
        if spectrum[peak] > strongest[0]:
            strongest = (float(spectrum[peak]), float(frequencies[peak]) / harmonic)
    if strongest[0] == 0.0:
        raise TuningError(f"The pitch of note {note} lies more than {SEARCH_CENTS} cents away.")
    return float(CENTS_PER_SEMITONE * SEMITONES_PER_OCTAVE * np.log2(strongest[1] / expected))
