from collections.abc import Sequence

import numpy as np

from lumatone.sampling.render import AudioFrames

FULL_SCALE = float(np.iinfo(np.int16).max)


def find_peak(recordings: Sequence[AudioFrames]) -> float:
    """Returns the loudest instant across all recordings, as a fraction of full scale."""
    return max(float(np.abs(recording.astype(np.int32)).max()) for recording in recordings) / FULL_SCALE


def measure_loudness(recordings: Sequence[AudioFrames], window_frames: int) -> float:
    """Returns how loud the recordings sound at the strike: the root mean square of their opening stretch, averaged in power across all of them, as a fraction of full scale."""
    powers = [np.mean(np.square(recording[:window_frames].astype(np.float64) / FULL_SCALE)) for recording in recordings]
    return float(np.sqrt(np.mean(powers)))


def level_to_loudness(
    recordings: Sequence[AudioFrames], target_loudness: float, peak_ceiling: float, window_frames: int
) -> tuple[list[AudioFrames], float]:
    """Applies one common gain to all recordings so they reach the target loudness, keeping the balance between notes as the sound font designed it.

    The gain stops where the loudest instant reaches the peak ceiling; the rest of the gain is returned for the player to apply.

    Raises:
        ValueError: When every recording is silent.
    """
    loudness = measure_loudness(recordings, window_frames)
    if loudness == 0:
        raise ValueError("The recordings are silent, so there is no level to scale.")
    wanted_gain = target_loudness / loudness
    applied_gain = min(wanted_gain, peak_ceiling / find_peak(recordings))
    leveled = [np.round(recording.astype(np.float64) * applied_gain).astype(np.int16) for recording in recordings]
    return leveled, wanted_gain / applied_gain
