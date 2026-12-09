# Lumatone

Cellular automata on a hexagonal grid laid out like an isomorphic keyboard (such as the Lumatone). Each cell is a note, and each generation of the automaton plays as a chord.

## Requirements

- [uv](https://docs.astral.sh/uv/)
- FluidSynth and the FluidR3 General MIDI sound font, installed at `/usr/share/sounds/sf2/FluidR3_GM.sf2`
- A clipboard tool for copying patterns (`xclip` or `xsel` on Linux)

On Debian or Ubuntu:

```bash
sudo apt install fluidsynth fluid-soundfont-gm xclip
```

## Installation

```bash
uv sync
```

## Usage

Start the interactive grid:

```bash
uv run lumatone
```

| Input             | Action                                        |
|-------------------|-----------------------------------------------|
| Left mouse drag   | Turn cells on                                 |
| Right mouse drag  | Turn cells off                                |
| Mouse wheel       | Zoom                                          |
| Space             | Advance one generation and play the chord     |
| Right arrow       | Advance one generation silently               |
| Left arrow        | Go back one generation                        |
| R                 | Fill the grid randomly                        |
| Backspace         | Clear the grid                                |
| Enter             | Copy the active cells to the clipboard        |
| C                 | Copy the full setup as JSON to the clipboard  |
| Escape            | Quit                                          |

### MIDI output

Each chord can also go to a MIDI port, such as a hardware synthesizer, a software instrument, or a DAW. Notes are held until the next chord starts.

```bash
uv run lumatone --list-midi-ports                   # show the MIDI outputs
uv run lumatone --midi-port "loopMIDI" --no-synth   # send to a port by name, part of its name or number
uv run lumatone --midi-port 1 --midi-channel 10     # choose the channel (1 to 16)
uv run lumatone --midi-virtual                      # create a virtual port named "Lumatone Automata"
```

`--midi-virtual` works on Linux and macOS and needs `python-rtmidi` (`uv pip install python-rtmidi`). Windows cannot create virtual ports from a program: create a loopback port with [loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html) or Windows MIDI Services and pass its name with `--midi-port`. On macOS the IAC Driver offers the same. With `--no-synth`, or when FluidSynth is missing and a MIDI port is given, the program plays through MIDI only.

## Web page

The `web` folder holds a browser version on a full 280-key Lumatone layout. Serve the folder and open it:

```bash
cd web
python -m http.server 8000
```

Then open http://localhost:8000. Under Settings › MIDI output, press Find MIDI devices, choose a port and a channel, and decide whether the page plays its own sound as well. For a monophonic or duophonic synthesizer, tick One note at a time and set Arpeggio above 0: otherwise the synthesizer hears the whole chord held at once and keeps sounding only its lowest or last note. The choice is remembered. MIDI needs Chrome, Edge or Firefox; browsers cannot create virtual ports, so use loopMIDI on Windows or the IAC Driver on macOS to reach a DAW.

## Notebooks

Open the notebooks, which turn a saved setup into a MIDI file:

```bash
uv run jupyter lab
```
