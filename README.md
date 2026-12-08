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

Open the notebooks, which turn a saved setup into a MIDI file:

```bash
uv run jupyter lab
```
