import logging
from collections.abc import Sequence
from pathlib import Path

from tqdm import tqdm

from lumatone.sampling.catalog import SampledInstrument
from lumatone.sampling.encode import encode_mp3
from lumatone.sampling.levels import level_to_loudness
from lumatone.sampling.models import SampleEntry, SampleManifest
from lumatone.sampling.plan import (
    HIGHEST_NOTE,
    LOUDNESS_SECONDS,
    LOWEST_NOTE,
    MANIFEST_FILE_NAME,
    MP3_QUALITY,
    NOTE_STEP,
    PEAK_CEILING,
    SAMPLE_FILE_PATTERN,
    SAMPLE_RATE,
    SETTLE_SECONDS,
    SYNTH_GAIN,
    TAIL_FADE_SECONDS,
    TAIL_THRESHOLD,
    TARGET_LOUDNESS,
    VELOCITY,
    hold_seconds,
    list_sampled_notes,
)
from lumatone.sampling.render import AudioFrames, open_synth, render_note, settle
from lumatone.sampling.shaping import downmix, trim_tail

logger = logging.getLogger(__name__)


def record_notes(sound_font: Path, instrument: SampledInstrument, notes: list[int]) -> list[AudioFrames]:
    """Records every listed note of one instrument, one after another on a single synthesizer."""
    synth = open_synth(sound_font, instrument.program, SAMPLE_RATE, SYNTH_GAIN)
    recordings: list[AudioFrames] = []
    for note in tqdm(notes, desc=f"Recording {instrument.slug}", unit="note", leave=False):
        held_for = hold_seconds(
            note, LOWEST_NOTE, HIGHEST_NOTE, instrument.longest_hold_seconds, instrument.shortest_hold_seconds
        )
        recordings.append(render_note(synth, note, VELOCITY, held_for, instrument.release_seconds, SAMPLE_RATE))
        settle(synth, SETTLE_SECONDS, SAMPLE_RATE)
    synth.delete()
    return recordings


def shape_recordings(recordings: list[AudioFrames]) -> tuple[list[AudioFrames], float]:
    """Turns raw recordings into light ones: a single channel, the loudness of the piano recordings, and no quiet tail.

    Returns the shaped recordings and the gain the player applies to reach the target loudness.
    """
    leveled, playback_gain = level_to_loudness(
        [downmix(recording) for recording in recordings],
        TARGET_LOUDNESS,
        PEAK_CEILING,
        round(LOUDNESS_SECONDS * SAMPLE_RATE),
    )
    trimmed = [trim_tail(recording, TAIL_THRESHOLD, TAIL_FADE_SECONDS, SAMPLE_RATE) for recording in leveled]
    return trimmed, playback_gain


def write_samples(notes: list[int], recordings: list[AudioFrames], output_directory: Path) -> tuple[SampleEntry, ...]:
    """Encodes each recording into the output directory and returns the entries that index them."""
    entries: list[SampleEntry] = []
    for note, recording in zip(notes, recordings, strict=True):
        file_name = SAMPLE_FILE_PATTERN.format(note=note)
        encode_mp3(recording, SAMPLE_RATE, MP3_QUALITY, output_directory / file_name)
        entries.append(SampleEntry(note=note, file=file_name))
    return tuple(entries)


def render_instrument(sound_font: Path, instrument: SampledInstrument, samples_directory: Path) -> SampleManifest:
    """Renders the sample set of one instrument into its own folder: MP3 recordings of evenly spaced notes plus a manifest that indexes them."""
    notes = list_sampled_notes(LOWEST_NOTE, HIGHEST_NOTE, NOTE_STEP)
    output_directory = samples_directory / instrument.slug

    logger.info("Recording %d notes of %s (program %d)", len(notes), instrument.slug, instrument.program)
    recordings, playback_gain = shape_recordings(record_notes(sound_font, instrument, notes))

    logger.info("Encoding MP3 files into %s", output_directory)
    output_directory.mkdir(parents=True, exist_ok=True)
    entries = write_samples(notes, recordings, output_directory)

    manifest = SampleManifest(
        sound_font=sound_font.name,
        program=instrument.program,
        sample_rate=SAMPLE_RATE,
        playback_gain=round(playback_gain, 3),
        samples=entries,
    )
    manifest_path = output_directory / MANIFEST_FILE_NAME
    manifest_path.write_text(manifest.model_dump_json(by_alias=True, indent=4) + "\n", encoding="utf-8")
    return manifest


def render_instruments(
    sound_font: Path, instruments: Sequence[SampledInstrument], samples_directory: Path
) -> list[SampleManifest]:
    """Renders the sample sets of the given instruments, one folder each."""
    return [
        render_instrument(sound_font, instrument, samples_directory)
        for instrument in tqdm(instruments, desc="Instruments", unit="instrument")
    ]
