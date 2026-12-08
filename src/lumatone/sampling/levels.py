from collections.abc import Sequence

import numpy as np

from lumatone.sampling.render import StereoFrames

FULL_SCALE = float(np.iinfo(np.int16).max)


def find_peak(recordings: Sequence[StereoFrames]) -> float:
    """Returns the loudest instant across all recordings, as a fraction of full scale."""
    return max(float(np.abs(recording.astype(np.int32)).max()) for recording in recordings) / FULL_SCALE


def scale_together(recordings: Sequence[StereoFrames], target_peak: float) -> list[StereoFrames]:
    """Applies one common gain to all recordings so the loudest reaches the target peak and the balance between notes stays as the sound font designed it.

    Raises:
        ValueError: When every recording is silent.
    """
    peak = find_peak(recordings)
    if peak == 0:
        raise ValueError("The recordings are silent, so there is no level to scale.")
    gain = target_peak / peak
    return [np.round(recording.astype(np.float64) * gain).astype(np.int16) for recording in recordings]
