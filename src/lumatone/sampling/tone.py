import subprocess

import numpy as np

from lumatone.sampling.render import AudioFrames


def apply_tone_filter(frames: AudioFrames, tone_filter: str, sample_rate: int) -> AudioFrames:
    """Runs a recording through an ffmpeg audio filter chain, such as an equalizer that brightens or softens it."""
    channels = frames.shape[1]
    completed = subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-f",
            "s16le",
            "-ar",
            str(sample_rate),
            "-ac",
            str(channels),
            "-i",
            "pipe:0",
            "-af",
            tone_filter,
            "-f",
            "s16le",
            "-ar",
            str(sample_rate),
            "-ac",
            str(channels),
            "pipe:1",
        ],
        input=frames.astype("<i2").tobytes(),
        capture_output=True,
        check=True,
    )
    # shape: (frame_count, channels)
    return np.frombuffer(completed.stdout, dtype="<i2").reshape(-1, channels).astype(np.int16)
