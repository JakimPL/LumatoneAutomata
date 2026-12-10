from pathlib import Path

from pydantic import BaseModel, ConfigDict, FilePath
from pydantic.alias_generators import to_camel


class RenderArguments(BaseModel):
    """Command-line choices of one rendering run."""

    model_config = ConfigDict(frozen=True)

    sound_font: FilePath
    source_directory: Path
    output_directory: Path
    instruments: tuple[str, ...]


class SampleEntry(BaseModel):
    """One recorded note of the sample set."""

    model_config = ConfigDict(frozen=True)

    note: int
    file: str
    cents: float


class SampleManifest(BaseModel):
    """Index of a rendered sample set. The web page reads it to find the recordings and the note each one holds."""

    model_config = ConfigDict(frozen=True, alias_generator=to_camel, populate_by_name=True)

    source: str
    sample_rate: int
    playback_gain: float
    samples: tuple[SampleEntry, ...]
