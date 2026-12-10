# Lumatone Automata

A web page that turns a picture of the Lumatone, a 280-key hexagonal keyboard, into a musical cellular automaton. Each key is a note. You light keys, and each generation of the automaton plays as a chord on a sampled piano or another instrument of your choice. The page works on desktop and mobile, and it fits on one screen.

The page lives in the `web` folder. It is a set of static files: HTML, CSS, JavaScript modules and a configuration file. The instrument recordings are not stored in the repository; one command downloads their sources and renders them into `web/samples` (see [Instrument samples](#instrument-samples)).

## Running the page

Render the instrument samples first (see [Instrument samples](#instrument-samples)). Without them the page plays its built-in synthesizer.

Any static web server works. With Python:

```bash
python3 -m http.server 8000 --directory web
```

Then open <http://localhost:8000>. Opening `index.html` straight from disk will not work, because browsers block loading modules and sound files that way.

The page loads its typeface from Google Fonts. Without a connection it uses a similar system font.

## Hosting

Render the instrument samples, then upload the contents of the `web` folder, `web/samples` included, to any static host. On cPanel, for example, copy them into `public_html` or a subfolder of it with the File Manager. No Python or Node application is needed on the server.

Upload the whole folder each time, the hidden `.htaccess` file included; the File Manager shows it after you turn on Show Hidden Files in its settings. On Apache and LiteSpeed hosts that file makes browsers check for a newer page and newer scripts on every visit, so an update reaches visitors at once.

## Using the page

| Input | Action |
|---|---|
| Drag across keys | Light keys and hear their notes |
| Right mouse button drag | Turn keys off |
| Touch and drag | The first key touched flips, and the rest of the stroke follows it |
| Space | Play the lit keys; each further press advances one generation and plays it |
| A | Start or stop automatic playing |
| Right arrow | Advance one generation silently |
| Left arrow | Go back one generation |
| R | Light keys at random |
| Backspace | Turn all keys off |
| − and + | Slower and faster |
| T | Type a tempo (or click the number under − and +) |
| I | Choose the sound |
| M | Open the MIDI output and input |
| S | Open the settings |

On wide and tall screens the options sit next to the instrument. They hold the rule, the scale steps, the note mapping, the share of keys Random lights, and the arpeggio. The More button opens the advanced settings. On phones the More button opens the options and the advanced settings together.

The rule decides which keys are lit after each step. A key looks at its six neighbors: a lit key stays lit when the number of lit neighbors is in the first list, and a dark key lights up when it is in the second. Each case appears as a button with a small picture. In the advanced settings you can also type the rule as text, such as `3,4;2`.

## Sounds

Click the sound name on the black display, or press I, to choose the instrument. The instruments come in four groups: keys, plucked strings, mallets and synthesizers. A click switches the sound and plays one note of it, and the list stays open so you can compare instruments. The recorded instruments download the first time you pick them; a thin line under the name shows the progress. The synthesizers play at once. The page remembers your choice for the next visit.

On small screens the display leaves the sound out; there the Sound field under the More button opens the same list.

## MIDI

### Output

The page can also send its notes to a MIDI port, such as a hardware synthesizer, a software instrument or a DAW. Press the MIDI button on the instrument, press Find MIDI devices, and choose a port and a channel on the Output tab. The lamp on the MIDI button is blue while a port is in use, and red when a port or the permission needs your attention. Each tab has its own lamp too.

The advanced settings, behind the More button, hold two more choices. Also play the built-in sound keeps the piano of the page playing next to the MIDI notes. One note at a time is for a monophonic or duophonic synthesizer; set Arpeggio above 0 with it, so the notes follow each other. The page remembers all these choices and finds the ports again on the next visit.

### Input

A MIDI keyboard or controller can light keys too. Choose its port on the Input tab. Each note you play acts on every key with that pitch, the way a click does:

- when none or only some of those keys are lit, all of them light up and the note sounds once;
- when all of them are lit, they all turn off.

The page listens on every channel. Only pressing a key counts: how long you hold it and how hard you strike it make no difference. A note that no key on the screen plays does nothing.

When the input and the output are the same virtual port, the page ignores its own notes coming back.

MIDI works in Chrome, Edge and Firefox, on pages opened over https or at localhost.

- Chrome and Edge ask for permission to use your MIDI devices.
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

## Instrument samples

The page plays recordings from three free sources, one folder per instrument in `web/samples`:

| Instrument | Source |
|---|---|
| Piano, Harp | [Versilian Community Sample Library](https://github.com/sgossner/VCSL) (CC0) |
| Vibraphone | [University of Iowa Musical Instrument Samples](https://theremin.music.uiowa.edu/MIS.html) |
| Pizzicato, Music box | Fluid (R3) General MIDI sound font |

To render them again you need FluidSynth, ffmpeg and the sound font. On Debian or Ubuntu:

```bash
sudo apt install fluidsynth ffmpeg fluid-soundfont-gm
uv run python -m lumatone.sampling --sound-font /usr/share/sounds/sf2/FluidR3_GM.sf2 --source-directory sample-sources --output-directory web/samples
```

The first run downloads about 210 MB of original recordings into `sample-sources`, which git ignores; later runs reuse them. Add `--instrument piano` (repeatable) to render only some instruments. The command writes the MP3 files and the `manifest.json` index the page reads.

## Credits

The sources of the recordings and their terms are listed in [web/samples/NOTICE.md](web/samples/NOTICE.md).

Lumatone is a trademark of its owner. This project is an independent fan work and is not affiliated with it.
