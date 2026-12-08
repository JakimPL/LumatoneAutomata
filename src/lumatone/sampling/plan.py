from typing import Final

LOWEST_NOTE: Final = 21
HIGHEST_NOTE: Final = 108
NOTE_STEP: Final = 3
LONGEST_HOLD_SECONDS: Final = 4.0
SHORTEST_HOLD_SECONDS: Final = 1.5
RELEASE_SECONDS: Final = 0.6
SETTLE_SECONDS: Final = 1.5
VELOCITY: Final = 80
SAMPLE_RATE: Final = 44100
SYNTH_GAIN: Final = 0.5
PIANO_PROGRAM: Final = 0
TARGET_PEAK: Final = 0.9
MP3_QUALITY: Final = 5
MANIFEST_FILE_NAME: Final = "manifest.json"
SAMPLE_FILE_PATTERN: Final = "piano-{note:03d}.mp3"


def list_sampled_notes(lowest_note: int, highest_note: int, note_step: int) -> list[int]:
    """Lists the MIDI notes to record, evenly spaced so the page reaches every note in between by a small pitch shift."""
    return list(range(lowest_note, highest_note + 1, note_step))


def hold_seconds(note: int, lowest_note: int, highest_note: int, longest: float, shortest: float) -> float:
    """Returns how long a key stays pressed in its recording. Low strings ring longest, so the time shrinks toward the top of the keyboard."""
    position = (note - lowest_note) / (highest_note - lowest_note)
    return longest + (shortest - longest) * position
