// Precomputed peers for all 81 Sudoku cells.
const PEERS = {};

function getPeers(r, c) {
    const peers = new Set();
    // Same row
    for (let cc = 0; cc < 9; cc++) {
        if (cc !== c) peers.add(`${r},${cc}`);
    }
    // Same column
    for (let rr = 0; rr < 9; rr++) {
        if (rr !== r) peers.add(`${rr},${c}`);
    }
    // Same 3x3 box
    const boxR = 3 * Math.floor(r / 3);
    const boxC = 3 * Math.floor(c / 3);
    for (let rr = boxR; rr < boxR + 3; rr++) {
        for (let cc = boxC; cc < boxC + 3; cc++) {
            if (rr !== r || cc !== c) {
                peers.add(`${rr},${cc}`);
            }
        }
    }
    return peers;
}

// Initialize PEERS
for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
        PEERS[`${r},${c}`] = getPeers(r, c);
    }
}

// Generate all arcs for AC-3
function getArcs() {
    const arcs = [];
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = `${r},${c}`;
            for (const peer of PEERS[cell]) {
                arcs.push([cell, peer]);
            }
        }
    }
    return arcs;
}

// Deep clone domains dictionary
function cloneDomains(domains) {
    const clone = {};
    for (const key in domains) {
        clone[key] = [...domains[key]];
    }
    return clone;
}

// Parse board grid/strings into initial domains
function parseBoard(boardArray) {
    const domains = {};
    for (let r = 0; r < 9; r++) {
        const line = boardArray[r];
        for (let c = 0; c < 9; c++) {
            const digit = parseInt(line[c], 10);
            if (digit === 0) {
                domains[`${r},${c}`] = [1, 2, 3, 4, 5, 6, 7, 8, 9];
            } else {
                domains[`${r},${c}`] = [digit];
            }
        }
    }
    return domains;
}

// Flatten domains back to 2D grid representation
function boardFromDomains(domains) {
    const grid = Array.from({ length: 9 }, () => Array(9).fill(0));
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const vals = domains[`${r},${c}`];
            grid[r][c] = vals.length === 1 ? vals[0] : 0;
        }
    }
    return grid;
}

// Revise function for AC-3
function revise(domains, xi, xj) {
    let revised = false;
    if (domains[xj].length === 1) {
        const val = domains[xj][0];
        const idx = domains[xi].indexOf(val);
        if (idx !== -1) {
            domains[xi].splice(idx, 1);
            revised = true;
        }
    }
    return revised;
}

// Standard AC-3 algorithm
function ac3(domains) {
    const queue = getArcs();
    while (queue.length > 0) {
        const [xi, xj] = queue.shift();
        if (revise(domains, xi, xj)) {
            if (domains[xi].length === 0) {
                return false;
            }
            for (const xk of PEERS[xi]) {
                if (xk !== xj) {
                    queue.push([xk, xi]);
                }
            }
        }
    }
    return true;
}

// Forward checking algorithm
function forwardCheck(domains, cell, value) {
    const newDomains = cloneDomains(domains);
    newDomains[cell] = [value];
    for (const peer of PEERS[cell]) {
        if (newDomains[peer].length > 1) {
            const idx = newDomains[peer].indexOf(value);
            if (idx !== -1) {
                newDomains[peer].splice(idx, 1);
                if (newDomains[peer].length === 0) {
                    return null;
                }
            }
        }
    }
    return newDomains;
}

// Select unassigned variable using MRV (Minimum Remaining Values) heuristic
function selectUnassignedVariable(domains) {
    let minCell = null;
    let minLen = Infinity;
    for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = `${r},${c}`;
            const len = domains[cell].length;
            if (len > 1) {
                if (len < minLen) {
                    minLen = len;
                    minCell = cell;
                }
            }
        }
    }
    return minCell;
}

// Global statistics matching Python script
let backtrackCalls = 0;
let backtrackFailures = 0;

// Standard recursive backtrack solver (instant solving)
function backtrack(domains) {
    backtrackCalls++;
    const cell = selectUnassignedVariable(domains);
    if (cell === null) {
        return domains;
    }
    const values = [...domains[cell]];
    for (const value of values) {
        const newDomains = forwardCheck(domains, cell, value);
        if (newDomains === null) {
            continue;
        }
        const ac3Domains = cloneDomains(newDomains);
        if (!ac3(ac3Domains)) {
            continue;
        }
        const result = backtrack(ac3Domains);
        if (result !== null) {
            return result;
        }
    }
    backtrackFailures++;
    return null;
}

// Generator-based recursive backtrack solver (step-by-step visualization)
function* solveGenerator(domains) {
    backtrackCalls++;
    const cell = selectUnassignedVariable(domains);
    if (cell === null) {
        yield { type: 'success', cell: null, value: null, domains };
        return domains;
    }

    yield { type: 'select', cell, domains: cloneDomains(domains) };

    const values = [...domains[cell]];
    for (const value of values) {
        yield { type: 'try-value', cell, value, domains: cloneDomains(domains) };

        const newDomains = forwardCheck(domains, cell, value);
        if (newDomains === null) {
            yield { type: 'fail-fc', cell, value, domains: cloneDomains(domains) };
            continue;
        }

        const ac3Domains = cloneDomains(newDomains);
        yield { type: 'ac3-start', cell, value, domains: ac3Domains };

        if (!ac3(ac3Domains)) {
            yield { type: 'fail-ac3', cell, value, domains: cloneDomains(domains) };
            continue;
        }

        yield { type: 'success-step', cell, value, domains: ac3Domains };

        const result = yield* solveGenerator(ac3Domains);
        if (result !== null) {
            return result;
        }

        yield { type: 'backtrack-step', cell, value, domains: cloneDomains(domains) };
    }

    backtrackFailures++;
    yield { type: 'fail-backtrack', cell, domains: cloneDomains(domains) };
    return null;
}

// Preset boards matching Python A5_Q3.py exactly
const PRESETS = {
    easy: [
        "004030050",
        "609400000",
        "005100489",
        "000060930",
        "300807002",
        "026040000",
        "453009600",
        "000004705",
        "090050200",
    ],
    medium: [
        "530070000",
        "600195000",
        "098000060",
        "800060003",
        "400803001",
        "700020006",
        "060000280",
        "000419005",
        "000080079",
    ],
    hard: [
        "400000805",
        "030000000",
        "000700000",
        "020000060",
        "000080400",
        "000010000",
        "000603070",
        "500200000",
        "104000000",
    ],
    veryHard: [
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
};

// UI Handling Script
document.addEventListener("DOMContentLoaded", () => {
    const boardEl = document.getElementById("sudoku-board");
    const presetSelect = document.getElementById("preset-select");
    const btnSolveInstantly = document.getElementById("btn-solve-instantly");
    const btnVisualize = document.getElementById("btn-visualize");
    const btnPause = document.getElementById("btn-pause");
    const btnReset = document.getElementById("btn-reset");
    const btnClear = document.getElementById("btn-clear");
    const speedSlider = document.getElementById("speed-slider");
    const speedValueEl = document.getElementById("speed-value");

    // Stat Elements
    const statCallsEl = document.getElementById("stat-calls");
    const statFailuresEl = document.getElementById("stat-failures");
    const statTimeEl = document.getElementById("stat-time");
    const statStatusEl = document.getElementById("stat-status");
    const statusMsgEl = document.getElementById("status-message");

    let initialBoardState = Array(9).fill("000000000");
    let currentDomains = {};
    let activeCell = null;
    let visualizerInterval = null;
    let visualizerGenerator = null;
    let isPaused = false;
    let speedMs = 100;

    // Build the Grid in DOM
    function initGrid() {
        boardEl.innerHTML = "";
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                const cellEl = document.createElement("div");
                cellEl.classList.add("cell");
                cellEl.dataset.r = r;
                cellEl.dataset.c = c;

                // Main Value Container
                const valEl = document.createElement("span");
                valEl.classList.add("cell-value");
                cellEl.appendChild(valEl);

                // Candidates Grid (Pencil Marks)
                const candidatesEl = document.createElement("div");
                candidatesEl.classList.add("candidates-grid");
                for (let val = 1; val <= 9; val++) {
                    const cSpan = document.createElement("span");
                    cSpan.innerText = val;
                    cSpan.dataset.val = val;
                    candidatesEl.appendChild(cSpan);
                }
                cellEl.appendChild(candidatesEl);

                // Subgrid borders (thick borders for 3x3 box edges)
                if (r === 2 || r === 5) cellEl.classList.add("border-bottom-thick");
                if (c === 2 || c === 5) cellEl.classList.add("border-right-thick");

                // Interaction
                cellEl.addEventListener("click", () => handleCellClick(cellEl));

                boardEl.appendChild(cellEl);
            }
        }
    }

    function handleCellClick(cellEl) {
        if (visualizerInterval) return; // Prevent editing during visualization
        if (activeCell) {
            activeCell.classList.remove("active");
        }
        activeCell = cellEl;
        cellEl.classList.add("active");
    }

    // Capture Keyboard Input
    document.addEventListener("keydown", (e) => {
        if (!activeCell || visualizerInterval) return;
        const r = parseInt(activeCell.dataset.r, 10);
        const c = parseInt(activeCell.dataset.c, 10);

        if (e.key >= "1" && e.key <= "9") {
            setCellValue(r, c, parseInt(e.key, 10), true);
        } else if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
            setCellValue(r, c, 0, false);
        } else if (e.key === "ArrowUp" && r > 0) {
            selectCell(r - 1, c);
        } else if (e.key === "ArrowDown" && r < 8) {
            selectCell(r + 1, c);
        } else if (e.key === "ArrowLeft" && c > 0) {
            selectCell(r, c - 1);
        } else if (e.key === "ArrowRight" && c < 8) {
            selectCell(r, c + 1);
        }
    });

    function selectCell(r, c) {
        const cellEl = boardEl.querySelector(`[data-r='${r}'][data-c='${c}']`);
        if (cellEl) handleCellClick(cellEl);
    }

    function setCellValue(r, c, val, isFixed) {
        const cellEl = boardEl.querySelector(`[data-r='${r}'][data-c='${c}']`);
        const valEl = cellEl.querySelector(".cell-value");
        if (val > 0) {
            valEl.innerText = val;
            cellEl.classList.add("assigned");
            if (isFixed) {
                cellEl.classList.add("fixed");
            } else {
                cellEl.classList.remove("fixed");
            }
        } else {
            valEl.innerText = "";
            cellEl.classList.remove("assigned", "fixed");
        }
        // Update local board representation
        const rowStr = initialBoardState[r];
        initialBoardState[r] = rowStr.substring(0, c) + val + rowStr.substring(c + 1);
        updateCandidatesFromBoardState();
    }

    function loadPreset(presetName) {
        stopVisualization();
        const preset = PRESETS[presetName] || Array(9).fill("000000000");
        initialBoardState = [...preset];
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                const digit = parseInt(preset[r][c], 10);
                setCellValue(r, c, digit, digit > 0);
            }
        }
        updateCandidatesFromBoardState();
        resetStats();
        statusMsgEl.innerText = `Loaded ${presetName ? presetName.toUpperCase() : 'Empty'} board.`;
    }

    function updateCandidatesFromBoardState() {
        const domains = parseBoard(initialBoardState);
        renderDomains(domains, false);
    }

    // Render current domain states to UI
    function renderDomains(domains, highlightAssignedOnly = false) {
        for (let r = 0; r < 9; r++) {
            for (let c = 0; c < 9; c++) {
                const cellKey = `${r},${c}`;
                const vals = domains[cellKey] || [];
                const cellEl = boardEl.querySelector(`[data-r='${r}'][data-c='${c}']`);
                const valEl = cellEl.querySelector(".cell-value");
                const candidatesEl = cellEl.querySelector(".candidates-grid");

                if (vals.length === 1) {
                    valEl.innerText = vals[0];
                    cellEl.classList.add("assigned");
                    candidatesEl.style.display = "none";
                } else {
                    valEl.innerText = "";
                    if (!highlightAssignedOnly) {
                        cellEl.classList.remove("assigned");
                        candidatesEl.style.display = "grid";
                        // Display active domain candidates
                        for (let v = 1; v <= 9; v++) {
                            const cSpan = candidatesEl.querySelector(`[data-val='${v}']`);
                            if (vals.includes(v)) {
                                cSpan.style.visibility = "visible";
                            } else {
                                cSpan.style.visibility = "hidden";
                            }
                        }
                    } else {
                        candidatesEl.style.display = "none";
                    }
                }
            }
        }
    }

    function resetStats() {
        statCallsEl.innerText = "0";
        statFailuresEl.innerText = "0";
        statTimeEl.innerText = "0ms";
        statStatusEl.innerText = "Ready";
        statStatusEl.className = "status-badge ready";
    }

    // Solve Instantly
    function solveInstantly() {
        stopVisualization();
        resetStats();
        backtrackCalls = 0;
        backtrackFailures = 0;

        const domains = parseBoard(initialBoardState);
        const startTime = performance.now();

        // Initial AC-3 Check
        if (!ac3(domains)) {
            const elapsed = (performance.now() - startTime).toFixed(1);
            statTimeEl.innerText = `${elapsed}ms`;
            statStatusEl.innerText = "Unsolvable";
            statStatusEl.className = "status-badge error";
            statusMsgEl.innerText = "Initial AC-3 detected contradiction. Puzzle unsolvable.";
            return;
        }

        const solution = backtrack(domains);
        const elapsed = (performance.now() - startTime).toFixed(1);

        statCallsEl.innerText = backtrackCalls;
        statFailuresEl.innerText = backtrackFailures;
        statTimeEl.innerText = `${elapsed}ms`;

        if (solution) {
            renderDomains(solution);
            statStatusEl.innerText = "Solved";
            statStatusEl.className = "status-badge success";
            statusMsgEl.innerText = "Puzzle solved successfully!";
        } else {
            statStatusEl.innerText = "Unsolvable";
            statStatusEl.className = "status-badge error";
            statusMsgEl.innerText = "No solution found.";
        }
    }

    // Visualize Step-By-Step
    function startVisualization() {
        if (visualizerInterval) return; // Already running
        resetStats();
        backtrackCalls = 0;
        backtrackFailures = 0;

        const domains = parseBoard(initialBoardState);

        // Initial AC-3 check
        if (!ac3(domains)) {
            statStatusEl.innerText = "Unsolvable";
            statStatusEl.className = "status-badge error";
            statusMsgEl.innerText = "Initial AC-3 detected contradiction. Puzzle unsolvable.";
            return;
        }

        visualizerGenerator = solveGenerator(domains);
        isPaused = false;
        btnVisualize.disabled = true;
        btnPause.disabled = false;
        btnPause.innerText = "Pause";
        statStatusEl.innerText = "Solving...";
        statStatusEl.className = "status-badge processing";
        statusMsgEl.innerText = "Visualizing constraint satisfaction solving...";

        runVisualizerLoop();
    }

    function runVisualizerLoop() {
        if (visualizerInterval) clearInterval(visualizerInterval);
        visualizerInterval = setInterval(() => {
            if (isPaused) return;

            const next = visualizerGenerator.next();
            
            // Update Stats counters on each step
            statCallsEl.innerText = backtrackCalls;
            statFailuresEl.innerText = backtrackFailures;

            if (next.done) {
                stopVisualization();
                const solution = next.value;
                if (solution) {
                    renderDomains(solution);
                    statStatusEl.innerText = "Solved";
                    statStatusEl.className = "status-badge success";
                    statusMsgEl.innerText = "Visualization finished! Puzzle solved.";
                } else {
                    statStatusEl.innerText = "Unsolvable";
                    statStatusEl.className = "status-badge error";
                    statusMsgEl.innerText = "Visualization finished! No solution exists.";
                }
                return;
            }

            const step = next.value;
            handleVisualizerStep(step);
        }, speedMs);
    }

    function handleVisualizerStep(step) {
        const { type, cell, value, domains } = step;

        // Clear previous visual highlights
        boardEl.querySelectorAll(".cell").forEach(c => {
            c.classList.remove("highlight-select", "highlight-try", "highlight-fc-fail", "highlight-ac3-fail", "highlight-success-step");
        });

        // Update domains values/pencil marks in real time
        renderDomains(domains);

        if (cell) {
            const [r, c] = cell.split(",").map(Number);
            const cellEl = boardEl.querySelector(`[data-r='${r}'][data-c='${c}']`);
            
            if (type === 'select') {
                cellEl.classList.add("highlight-select");
                statusMsgEl.innerText = `Selecting cell (${r+1}, ${c+1}) using MRV (domain size: ${domains[cell].length})`;
            } else if (type === 'try-value') {
                cellEl.classList.add("highlight-try");
                const valEl = cellEl.querySelector(".cell-value");
                valEl.innerText = value; // Preview try value
                cellEl.classList.add("assigned");
                statusMsgEl.innerText = `Trying value ${value} for cell (${r+1}, ${c+1})`;
            } else if (type === 'fail-fc') {
                cellEl.classList.add("highlight-fc-fail");
                statusMsgEl.innerText = `Forward Checking failed! Value ${value} causes domain wipeout in peers of (${r+1}, ${c+1})`;
            } else if (type === 'ac3-start') {
                cellEl.classList.add("highlight-try");
                statusMsgEl.innerText = `Value ${value} set. Starting AC-3 (arc consistency) propagation...`;
            } else if (type === 'fail-ac3') {
                cellEl.classList.add("highlight-ac3-fail");
                statusMsgEl.innerText = `AC-3 constraint propagation failed! Domain wiped out. Reverting ${value} from (${r+1}, ${c+1})`;
            } else if (type === 'success-step') {
                cellEl.classList.add("highlight-success-step");
                statusMsgEl.innerText = `AC-3 / FC constraints passed. Advancing solver recursively.`;
            } else if (type === 'backtrack-step') {
                cellEl.classList.add("highlight-ac3-fail");
                statusMsgEl.innerText = `Dead end reached. Backtracking from (${r+1}, ${c+1}), clearing value ${value}.`;
            } else if (type === 'fail-backtrack') {
                cellEl.classList.add("highlight-ac3-fail");
                statusMsgEl.innerText = `All values in domain failed for (${r+1}, ${c+1}). Backtracking further.`;
            }
        }
    }

    function togglePause() {
        isPaused = !isPaused;
        btnPause.innerText = isPaused ? "Resume" : "Pause";
        statusMsgEl.innerText = isPaused ? "Visualization paused." : "Resuming constraint solving...";
    }

    function stopVisualization() {
        if (visualizerInterval) {
            clearInterval(visualizerInterval);
            visualizerInterval = null;
        }
        btnVisualize.disabled = false;
        btnPause.disabled = true;
        btnPause.innerText = "Pause";
        isPaused = false;
        // Clean up visualizer highlight classes
        boardEl.querySelectorAll(".cell").forEach(c => {
            c.classList.remove("highlight-select", "highlight-try", "highlight-fc-fail", "highlight-ac3-fail", "highlight-success-step");
        });
    }

    function resetBoard() {
        stopVisualization();
        resetStats();
        // Reload current preset
        const selected = presetSelect.value;
        loadPreset(selected);
    }

    function clearBoard() {
        stopVisualization();
        resetStats();
        presetSelect.value = "";
        loadPreset("");
    }

    // Event Listeners
    presetSelect.addEventListener("change", (e) => loadPreset(e.target.value));
    btnSolveInstantly.addEventListener("click", solveInstantly);
    btnVisualize.addEventListener("click", startVisualization);
    btnPause.addEventListener("click", togglePause);
    btnReset.addEventListener("click", resetBoard);
    btnClear.addEventListener("click", clearBoard);

    speedSlider.addEventListener("input", (e) => {
        speedMs = parseInt(e.target.value, 10);
        speedValueEl.innerText = `${speedMs}ms`;
        if (visualizerInterval && !isPaused) {
            // Hot-reload speed in interval
            runVisualizerLoop();
        }
    });

    // Initialize Page
    initGrid();
    loadPreset("easy"); // Start with Easy preset
});
