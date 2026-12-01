/**
 * SUDOKU CSP VISUALIZER — FRONTEND SCRIPT
 * Handles board interaction, API communication, candidates display,
 * search trace visualization, and step-by-step animation playback.
 */

document.addEventListener("DOMContentLoaded", () => {
  const boardEl = document.getElementById("board");
  const btnSolve = document.getElementById("btn-solve");
  const btnSteps = document.getElementById("btn-steps");
  const btnPrev = document.getElementById("btn-prev");
  const btnNext = document.getElementById("btn-next");
  const btnPlay = document.getElementById("btn-play");
  const btnClear = document.getElementById("btn-clear");
  const speedInput = document.getElementById("speed");
  const showCandsInput = document.getElementById("show-cands");
  const statusEl = document.getElementById("status");
  const nodesEl = document.getElementById("nodes");
  const traceEl = document.getElementById("trace");
  const exampleBtns = document.querySelectorAll(".examples button");

  // State
  let cells = [];          // 81 DOM cell elements
  let inputs = [];         // 81 input elements
  let candSpans = [];      // 81 arrays of 9 spans
  let currentSteps = [];
  let stepIndex = -1;
  let playInterval = null;
  let initialGiven = Array(81).fill(0);

  const EXAMPLES = {
    classic: [
      [5, 3, 0, 0, 7, 0, 0, 0, 0],
      [6, 0, 0, 1, 9, 5, 0, 0, 0],
      [0, 9, 8, 0, 0, 0, 0, 6, 0],
      [8, 0, 0, 0, 6, 0, 0, 0, 3],
      [4, 0, 0, 8, 0, 3, 0, 0, 1],
      [7, 0, 0, 0, 2, 0, 0, 0, 6],
      [0, 6, 0, 0, 0, 0, 2, 8, 0],
      [0, 0, 0, 4, 1, 9, 0, 0, 5],
      [0, 0, 0, 0, 8, 0, 0, 7, 9]
    ],
    evil: [
      [0, 0, 0, 0, 0, 0, 0, 1, 2],
      [0, 0, 0, 0, 0, 0, 0, 0, 3],
      [0, 0, 2, 3, 0, 0, 4, 0, 0],
      [0, 0, 1, 8, 0, 0, 0, 0, 5],
      [0, 6, 0, 0, 7, 0, 8, 0, 0],
      [0, 0, 0, 0, 0, 9, 0, 0, 0],
      [0, 0, 8, 5, 0, 0, 0, 0, 0],
      [9, 0, 0, 0, 4, 0, 5, 0, 0],
      [4, 7, 0, 0, 0, 6, 0, 0, 0]
    ],
    empty: [
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0, 0, 0, 0, 0]
    ]
  };

  // Build 9x9 Board
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const idx = r * 9 + c;
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.dataset.r = r;
      cell.dataset.c = c;
      cell.dataset.id = `${r}${c}`;

      const input = document.createElement("input");
      input.type = "text";
      input.maxLength = 1;
      input.autocomplete = "off";

      const cands = document.createElement("div");
      cands.className = "cands";
      const spans = [];
      for (let d = 1; d <= 9; d++) {
        const s = document.createElement("span");
        s.textContent = "";
        cands.appendChild(s);
        spans.push(s);
      }

      cell.appendChild(input);
      cell.appendChild(cands);
      boardEl.appendChild(cell);

      cells.push(cell);
      inputs.push(input);
      candSpans.push(spans);

      // Input events
      input.addEventListener("input", (e) => {
        const val = e.target.value;
        if (/^[1-9]$/.test(val)) {
          e.target.value = val;
          cell.classList.add("given", "filled");
          cell.classList.remove("solved");
          initialGiven[idx] = parseInt(val, 10);
        } else {
          e.target.value = "";
          cell.classList.remove("given", "filled", "solved");
          initialGiven[idx] = 0;
        }
        resetStepsState();
      });

      input.addEventListener("keydown", (e) => {
        if (e.key === "Backspace" || e.key === "Delete" || e.key === "0") {
          input.value = "";
          cell.classList.remove("given", "filled", "solved");
          initialGiven[idx] = 0;
          resetStepsState();
        } else if (e.key === "ArrowUp" && r > 0) {
          inputs[(r - 1) * 9 + c].focus();
        } else if (e.key === "ArrowDown" && r < 8) {
          inputs[(r + 1) * 9 + c].focus();
        } else if (e.key === "ArrowLeft" && c > 0) {
          inputs[r * 9 + (c - 1)].focus();
        } else if (e.key === "ArrowRight" && c < 8) {
          inputs[r * 9 + (c + 1)].focus();
        }
      });

      input.addEventListener("focus", () => highlightPeers(r, c));
      input.addEventListener("blur", clearHighlights);
    }
  }

  function highlightPeers(targetR, targetC) {
    const boxR = Math.floor(targetR / 3) * 3;
    const boxC = Math.floor(targetC / 3) * 3;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const i = r * 9 + c;
        const cell = cells[i];
        cell.classList.remove("selected", "peer");

        if (r === targetR && c === targetC) {
          cell.classList.add("selected");
        } else if (
          r === targetR ||
          c === targetC ||
          (r >= boxR && r < boxR + 3 && c >= boxC && c < boxC + 3)
        ) {
          cell.classList.add("peer");
        }
      }
    }
  }

  function clearHighlights() {
    cells.forEach((cell) => cell.classList.remove("selected", "peer"));
  }

  function getPuzzleGrid() {
    const grid = [];
    for (let r = 0; r < 9; r++) {
      const row = [];
      for (let c = 0; c < 9; c++) {
        const val = parseInt(inputs[r * 9 + c].value, 10);
        row.push(isNaN(val) ? 0 : val);
      }
      grid.push(row);
    }
    return grid;
  }

  function loadGrid(grid) {
    stopPlay();
    resetStepsState();
    traceEl.innerHTML = "";
    statusEl.textContent = "Puzzle loaded. Hit Solve or Step-by-Step.";
    nodesEl.textContent = "";

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const idx = r * 9 + c;
        const val = grid[r][c];
        const cell = cells[idx];
        const input = inputs[idx];

        cell.className = "cell";
        clearCandidates(idx);

        if (val > 0) {
          input.value = val;
          cell.classList.add("given", "filled");
          initialGiven[idx] = val;
        } else {
          input.value = "";
          initialGiven[idx] = 0;
        }
      }
    }
  }

  function clearCandidates(idx) {
    for (let d = 0; d < 9; d++) {
      candSpans[idx][d].textContent = "";
    }
  }

  function setCandidates(idx, candStr) {
    if (!showCandsInput.checked) {
      clearCandidates(idx);
      return;
    }
    const candSet = new Set(candStr ? candStr.split("") : []);
    for (let d = 1; d <= 9; d++) {
      candSpans[idx][d - 1].textContent = candSet.has(String(d)) ? String(d) : "";
    }
  }

  function setBusy(busy) {
    if (busy) {
      document.body.classList.add("busy");
      statusEl.classList.add("busy-text");
    } else {
      document.body.classList.remove("busy");
      statusEl.classList.remove("busy-text");
    }
  }

  function resetStepsState() {
    stopPlay();
    currentSteps = [];
    stepIndex = -1;
    btnPrev.disabled = true;
    btnNext.disabled = true;
    btnPlay.disabled = true;
    btnPlay.textContent = "⏯ Play";
  }

  // Examples listeners
  exampleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const type = btn.dataset.example;
      if (EXAMPLES[type]) {
        loadGrid(EXAMPLES[type]);
      }
    });
  });

  // Clear button
  btnClear.addEventListener("click", () => {
    loadGrid(EXAMPLES.empty);
    statusEl.textContent = "Board cleared. Type digits or load an example.";
  });

  // Toggle Candidates display
  showCandsInput.addEventListener("change", () => {
    if (currentSteps.length > 0 && stepIndex >= 0) {
      renderStep(stepIndex);
    } else {
      cells.forEach((_, idx) => clearCandidates(idx));
    }
  });

  // Fast Solve
  btnSolve.addEventListener("click", async () => {
    stopPlay();
    resetStepsState();
    setBusy(true);
    statusEl.textContent = "Solving CSP with backtracking & MRV...";
    nodesEl.textContent = "";

    try {
      const res = await fetch("/api/solve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ puzzle: getPuzzleGrid() })
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        statusEl.textContent = data.error || "Solver error.";
        return;
      }

      const sol = data.solution;
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const idx = r * 9 + c;
          const cell = cells[idx];
          const input = inputs[idx];
          const val = sol[r][c];

          input.value = val;
          cell.classList.add("filled");
          clearCandidates(idx);

          if (!initialGiven[idx]) {
            cell.classList.add("solved", "flash");
          }
        }
      }

      statusEl.textContent = "Solved successfully!";
      nodesEl.textContent = `${data.nodes} search node(s) visited`;
    } catch (err) {
      statusEl.textContent = `Error: ${err.message}`;
    } finally {
      setBusy(false);
    }
  });

  // Step-by-Step Solve
  btnSteps.addEventListener("click", async () => {
    stopPlay();
    setBusy(true);
    statusEl.textContent = "Computing CSP trace & search steps...";
    nodesEl.textContent = "";

    try {
      const res = await fetch("/api/steps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ puzzle: getPuzzleGrid() })
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        statusEl.textContent = data.error || "Failed to solve puzzle.";
        return;
      }

      currentSteps = data.steps || [];
      if (currentSteps.length === 0) {
        statusEl.textContent = "No search steps recorded.";
        return;
      }

      // Populate Search Trace panel
      traceEl.innerHTML = "";
      currentSteps.forEach((step, idx) => {
        const line = document.createElement("div");
        line.className = `t-line ${step.type}`;
        line.dataset.idx = idx;
        line.textContent = `${idx + 1}. [${step.type.toUpperCase()}] ${step.desc}`;
        line.addEventListener("click", () => {
          stopPlay();
          renderStep(idx);
        });
        traceEl.appendChild(line);
      });

      btnPrev.disabled = false;
      btnNext.disabled = false;
      btnPlay.disabled = false;
      btnPlay.textContent = "⏯ Play";

      renderStep(0);
    } catch (err) {
      statusEl.textContent = `Error: ${err.message}`;
    } finally {
      setBusy(false);
    }
  });

  function renderStep(idx) {
    if (idx < 0 || idx >= currentSteps.length) return;
    stepIndex = idx;

    const step = currentSteps[idx];
    statusEl.textContent = step.desc;
    nodesEl.textContent = `Step ${idx + 1} of ${currentSteps.length}`;

    // Update active line in trace
    const lines = traceEl.querySelectorAll(".t-line");
    lines.forEach((l) => l.classList.remove("active"));
    if (lines[idx]) {
      lines[idx].classList.add("active");
      lines[idx].scrollIntoView({ block: "nearest", behavior: "smooth" });
    }

    // Update cell states & candidate domains
    const domains = step.domains || {};
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const i = r * 9 + c;
        const key = `${r}${c}`;
        const cell = cells[i];
        const input = inputs[i];
        const candStr = domains[key] || "";

        cell.classList.remove("focus", "tried");

        if (initialGiven[i]) {
          input.value = initialGiven[i];
          cell.classList.add("given", "filled");
          clearCandidates(i);
        } else if (candStr.length === 1) {
          input.value = candStr;
          cell.classList.add("solved", "filled");
          clearCandidates(i);
        } else {
          input.value = "";
          cell.classList.remove("solved", "filled");
          setCandidates(i, candStr);
        }
      }
    }

    // Highlight focused cell
    if (step.focus) {
      const focusCell = boardEl.querySelector(`.cell[data-id="${step.focus}"]`);
      if (focusCell) {
        if (step.type === "fail" || step.type === "backtrack") {
          focusCell.classList.add("tried");
        } else {
          focusCell.classList.add("focus");
        }
      }
    }

    btnPrev.disabled = idx === 0;
    btnNext.disabled = idx === currentSteps.length - 1;
  }

  // Step Prev & Next
  btnPrev.addEventListener("click", () => {
    stopPlay();
    if (stepIndex > 0) renderStep(stepIndex - 1);
  });

  btnNext.addEventListener("click", () => {
    stopPlay();
    if (stepIndex < currentSteps.length - 1) renderStep(stepIndex + 1);
  });

  // Auto Play / Pause
  btnPlay.addEventListener("click", () => {
    if (playInterval) {
      stopPlay();
    } else {
      startPlay();
    }
  });

  function startPlay() {
    if (currentSteps.length === 0) return;
    if (stepIndex >= currentSteps.length - 1) {
      stepIndex = 0;
      renderStep(0);
    }
    btnPlay.textContent = "⏸ Pause";
    const intervalMs = Math.max(20, parseInt(speedInput.value, 10) || 220);

    playInterval = setInterval(() => {
      if (stepIndex < currentSteps.length - 1) {
        renderStep(stepIndex + 1);
      } else {
        stopPlay();
      }
    }, intervalMs);
  }

  function stopPlay() {
    if (playInterval) {
      clearInterval(playInterval);
      playInterval = null;
    }
    btnPlay.textContent = "⏯ Play";
  }

  // Load Classic example by default
  loadGrid(EXAMPLES.classic);
});
