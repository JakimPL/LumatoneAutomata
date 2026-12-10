import numpy as np

from lumatone.sampling.levels import FULL_SCALE
from lumatone.sampling.render import AudioFrames


def downmix(frames: AudioFrames) -> AudioFrames:
    """Averages the channels of a recording into one, which halves the size of the encoded file."""
    # shape: (frame_count, channels) -> (frame_count, 1)
    mixed = frames.astype(np.int32).mean(axis=1, keepdims=True)
    return np.round(mixed).astype(np.int16)


def trim_tail(frames: AudioFrames, threshold: float, fade_seconds: float, sample_rate: int) -> AudioFrames:
    """Cuts the quiet end of a recording where it stays below the threshold, a fraction of full scale, and fades the last moments out so the cut is silent."""
    loud = np.flatnonzero(np.abs(frames.astype(np.int32)).max(axis=1) > threshold * FULL_SCALE)
    fade_frames = round(fade_seconds * sample_rate)
    end = len(frames) if len(loud) == 0 else min(len(frames), int(loud[-1]) + 1 + fade_frames)
    kept = frames[:end].astype(np.float64)
    fade_length = min(fade_frames, end)
    kept[end - fade_length :] *= np.linspace(1.0, 0.0, fade_length)[:, np.newaxis]
    return np.round(kept).astype(np.int16)
