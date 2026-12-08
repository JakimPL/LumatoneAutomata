from typing import Tuple, List
import json
import numpy as np
import pygame
import pyperclip

from lumatone.constants import COLOR_BLACK, COLOR_WHITE, COLOR_GRAY, COLOR_YELLOW, COLOR_DARK_YELLOW, SCREEN_WIDTH, SCREEN_HEIGHT, HEX_SIZE, OUTLINE_SIZE
from lumatone.grid import HexGrid
from lumatone.layout import LayoutFactory
from lumatone.music import get_note_name
from lumatone.synth import get_synth, play_chord

RULE = "3,4;2"
ROWS = 7
COLUMNS = 7
INTERVALS = [2, 2, 1, 2, 2, 3, 2, 2, 1, 2, 2, 2, 1]
INTERVALS = [2, 2, 3, 2, 3 ]
COEFFICIENTS = (3, -2)
DENSITY = 0.1


def calculate_center(grid: HexGrid, hex_size: int) -> Tuple[float, float]:
    x_center = SCREEN_WIDTH / 2 - hex_size * np.sqrt(3) * (grid.columns + 0.5 * grid.rows - 1.5) / 2
    y_center = SCREEN_HEIGHT / 2 - hex_size * 1.5 * (grid.rows - 1) / 2
    return x_center, y_center


def get_hex_coordinates(r: int, c: int, hex_size: int, center: Tuple[float, float]) -> Tuple[float, float]:
    x_center, y_center = center
    return hex_size * np.sqrt(3) * (c + 0.5 * r) + x_center, hex_size * 1.5 * r + y_center


def check_hover(x: float, y: float, mx: int, my: int, hex_size: int) -> bool:
    return np.linalg.norm(np.array([mx, my]) - np.array([x, y])) <= hex_size


def get_notes(grid: HexGrid) -> List[int]:
    notes = []
    for r in range(grid.rows):
        for c in range(grid.columns):
            note_value = grid.layout.get_note_value(r, c)
            if grid.grid[r, c] and 0 <= note_value < 128:
                notes.append(note_value)

    return sorted(set(notes))


def main() -> None:
    synth, sfid = get_synth()

    layout_factory = LayoutFactory(
        rows=ROWS,
        columns=COLUMNS,
        intervals=INTERVALS,
        coefficients=COEFFICIENTS
    )

    layout = layout_factory.get_layout()
    grid = HexGrid(layout, rule=RULE)

    hex_size = HEX_SIZE
    center = calculate_center(grid, hex_size)

    pygame.init()
    screen = pygame.display.set_mode((SCREEN_WIDTH, SCREEN_HEIGHT))
    font = pygame.font.Font(None, 24)

    running = True
    try:
        while running:
            hover = None
            left_button = pygame.mouse.get_pressed()[0]
            right_button = pygame.mouse.get_pressed()[2]
            mx, my = pygame.mouse.get_pos()

            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    running = False
                elif event.type == pygame.MOUSEBUTTONDOWN:
                    if event.button == 4:
                        hex_size = min(hex_size + 1, 100)
                    elif event.button == 5:
                        hex_size = max(hex_size - 1, 10)
                    center = calculate_center(grid, hex_size)
                if left_button or right_button:
                    for r in range(grid.rows):
                        for c in range(grid.columns):
                            x, y = get_hex_coordinates(r, c, hex_size, center)
                            if check_hover(x, y, mx, my, hex_size):
                                if right_button:
                                    grid.grid[r, c] = 0
                                elif left_button:
                                    grid.grid[r, c] = 1

                elif event.type == pygame.KEYDOWN:
                    if event.key == pygame.K_SPACE:
                        grid.update()
                        notes = get_notes(grid)
                        play_chord(synth, notes)
                    elif event.key == pygame.K_RETURN:
                        active_cells = grid.get_active_cells()
                        pyperclip.copy(str(active_cells))
                    elif event.key == pygame.K_BACKSPACE:
                        grid.reset()
                    elif event.key == pygame.K_r:
                        grid.randomize(DENSITY)
                    elif event.key == pygame.K_LEFT:
                        grid.revert()
                    elif event.key == pygame.K_RIGHT:
                        grid.update()
                    elif event.key == pygame.K_c:
                        data = {
                            "rows": grid.rows,
                            "columns": grid.columns,
                            "intervals": layout.intervals,
                            "coefficients": layout.coefficients,
                            "rule": RULE,
                            "notes": grid.get_active_cells()
                        }
                        pyperclip.copy(json.dumps(data, indent=4))
                        print("Copied to clipboard.")
                    elif event.key == pygame.K_ESCAPE:
                        running = False

            screen.fill(COLOR_GRAY)
            mx, my = pygame.mouse.get_pos()

            for r in range(grid.rows):
                for c in range(grid.columns):
                    condition = bool(grid.grid[r, c])
                    color = COLOR_BLACK if condition else COLOR_WHITE
                    outline_color = COLOR_WHITE if condition else COLOR_BLACK
                    x, y = get_hex_coordinates(r, c, hex_size, center)

                    length = hex_size - OUTLINE_SIZE
                    hexagon = [
                        (x + length * np.sin(angle), y + length * np.cos(angle))
                        for angle in np.linspace(0, 2 * np.pi, 6, endpoint=False)
                    ]

                    if hover is None and check_hover(x, y, mx, my, hex_size):
                        color = COLOR_DARK_YELLOW if condition else COLOR_YELLOW
                        outline_color = COLOR_WHITE if condition else COLOR_BLACK
                        hover = r, c

                    pygame.draw.polygon(screen, color, hexagon)
                    pygame.draw.polygon(screen, outline_color, hexagon, OUTLINE_SIZE)
                    note_value = grid.layout.get_note_value(r, c)
                    note_name = get_note_name(note_value)
                    text = font.render(note_name, True, outline_color)
                    text_pos = text.get_rect(center=(x, y))
                    screen.blit(text, text_pos)

            pygame.display.flip()
    except KeyboardInterrupt:
        running = False
    finally:
        synth.delete()
        pygame.quit()


if __name__ == "__main__":
    main()
