import random
from collections import deque
from typing import Optional, List, Tuple, Union

import matplotlib.pyplot as plt
import numpy as np
from matplotlib.patches import RegularPolygon

from lumatone.layout import Layout
from lumatone.music import get_note_name
from lumatone.rules import Rule, default_rule, generic_rule


class HexGrid:
    DIRECTIONS = [
        np.array(direction)
        for direction in [
            (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0)
        ]
    ]

    def __init__(
            self,
            layout: Layout,
            initial_state: Optional[List[Tuple[int, int]]] = None,
            rule: Optional[Union[str, Rule]] = None
    ):
        self.rows = layout.rows
        self.columns = layout.columns
        self.layout = layout

        self.grid = np.zeros((self.rows, self.columns), dtype=int)
        if initial_state:
            for r, c in initial_state:
                self.grid[r, c] = 1

        self.rule = self.get_rule(rule)
        self.history = deque([], maxlen=1000)

    @staticmethod
    def get_rule(rule: Optional[Union[str, Rule]] = None):
        if rule is None:
            return default_rule
        if isinstance(rule, str):
            return generic_rule(rule)
        elif callable(rule):
            return rule
        else:
            raise ValueError("Invalid rule, expected either function or string.")

    def get_neighbors(self, r, c):
        neighbors = []
        tile = np.array((r, c))
        for direction in self.DIRECTIONS:
            nr, nc = direction + tile
            if 0 <= nr < self.rows and 0 <= nc < self.columns:
                neighbors.append((nr, nc))
        return neighbors

    def update(self):
        self.history.append(self.grid.copy())
        new_grid = self.grid.copy()
        for r in range(self.rows):
            for c in range(self.columns):
                neighbors = {
                    (r - nr, c - nc): self.grid[nr, nc]
                    for nr, nc in self.get_neighbors(r, c)
                }

                new_grid[r, c] = self.rule(self.grid[r, c], neighbors)

        self.grid = new_grid

    def revert(self):
        if len(self.history) > 1:
            self.history.pop()
            self.grid = self.history[-1].copy()

    def reset(self):
        self.grid = np.zeros((self.rows, self.columns), dtype=int)
        self.history.clear()

    def plot_hex_grid(self):
        fig, ax = plt.subplots(1, figsize=(10, 10))
        ax.set_aspect('equal')
        ax.set_xticks([])
        ax.set_yticks([])
        ax.axis('off')

        for r in range(self.rows):
            for c in range(self.columns):
                condition = bool(self.grid[r, c])
                color = 'black' if condition else 'white'
                text_color = 'white' if condition else 'black'
                x = np.sqrt(3) * (c + 0.5 * r)
                y = r * 1.5
                ax.add_patch(RegularPolygon(
                    (x, y), numVertices=6, radius=1,
                    orientation=float(np.radians(60)),
                    facecolor=color, edgecolor='k'
                ))
                note_value = self.layout.get_note_value(r, c)
                note_name = get_note_name(note_value)
                plt.text(
                    x, y, note_name,
                    horizontalalignment='center',
                    verticalalignment='center',
                    color=text_color,
                    fontsize=8
                )

        plt.xlim([-1, np.sqrt(3) * (self.columns + 0.5 * self.rows) - 1.5])
        plt.ylim([-1, self.rows * 1.5])
        plt.show()

    def get_note_values(self):
        return [
            self.layout.get_note_value(r, c)
            for r, c in self.get_active_cells()
        ]

    def get_active_cells(self):
        return [
            (r, c)
            for r in range(self.rows) for c in range(self.columns)
            if self.grid[r, c]
        ]

    def randomize(self, density: float = 0.2):
        total_cells = self.rows * self.columns
        num_active_cells = round(density * total_cells)
        flat_grid = [1] * num_active_cells + [0] * (total_cells - num_active_cells)
        random.shuffle(flat_grid)
        self.grid = np.array(flat_grid).reshape(self.rows, self.columns)
