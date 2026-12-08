import logging
from pathlib import Path

from tqdm import tqdm

from lumatone.sampling.encode import encode_mp3
from lumatone.sampling.levels import scale_together
from lumatone.sampling.models import SampleEntry, SampleManifest
from lumatone.sampling.plan import (
    HIGHEST_NOTE,
    LONGEST_HOLD_SECONDS,
    LOWEST_NOTE,
    MANIFEST_FILE_NAME,
    MP3_QUALITY,
    NOTE_STEP,
    PIANO_PROGRAM,
    RELEASE_SECONDS,
    SAMPLE_FILE_PATTERN,
    SAMPLE_RATE,
    SETTLE_SECONDS,
    SHORTEST_HOLD_SECONDS,
    SYNTH_GAIN,
    TARGET_PEAK,
    VELOCITY,
    hold_seconds,
    list_sampled_notes,
)
from lumatone.sampling.render import StereoFrames, open_synth, render_note, settle

logger = logging.getLogger(__name__)


def record_notes(sound_font: Path, notes: list[int]) -> list[StereoFrames]:
    """Records every listed note from the sound font's piano, one after another on a single synthesizer."""
    synth = open_synth(sound_font, PIANO_PROGRAM, SAMPLE_RATE, SYNTH_GAIN)
    recordings: list[StereoFrames] = []
    for note in tqdm(notes, desc="Recording", unit="note"):
        held_for = hold_seconds(note, LOWEST_NOTE, HIGHEST_NOTE, LONGEST_HOLD_SECONDS, SHORTEST_HOLD_SECONDS)
        recordings.append(render_note(synth, note, VELOCITY, held_for, RELEASE_SECONDS, SAMPLE_RATE))
        settle(synth, SETTLE_SECONDS, SAMPLE_RATE)
    synth.delete()
    return recordings


def write_samples(notes: list[int], recordings: list[StereoFrames], output_directory: Path) -> tuple[SampleEntry, ...]:
    """Encodes each recording into the output directory and returns the entries that index them."""
    entries: list[SampleEntry] = []
    for note, recording in tqdm(list(zip(notes, recordings, strict=True)), desc="Encoding", unit="file"):
        file_name = SAMPLE_FILE_PATTERN.format(note=note)
        encode_mp3(recording, SAMPLE_RATE, MP3_QUALITY, output_directory / file_name)
        entries.append(SampleEntry(note=note, file=file_name))
    return tuple(entries)


def render_sample_set(sound_font: Path, output_directory: Path) -> SampleManifest:
    """Renders the piano sample set the web page plays: MP3 recordings of evenly spaced notes plus a manifest that indexes them."""
    notes = list_sampled_notes(LOWEST_NOTE, HIGHEST_NOTE, NOTE_STEP)

    logger.info("Recording %d piano notes from %s", len(notes), sound_font.name)
    recordings = record_notes(sound_font, notes)

    logger.info("Matching levels to a peak of %.2f", TARGET_PEAK)
    leveled = scale_together(recordings, TARGET_PEAK)

    logger.info("Encoding MP3 files into %s", output_directory)
    output_directory.mkdir(parents=True, exist_ok=True)
    entries = write_samples(notes, leveled, output_directory)

    manifest = SampleManifest(sound_font=sound_font.name, sample_rate=SAMPLE_RATE, samples=entries)
    manifest_path = output_directory / MANIFEST_FILE_NAME
    logger.info("Writing %s", manifest_path)
    manifest_path.write_text(manifest.model_dump_json(by_alias=True, indent=4) + "\n", encoding="utf-8")
    return manifest
