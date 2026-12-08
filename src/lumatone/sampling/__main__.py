import argparse
import logging
from pathlib import Path

from lumatone.sampling.models import RenderArguments
from lumatone.sampling.pipeline import render_sample_set

logger = logging.getLogger(__name__)


def read_arguments() -> RenderArguments:
    """Reads and validates the command line."""
    parser = argparse.ArgumentParser(
        prog="python -m lumatone.sampling",
        description="Render the piano samples the web page plays from a General MIDI sound font.",
    )
    parser.add_argument("--sound-font", type=Path, required=True, help="Path to the .sf2 sound font file.")
    parser.add_argument(
        "--output-directory",
        type=Path,
        required=True,
        help="Directory that receives the MP3 files and manifest.json.",
    )
    return RenderArguments.model_validate(vars(parser.parse_args()))


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    arguments = read_arguments()
    manifest = render_sample_set(arguments.sound_font, arguments.output_directory)
    logger.info("Rendered %d samples", len(manifest.samples))


if __name__ == "__main__":
    main()
