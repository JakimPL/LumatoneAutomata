import subprocess
from pathlib import Path

from lumatone.sampling.render import StereoFrames


def encode_mp3(frames: StereoFrames, sample_rate: int, quality: int, destination: Path) -> None:
    """Writes a recording as an MP3 file with ffmpeg. Quality follows the LAME variable-bitrate scale, where smaller numbers keep more detail."""
    subprocess.run(
        [
            "ffmpeg",
            "-hide_banner",
            "-loglevel",
            "error",
            "-y",
            "-f",
            "s16le",
            "-ar",
            str(sample_rate),
            "-ac",
            str(frames.shape[1]),
            "-i",
            "pipe:0",
            "-codec:a",
            "libmp3lame",
            "-q:a",
            str(quality),
            str(destination),
        ],
        input=frames.astype("<i2").tobytes(),
        check=True,
    )
