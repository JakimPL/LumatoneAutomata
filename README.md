# Lumatone Automata

A web page that turns a picture of the Lumatone, a 280-key hexagonal keyboard, into a musical cellular automaton. Each key is a note. You light keys, and each generation of the automaton plays as a chord on a sampled piano. The page works on desktop and mobile, and it fits on one screen.

The page lives in the `web` folder. It is a set of static files: HTML, CSS, JavaScript modules, a configuration file and piano recordings. It needs no build step.

## Running the page

Any static web server works. With Python:

```bash
python3 -m http.server 8000 --directory web
```

Then open <http://localhost:8000>. Opening `index.html` straight from disk will not work, because browsers block loading modules and sound files that way.

The page loads its typeface from Google Fonts. Without a connection it uses a similar system font.

## Hosting

Upload the contents of the `web` folder to any static host. On cPanel, for example, copy them into `public_html` or a subfolder of it with the File Manager. No Python or Node application is needed on the server.

## Using the page

| Input | Action |
|---|---|
| Drag across keys | Light keys and hear their notes |
| Right mouse button drag | Turn keys off |
| Touch and drag | The first key touched flips, and the rest of the stroke follows it |
| Space | Play the lit keys; each further press advances one generation and plays it |
| P | Start or stop automatic playing |
| Right arrow | Advance one generation silently |
| Left arrow | Go back one generation |
| R | Light keys at random |
| Backspace | Turn all keys off |
| − and + | Slower and faster |
| T | Type a tempo (or click the number under − and +) |
| M | Open the MIDI output |
| S | Open the settings |
| Enter | Copy the lit keys |
| C | Copy the full setup as JSON |

On wide and tall screens the options sit next to the instrument. They hold the rule, the scale steps, the note mapping, the share of keys Random lights, and the arpeggio. The More button opens the advanced settings. On phones the More button opens the options and the advanced settings together.

The rule decides which keys are lit after each step. A key looks at its six neighbors: a lit key stays lit when the number of lit neighbors is in the first list, and a dark key lights up when it is in the second. Each case appears as a button with a small picture. In the advanced settings you can also type the rule as text, such as `3,4;2`.

## MIDI output

The page can also send its notes to a MIDI port, such as a hardware synthesizer, a software instrument or a DAW. Press the MIDI button on the instrument, press Find MIDI devices, and choose a port and a channel. The lamp on the MIDI button is blue while notes go to a port, and red when the port or the permission needs your attention.

The advanced settings, behind the More button, hold two more choices. Also play the built-in sound keeps the piano of the page playing next to the MIDI notes. One note at a time is for a monophonic or duophonic synthesizer; set Arpeggio above 0 with it, so the notes follow each other. The page remembers all these choices and finds the port again on the next visit.

MIDI works in Chrome, Edge and Firefox, on pages opened over https or at localhost.

- Chrome and Edge ask for permission to control your MIDI devices. The page only sends notes.
- Firefox first asks to install a small add-on that grants this site MIDI access. After you unplug a device and plug it back in, press Reconnect in the advanced settings.

To reach a DAW, send the notes to a virtual port: [loopMIDI](https://www.tobias-erichsen.de/software/loopmidi.html) on Windows, the IAC Driver on macOS, or Midi Through on Linux, connected to the DAW's input.

## Configuration

`web/config.json` sets the starting values: the key field (`lumatone`, or a `rhombus` with a chosen number of rows and columns), rule, scale steps, note mapping, center note, tempo, arpeggio, random fill, starting pattern, note labels and key colors. The page checks the file when it loads. When a value is invalid, the page stays on its loading message and the browser console names the value.

## Development

Requirements:

- [Node.js](https://nodejs.org/) 22 or newer, for the tests and the type check
- [uv](https://docs.astral.sh/uv/), for the sample generator

Install the tools once:

```bash
npm install
uv sync
```

Checks:

```bash
npm test             # unit tests in tests/web
npm run typecheck    # TypeScript checks the JavaScript in web/js
uv run mypy src      # type check of the sample generator
```

## Piano samples

The recordings in `web/samples` come from the Acoustic Grand Piano of the Fluid (R3) General MIDI sound font. To render them again you need FluidSynth, ffmpeg and the sound font. On Debian or Ubuntu:

```bash
sudo apt install fluidsynth ffmpeg fluid-soundfont-gm
uv run python -m lumatone.sampling --sound-font /usr/share/sounds/sf2/FluidR3_GM.sf2 --output-directory web/samples
```

The command writes the MP3 files and the `manifest.json` index the page reads.

## Credits

Fluid (R3) is Copyright © 2000-2002, 2008 Frank Wen and is released under the MIT license. The full notice is in [web/samples/NOTICE.md](web/samples/NOTICE.md).

Lumatone is a trademark of its owner. This project is an independent fan work and is not affiliated with it.
