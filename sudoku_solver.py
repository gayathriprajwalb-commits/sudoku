"""
SUDOKU SOLVER — DMS / CSP ENGINE
================================
Constraint Satisfaction Problem solver using:
- Minimum Remaining Values (MRV) heuristic
- Forward checking (peer domain pruning)
- Singleton propagation (fixed-point closure)
- Backtracking search
"""

from copy import deepcopy

# Build 81-cell neighborhood graph
NEIGHBORS = {}
for r in range(9):
    for c in range(9):
        peers = set()
        # Row peers
        for i in range(9):
            if i != c:
                peers.add((r, i))
        # Column peers
        for i in range(9):
            if i != r:
                peers.add((i, c))
        # 3x3 box peers
        br, bc = (r // 3) * 3, (c // 3) * 3
        for dr in range(3):
            for dc in range(3):
                nr, nc = br + dr, bc + dc
                if (nr, nc) != (r, c):
                    peers.add((nr, nc))
        NEIGHBORS[(r, c)] = peers


def parse_puzzle(puzzle_str):
    """Parses a 9x9 grid string or digits into a domains dictionary {(r, c): set(digits)}."""
    tokens = []
    for line in puzzle_str.strip().splitlines():
        for item in line.split():
            tokens.append(int(item))
    if len(tokens) != 81:
        tokens = [int(c) for c in puzzle_str if c.isdigit()]

    domains = {}
    for idx, val in enumerate(tokens):
        r = idx // 9
        c = idx % 9
        if val != 0:
            domains[(r, c)] = {val}
        else:
            domains[(r, c)] = set(range(1, 10))
    return domains


def is_solved(domains):
    """Returns True if every cell has an assigned value (domain size 1)."""
    if domains is None:
        return False
    return all(len(d) == 1 for d in domains.values())


def select_mrv(domains):
    """Minimum Remaining Values: returns unassigned cell with smallest domain."""
    unassigned = [cell for cell, d in domains.items() if len(d) > 1]
    if not unassigned:
        return None
    return min(unassigned, key=lambda cell: len(domains[cell]))


def forward_check(domains, cell, value):
    """Assigns value to cell and eliminates it from all neighbors. Returns None on contradiction."""
    new_domains = {k: set(v) for k, v in domains.items()}
    new_domains[cell] = {value}
    for neighbor in NEIGHBORS[cell]:
        if value in new_domains[neighbor]:
            new_domains[neighbor] = new_domains[neighbor] - {value}
            if len(new_domains[neighbor]) == 0:
                return None
    return new_domains


def propagate_singles(domains, stats=None):
    """
    Fixed-point closure: repeatedly prunes known singles from neighbor domains.
    Updates stats['forced'] with the count of cells newly reduced to a single value.
    Returns None if any domain becomes empty (contradiction).
    """
    if stats is None:
        stats = {"forced": 0}

    if any(len(d) == 0 for d in domains.values()):
        return None

    domains = {k: set(v) for k, v in domains.items()}
    queue = [cell for cell, d in domains.items() if len(d) == 1]
    processed = set()

    while queue:
        cell = queue.pop(0)
        if cell in processed:
            continue
        processed.add(cell)

        val = next(iter(domains[cell]))
        for neighbor in NEIGHBORS[cell]:
            if val in domains[neighbor]:
                domains[neighbor] = domains[neighbor] - {val}
                size = len(domains[neighbor])
                if size == 0:
                    return None
                if size == 1:
                    stats["forced"] += 1
                    queue.append(neighbor)

    return domains


def solve(domains):
    """
    CSP Backtracking DFS with MRV, forward checking, and propagation.
    Returns (solved_domains, nodes_explored) or None if unsolvable.
    """
    nodes = 0

    def backtrack(curr_domains):
        nonlocal nodes
        nodes += 1

        stats = {"forced": 0}
        curr_domains = propagate_singles(curr_domains, stats)
        if curr_domains is None:
            return None

        if is_solved(curr_domains):
            return curr_domains

        cell = select_mrv(curr_domains)
        if cell is None:
            return None

        for val in sorted(curr_domains[cell]):
            reduced = forward_check(curr_domains, cell, val)
            if reduced is None:
                continue
            res = backtrack(reduced)
            if res is not None:
                return res
        return None

    result = backtrack(deepcopy(domains))
    if result is None:
        return None
    return result, nodes
