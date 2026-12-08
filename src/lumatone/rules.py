from typing import Dict, Tuple, Callable, List

Rule = Callable[[bool, Dict[Tuple[int, int], bool]], bool]


def default_rule(alive: bool, neighbors: Dict[Tuple[int, int], bool]) -> bool:
    alive_neighbors = sum(neighbors.values())
    return alive_neighbors == 2


def parse_rule(rule: str) -> List[int]:
    collection = []
    elements = rule.strip().split(",")
    for element in elements:
        if "-" in element:
            start, end = element.split("-")
            collection.extend(range(int(start), int(end) + 1))
        elif element:
            collection.append(int(element))

    return collection


def generic_rule(rule: str) -> Rule:
    alive_elements, dead_elements = map(parse_rule, rule.split(";"))

    def rule_function(alive: bool, neighbors: Dict[Tuple[int, int], bool]) -> bool:
        alive_neighbors = sum(neighbors.values())
        return any((
            alive and alive_neighbors in alive_elements,
            not alive and alive_neighbors in dead_elements
        ))

    return rule_function
