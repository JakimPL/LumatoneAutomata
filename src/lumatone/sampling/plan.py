from typing import Final

LOWEST_NOTE: Final = 21
HIGHEST_NOTE: Final = 108
NOTE_STEP: Final = 3
SETTLE_SECONDS: Final = 1.5
VELOCITY: Final = 80
SAMPLE_RATE: Final = 44100
SYNTH_GAIN: Final = 0.5
TARGET_LOUDNESS: Final = 0.149
LOUDNESS_SECONDS: Final = 0.5
PEAK_CEILING: Final = 0.95
TAIL_THRESHOLD: Final = 0.001
TAIL_FADE_SECONDS: Final = 0.05
ONSET_THRESHOLD: Final = 0.02
ONSET_MARGIN_SECONDS: Final = 0.003
MP3_QUALITY: Final = 2
MANIFEST_FILE_NAME: Final = "manifest.json"
SAMPLE_FILE_PATTERN: Final = "{note:03d}.mp3"


def list_sampled_notes(lowest_note: int, highest_note: int, note_step: int) -> list[int]:
    """Lists the MIDI notes to record, evenly spaced so the page reaches every note in between by a small pitch shift."""
    return list(range(lowest_note, highest_note + 1, note_step))


def hold_seconds(note: int, lowest_note: int, highest_note: int, longest: float, shortest: float) -> float:
    """Returns how long a key stays pressed in its recording. Low notes ring longest, so the time shrinks toward the top of the keyboard."""
    position = (note - lowest_note) / (highest_note - lowest_note)
    return longest + (shortest - longest) * position
