import copy
from typing import Optional
backtrack_calls    = 0  
backtrack_failures = 0  
def parse_board(lines: list) -> dict:
    domains = {}
    for r, line in enumerate(lines):
        line = line.strip()
        for c, ch in enumerate(line):
            digit = int(ch)
            if digit == 0:
                domains[(r, c)] = list(range(1, 10))  
            else:
                domains[(r, c)] = [digit]             
    return domains


def board_from_domains(domains: dict) -> list:
    """Flatten solved domains back into a 9x9 grid."""
    grid = [[0] * 9 for _ in range(9)]
    for (r, c), vals in domains.items():
        grid[r][c] = vals[0] if len(vals) == 1 else 0
    return grid

def print_board(grid: list, title: str = "") -> None:
    if title:
        print(f"\n{'='*37}")
        print(f"  {title}")
        print(f"{'='*37}")
    print("+-------+-------+-------+")
    for r in range(9):
        row_str = "| "
        for c in range(9):
            row_str += str(grid[r][c]) + " "
            if c in (2, 5):
                row_str += "| "
        row_str += "|"
        print(row_str)
        if r in (2, 5):
            print("+-------+-------+-------+")
    print("+-------+-------+-------+")

def get_peers(cell: tuple) -> set:
    r, c = cell
    peers = set()

    # Same row
    for cc in range(9):
        if cc != c:
            peers.add((r, cc))

    # Same column
    for rr in range(9):
        if rr != r:
            peers.add((rr, c))

    # Same 3x3 box
    box_r, box_c = 3 * (r // 3), 3 * (c // 3)
    for rr in range(box_r, box_r + 3):
        for cc in range(box_c, box_c + 3):
            if (rr, cc) != cell:
                peers.add((rr, cc))

    return peers
PEERS = {
    (r, c): get_peers((r, c))
    for r in range(9) for c in range(9)
}


def get_arcs() -> list:

    arcs = []
    for cell in PEERS:
        for peer in PEERS[cell]:
            arcs.append((cell, peer))
    return arcs

def revise(domains: dict, xi: tuple, xj: tuple) -> bool:
    revised = False
    if len(domains[xj]) == 1:        
        val = domains[xj][0]
        if val in domains[xi]:
            domains[xi].remove(val)
            revised = True
    return revised


def ac3(domains: dict) -> bool:
    queue = list(get_arcs())       

    while queue:
        xi, xj = queue.pop(0)      

        if revise(domains, xi, xj):
            if len(domains[xi]) == 0:
                return False      
            for xk in PEERS[xi]:
                if xk != xj:
                    queue.append((xk, xi))

    return True

def forward_check(domains: dict, cell: tuple, value: int):

    new_domains = copy.deepcopy(domains)
    new_domains[cell] = [value]          

    for peer in PEERS[cell]:
        if len(new_domains[peer]) > 1:    
            if value in new_domains[peer]:
                new_domains[peer].remove(value)
                if len(new_domains[peer]) == 0:
                    return None           
    return new_domains

def select_unassigned_variable(domains: dict):
    unassigned = [
        cell for cell, vals in domains.items() if len(vals) > 1
    ]
    if not unassigned:
        return None  
    return min(unassigned, key=lambda cell: len(domains[cell]))
def backtrack(domains: dict):
    global backtrack_calls, backtrack_failures
    backtrack_calls += 1
    cell = select_unassigned_variable(domains)
    if cell is None:
        return domains          
    for value in list(domains[cell]):
        new_domains = forward_check(domains, cell, value)
        if new_domains is None:
            continue         
        ac3_domains = copy.deepcopy(new_domains)
        if not ac3(ac3_domains):
            continue           
        result = backtrack(ac3_domains)
        if result is not None:
            return result     
    backtrack_failures += 1
    return None
def solve(board_lines: list, title: str) -> None:
    global backtrack_calls, backtrack_failures
    backtrack_calls    = 0
    backtrack_failures = 0
    domains = parse_board(board_lines)
    original_grid = board_from_domains(domains)
    print_board(original_grid, f"{title} - Original")
    if not ac3(domains):
        print("  [!] Initial AC-3 detected contradiction. Puzzle unsolvable.\n")
        return
    result = backtrack(domains)
    if result is None:
        print("  [!] No solution found.\n")
    else:
        solved_grid = board_from_domains(result)
        print_board(solved_grid, f"{title} - Solved")
    print(f"\n  Statistics for {title}:")
    print(f"    BACKTRACK calls   : {backtrack_calls}")
    print(f"    BACKTRACK failures: {backtrack_failures}")
    print()
EASY = [
    "004030050",
    "609400000",
    "005100489",
    "000060930",
    "300807002",
    "026040000",
    "453009600",
    "000004705",
    "090050200",
]
MEDIUM = [
    "530070000",
    "600195000",
    "098000060",
    "800060003",
    "400803001",
    "700020006",
    "060000280",
    "000419005",
    "000080079",
]
HARD = [
    "400000805",
    "030000000",
    "000700000",
    "020000060",
    "000080400",
    "000010000",
    "000603070",
    "500200000",
    "104000000",
]
VERY_HARD = [
    "100007090",
    "030020008",
    "009600500",
    "005300900",
    "010080002",
    "600004000",
    "300000010",
    "040000007",
    "007000300",
]
if __name__ == "__main__":
    print("\n" + "#" * 37)
    print("#   SUDOKU  CSP  SOLVER              #")
    print("#   Backtracking + AC-3 + FC + MRV   #")
    print("#" * 37)
    solve(EASY,      "Easy      (easy.txt)")
    solve(MEDIUM,    "Medium    (medium.txt)")
    solve(HARD,      "Hard      (hard.txt)")
    solve(VERY_HARD, "Very Hard (veryhard.txt)")