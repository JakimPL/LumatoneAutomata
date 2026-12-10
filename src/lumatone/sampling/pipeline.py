import logging
from collections.abc import Sequence
from pathlib import Path

from tqdm import tqdm

from lumatone.sampling.catalog import Instrument, RecordedInstrument, SoundFontInstrument
from lumatone.sampling.download import fetch_recordings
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
    ONSET_MARGIN_SECONDS,
    ONSET_THRESHOLD,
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
from lumatone.sampling.recordings import cut_from_onset, decode_recording, limit_length
from lumatone.sampling.render import AudioFrames, open_synth, render_note, settle
from lumatone.sampling.shaping import downmix, trim_tail
from lumatone.sampling.tone import apply_tone_filter
from lumatone.sampling.tuning import measure_cents

logger = logging.getLogger(__name__)

type NoteRecordings = tuple[list[int], list[AudioFrames]]


def record_sound_font_notes(sound_font: Path, instrument: SoundFontInstrument) -> NoteRecordings:
    """Records evenly spaced notes of a sound font preset, one after another on a single synthesizer."""
    notes = list_sampled_notes(LOWEST_NOTE, HIGHEST_NOTE, NOTE_STEP)
    logger.info("Recording %d notes of %s (program %d)", len(notes), instrument.slug, instrument.program)
    synth = open_synth(sound_font, instrument.program, SAMPLE_RATE, SYNTH_GAIN)
    recordings: list[AudioFrames] = []
    for note in tqdm(notes, desc=f"Recording {instrument.slug}", unit="note", leave=False):
        held_for = hold_seconds(
            note, LOWEST_NOTE, HIGHEST_NOTE, instrument.longest_hold_seconds, instrument.shortest_hold_seconds
        )
        recordings.append(render_note(synth, note, VELOCITY, held_for, instrument.release_seconds, SAMPLE_RATE))
        settle(synth, SETTLE_SECONDS, SAMPLE_RATE)
    synth.delete()
    return notes, recordings


def cut_recorded_notes(instrument: RecordedInstrument, sources_directory: Path) -> NoteRecordings:
    """Downloads the recordings of an instrument when missing, then cuts each to start at its note and to last as long as its pitch calls for."""
    paths = fetch_recordings(instrument.notes, sources_directory / instrument.slug)
    notes = [recording.note for recording in instrument.notes]
    lowest, highest = min(notes), max(notes)
    logger.info("Cutting %d recordings of %s", len(notes), instrument.slug)
    recordings: list[AudioFrames] = []
    for note, path in tqdm(list(zip(notes, paths, strict=True)), desc=f"Cutting {instrument.slug}", leave=False):
        started = cut_from_onset(decode_recording(path, SAMPLE_RATE), ONSET_THRESHOLD, ONSET_MARGIN_SECONDS, SAMPLE_RATE)
        length = hold_seconds(note, lowest, highest, instrument.longest_seconds, instrument.shortest_seconds)
        recordings.append(limit_length(started, length, instrument.fade_seconds, SAMPLE_RATE))
    return notes, recordings


def shape_recordings(recordings: list[AudioFrames]) -> tuple[list[AudioFrames], float]:
    """Turns raw recordings into light ones: a single channel, the loudness of the other instruments, and no quiet tail.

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


def measure_tuning(notes: list[int], recordings: list[AudioFrames]) -> list[float]:
    """Measures how far each recording lies from its note, in cents, so the player can correct it."""
    return [round(measure_cents(recording, note, SAMPLE_RATE), 1) for note, recording in zip(notes, recordings, strict=True)]


def write_samples(
    notes: list[int], recordings: list[AudioFrames], cents: list[float], output_directory: Path
) -> tuple[SampleEntry, ...]:
    """Encodes each recording into the output directory and returns the entries that index them."""
    entries: list[SampleEntry] = []
    for note, recording, offset in zip(notes, recordings, cents, strict=True):
        file_name = SAMPLE_FILE_PATTERN.format(note=note)
        encode_mp3(recording, SAMPLE_RATE, MP3_QUALITY, output_directory / file_name)
        entries.append(SampleEntry(note=note, file=file_name, cents=offset))
    return tuple(entries)


def render_instrument(
    sound_font: Path, sources_directory: Path, instrument: Instrument, samples_directory: Path
) -> SampleManifest:
    """Renders the sample set of one instrument into its own folder: MP3 recordings of spaced notes plus a manifest that indexes them."""
    if isinstance(instrument, SoundFontInstrument):
        notes, raw = record_sound_font_notes(sound_font, instrument)
        source = f"{sound_font.name}, program {instrument.program}"
    else:
        notes, raw = cut_recorded_notes(instrument, sources_directory)
        source = instrument.source
    if instrument.tone_filter is not None:
        raw = [apply_tone_filter(recording, instrument.tone_filter, SAMPLE_RATE) for recording in raw]
    recordings, playback_gain = shape_recordings(raw)
    retune = isinstance(instrument, RecordedInstrument) and instrument.retune
    cents = measure_tuning(notes, recordings) if retune else [0.0] * len(notes)

    output_directory = samples_directory / instrument.slug
    logger.info("Encoding MP3 files into %s", output_directory)
    output_directory.mkdir(parents=True, exist_ok=True)
    for stale in output_directory.glob("*.mp3"):
        stale.unlink()
    entries = write_samples(notes, recordings, cents, output_directory)

    manifest = SampleManifest(
        source=source, sample_rate=SAMPLE_RATE, playback_gain=round(playback_gain, 3), samples=entries
    )
    manifest_path = output_directory / MANIFEST_FILE_NAME
    manifest_path.write_text(manifest.model_dump_json(by_alias=True, indent=4) + "\n", encoding="utf-8")
    return manifest


def render_instruments(
    sound_font: Path, sources_directory: Path, instruments: Sequence[Instrument], samples_directory: Path
) -> list[SampleManifest]:
    """Renders the sample sets of the given instruments, one folder each."""
    return [
        render_instrument(sound_font, sources_directory, instrument, samples_directory)
        for instrument in tqdm(instruments, desc="Instruments", unit="instrument")
    ]
