from dataclasses import dataclass
from typing import Optional, List, Tuple

from lumatone.constants import ROWS, COLUMNS, DEFAULT_INTERVALS


@dataclass
class Layout:
    rows: int
    columns: int
    intervals: List[int]
    layout: List[int]
    coefficients: Tuple[int, int]
    min_value: int

    def get_note_value(self, r, c):
        x, y = self.coefficients
        return self.layout[c * x + r * y - self.min_value]


class LayoutFactory:
    def __init__(
            self,
            rows: int = ROWS,
            columns: int = COLUMNS,
            intervals: Optional[List[int]] = None,
            coefficients: Tuple[int, int] = (3, 4)
    ):
        self.rows = rows
        self.columns = columns
        self.intervals = DEFAULT_INTERVALS if intervals is None else intervals
        self.coefficients = coefficients

    def get_note_value(self, r, c):
        x, y = self.coefficients
        return c * x + r * y

    def get_layout(self):
        total_range = {
            self.get_note_value(r, c)
            for r in range(self.rows) for c in range(self.columns)
        }

        total = 0
        layout = []
        for i in range(0, max(total_range) - min(total_range) + 1):
            total += self.intervals[i % len(self.intervals)]
            layout.append(total)

        center = layout[len(layout) // 2]
        layout = [note - center + 64 for note in layout]

        return Layout(
            rows=self.rows,
            columns=self.columns,
            intervals=self.intervals,
            layout=layout,
            coefficients=self.coefficients,
            min_value=min(total_range)
        )
