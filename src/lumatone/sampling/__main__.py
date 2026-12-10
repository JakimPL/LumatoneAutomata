import argparse
import logging
from pathlib import Path

from lumatone.sampling.catalog import INSTRUMENTS, INSTRUMENTS_BY_SLUG
from lumatone.sampling.models import RenderArguments
from lumatone.sampling.pipeline import render_instruments

logger = logging.getLogger(__name__)


def read_arguments() -> RenderArguments:
    """Reads and validates the command line."""
    parser = argparse.ArgumentParser(
        prog="python -m lumatone.sampling",
        description="Render the instrument samples the web page plays from a General MIDI sound font and downloaded recordings.",
    )
    parser.add_argument("--sound-font", type=Path, required=True, help="Path to the .sf2 sound font file.")
    parser.add_argument(
        "--source-directory",
        type=Path,
        required=True,
        help="Directory that keeps the downloaded recordings between runs, one folder per instrument.",
    )
    parser.add_argument(
        "--output-directory",
        type=Path,
        required=True,
        help="Directory that receives one folder of MP3 files and manifest.json per instrument.",
    )
    parser.add_argument(
        "--instrument",
        dest="instruments",
        action="append",
        choices=list(INSTRUMENTS_BY_SLUG),
        help="Instrument to render; repeat to render several. Renders every instrument when left out.",
    )
    namespace = vars(parser.parse_args())
    namespace["instruments"] = tuple(namespace["instruments"] or INSTRUMENTS_BY_SLUG)
    return RenderArguments.model_validate(namespace)


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    arguments = read_arguments()
    instruments = [instrument for instrument in INSTRUMENTS if instrument.slug in arguments.instruments]
    manifests = render_instruments(
        arguments.sound_font, arguments.source_directory, instruments, arguments.output_directory
    )
    logger.info("Rendered %d instruments", len(manifests))


if __name__ == "__main__":
    main()
