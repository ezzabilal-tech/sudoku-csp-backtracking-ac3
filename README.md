# CSP Sudoku Solver

An interactive, visually stunning, web-based and command-line Sudoku solver powered by **Constraint Satisfaction Problem (CSP)** heuristics. 

It implements **Backtracking Search** enhanced with **AC-3 (Arc Consistency)** constraint propagation, **Forward Checking (FC)**, and the **MRV (Minimum Remaining Values)** variable selection heuristic.

---

## 🚀 Live Demo & Deployment

This project is optimized for instant deployment on **Vercel** as a static website with zero configuration.

1. **Deploy to Vercel**: 
   - Import this repository into your Vercel Dashboard.
   - Click **Deploy**.
2. **Local Run**: 
   - Simply double-click `index.html` to open it in any web browser.
   - Or start a local server in the project folder:
     ```bash
     # Using Python
     python -m http.server 8000
     
     # Using Node.js
     npx serve .
     ```

---

## ✨ Features

- **Interactive 9x9 Board**: Click on any cell and input numbers (1-9) or delete values using backspace to input custom Sudoku puzzles.
- **Preset Puzzles**: Load standard puzzles directly from the UI (Easy, Medium, Hard, Very Hard) matching the core dataset.
- **Solve Instantly**: Solves any valid Sudoku puzzle in less than **10ms**.
- **Real-Time Visualization**: Animate the solver step-by-step. See AC-3 propagate constraints and backtrack in real time!
  - 🟡 **Yellow**: Active cell selection using the MRV heuristic.
  - 🔵 **Blue**: The solver trying a potential value.
  - 🔴 **Red**: Conflict detected during Forward Checking (domain wipeout).
  - 💗 **Pink**: Conflict detected during AC-3 constraint propagation.
  - 🟢 **Green**: Value passes all constraints and advances recursively.
- **Speed Slider**: Control the step-by-step visualization delay from `10ms` to `1000ms`.
- **Live Stats Dashboard**: Track solver performance:
  - Total **Backtrack Calls**
  - Total **Backtrack Failures**
  - **Execution Time** (in milliseconds)
  - Interactive step-by-step logs console.

---

## 🧠 Algorithmic Framework

Sudoku is treated as a CSP with the following components:
1. **Variables ($X$):** The 81 grid cells $(r, c)$ where $r, c \in [0, 8]$.
2. **Domains ($D$):** Possible values $\{1, 2, 3, 4, 5, 6, 7, 8, 9\}$ for empty cells, or a single pre-assigned value $\{digit\}$ for clues.
3. **Constraints ($C$):** All peers (cells in the same row, column, or 3x3 box) must have distinct values ($X_i \neq X_j$).

### Heuristics Applied:
* **AC-3 (Arc Consistency 3)**: Whenever a domain is updated, AC-3 propagates constraints to adjacent arcs in a queue. If any domain is reduced to zero, it signals a conflict early.
* **MRV Heuristic**: When choosing the next cell to solve, the algorithm selects the cell with the fewest remaining candidate values. This dramatically reduces the branching factor.
* **Forward Checking**: Looks ahead during the backtracking process to prune conflicting values from peer domains immediately.

---

## 🐍 Python CLI Version

The original command-line solver logic is located in [sudoku_solver.py](sudoku_solver.py). It runs the algorithm on Easy, Medium, Hard, and Very Hard puzzles and prints the statistics directly to the terminal.

To run the Python version:
```bash
python sudoku_solver.py
```

---

## 📁 Repository Structure

- `index.html`: The structural layout for the web app UI.
- `style.css`: Modern responsive styling and visualization animations.
- `solver.js`: Pure JavaScript ported solver engine & UI logic.
- `sudoku_solver.py`: The original Python CLI solver script.
- `README.md`: Project documentation.
