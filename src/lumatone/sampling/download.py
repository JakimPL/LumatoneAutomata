import logging
import shutil
import urllib.request
from collections.abc import Sequence
from pathlib import Path
from typing import Final

from tqdm import tqdm

from lumatone.sampling.sources import RecordedNote

logger = logging.getLogger(__name__)

USER_AGENT: Final = "lumatone-sample-generator"
PARTIAL_SUFFIX: Final = ".part"


def download_file(url: str, destination: Path) -> None:
    """Downloads a file next to its destination first and moves it in place once complete, so an interrupted download leaves no file behind."""
    partial = destination.with_name(destination.name + PARTIAL_SUFFIX)
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request) as response, partial.open("wb") as output:
        shutil.copyfileobj(response, output)
    partial.replace(destination)


def fetch_recordings(recordings: Sequence[RecordedNote], directory: Path) -> list[Path]:
    """Makes the recordings available in the directory, downloading only those missing from an earlier run."""
    directory.mkdir(parents=True, exist_ok=True)
    paths = [directory / recording.file_name for recording in recordings]
    missing = [(recording, path) for recording, path in zip(recordings, paths, strict=True) if not path.exists()]
    if missing:
        logger.info("Downloading %d recordings into %s", len(missing), directory)
    for recording, path in tqdm(missing, desc=f"Downloading {directory.name}", unit="file", leave=False):
        download_file(recording.url, path)
    return paths
