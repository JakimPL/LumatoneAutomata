import mido
from music21 import midi

from lumatone.constants import QUARTER_NOTE_DURATION, NOTES


def create_midi(notes, path, tempo: int = 90):
    mid = mido.MidiFile()
    track = mido.MidiTrack()
    mid.tracks.append(track)

    tempo = mido.bpm2tempo(tempo)
    track.append(mido.MetaMessage('set_tempo', tempo=tempo))

    for chord in notes:
        chord = [note for note in chord if 0 <= note < 127]
        velocity = 64 // len(chord) if chord else 64
        for note in chord:
            track.append(mido.Message('note_on', note=note, velocity=velocity, time=0))

        first_note = True
        for note in chord:
            if first_note:
                track.append(mido.Message('note_off', note=note, velocity=velocity, time=QUARTER_NOTE_DURATION))
                first_note = False
            else:
                track.append(mido.Message('note_off', note=note, velocity=velocity, time=0))

    mid.save(path)


def play_midi(path):
    mf = midi.MidiFile()
    mf.open(path)
    mf.read()
    mf.close()
    s = midi.translate.midiFileToStream(mf)
    s.show('midi')


def get_note_name(value):
    key = (value - 57) % 12
    octave = (value - 57) // 12 + 5
    return f"{NOTES[key]}{octave}"
