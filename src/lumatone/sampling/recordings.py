import subprocess
from pathlib import Path

import numpy as np

from lumatone.sampling.levels import FULL_SCALE
from lumatone.sampling.render import AudioFrames

DECODED_CHANNELS = 2


def decode_recording(path: Path, sample_rate: int) -> AudioFrames:
    """Reads an audio file of any format ffmpeg knows as 16-bit stereo frames at the given sample rate."""
    completed = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            str(path),
            "-f",
            "s16le",
            "-ac",
            str(DECODED_CHANNELS),
            "-ar",
            str(sample_rate),
            "pipe:1",
        ],
        capture_output=True,
        check=True,
    )
    # shape: (frame_count, 2)
    return np.frombuffer(completed.stdout, dtype="<i2").reshape(-1, DECODED_CHANNELS).astype(np.int16)


def cut_from_onset(frames: AudioFrames, threshold: float, margin_seconds: float, sample_rate: int) -> AudioFrames:
    """Drops the quiet stretch before a note starts, keeping a short margin before the first frame louder than the threshold, a fraction of the recording's own peak."""
    levels = np.abs(frames.astype(np.int32)).max(axis=1)
    loud = np.flatnonzero(levels > threshold * max(int(levels.max()), 1))
    start = 0 if len(loud) == 0 else max(0, int(loud[0]) - round(margin_seconds * sample_rate))
    return frames[start:]


def limit_length(frames: AudioFrames, seconds: float, fade_seconds: float, sample_rate: int) -> AudioFrames:
    """Shortens a recording to the given length, the last part fading out to silence."""
    end = min(len(frames), round(seconds * sample_rate))
    kept = frames[:end].astype(np.float64)
    fade_length = min(end, round(fade_seconds * sample_rate))
    kept[end - fade_length :] *= np.linspace(1.0, 0.0, fade_length)[:, np.newaxis]
    return np.clip(np.round(kept), -FULL_SCALE, FULL_SCALE).astype(np.int16)
