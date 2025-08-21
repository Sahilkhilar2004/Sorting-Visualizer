import React, { useEffect, useMemo, useState } from "react";
import "./SortingVisualizer.css";

/**
 * We animate by replaying an array of "steps".
 * Each step is:
 *   { arr: number[], colors: Map<number,'compare'|'swap'|'pivot'|'sorted'> }
 * The algorithms generate these steps (pure), the UI replays them on a timer.
 */

// ---------- helpers ----------
const clone = (a) => a.slice();

function pushStep(steps, arr, colorsObj = {}) {
  // colorsObj is a plain object: { index: role, ... }
  // We convert it to a Map to make intent clear (but keep it simple for consumers).
  steps.push({
    arr: clone(arr),
    colors: new Map(Object.entries(colorsObj).map(([k, v]) => [Number(k), v])),
  });
}

// ---------- Algorithms (pure, return steps) ----------

// Bubble Sort
function bubbleSortSteps(input) {
  const a = clone(input);
  const steps = [];
  const n = a.length;

  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < n - i - 1; j++) {
      pushStep(steps, a, { [j]: "compare", [j + 1]: "compare" });
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        pushStep(steps, a, { [j]: "swap", [j + 1]: "swap" });
      }
    }
    // last element of this pass is in correct position
    pushStep(steps, a, { [n - i - 1]: "sorted" });
  }
  // first element also sorted at the end
  pushStep(steps, a, { 0: "sorted" });
  return steps;
}

// Selection Sort
function selectionSortSteps(input) {
  const a = clone(input);
  const steps = [];
  const n = a.length;

  for (let i = 0; i < n - 1; i++) {
    let min = i;
    for (let j = i + 1; j < n; j++) {
      pushStep(steps, a, { [min]: "pivot", [j]: "compare" });
      if (a[j] < a[min]) {
        min = j;
        pushStep(steps, a, { [min]: "pivot" });
      }
    }
    if (min !== i) {
      [a[i], a[min]] = [a[min], a[i]];
      pushStep(steps, a, { [i]: "swap", [min]: "swap" });
    }
    pushStep(steps, a, { [i]: "sorted" });
  }
  pushStep(steps, a, { [n - 1]: "sorted" });
  return steps;
}

// Insertion Sort
function insertionSortSteps(input) {
  const a = clone(input);
  const steps = [];
  for (let i = 1; i < a.length; i++) {
    const key = a[i];
    let j = i - 1;
    pushStep(steps, a, { [i]: "pivot" });

    while (j >= 0 && a[j] > key) {
      pushStep(steps, a, { [j]: "compare", [j + 1]: "compare" });
      a[j + 1] = a[j];
      pushStep(steps, a, { [j]: "swap", [j + 1]: "swap" });
      j--;
    }
    a[j + 1] = key;
    pushStep(steps, a, { [j + 1]: "swap" });
  }
  // mark all sorted at the end
  const colors = {};
  for (let k = 0; k < a.length; k++) colors[k] = "sorted";
  pushStep(steps, a, colors);
  return steps;
}

// Merge Sort
function mergeSortSteps(input) {
  const a = clone(input);
  const steps = [];

  function merge(l, m, r) {
    const L = a.slice(l, m + 1);
    const R = a.slice(m + 1, r + 1);
    let i = 0, j = 0, k = l;

    while (i < L.length && j < R.length) {
      const colors = { [l + i]: "compare", [m + 1 + j]: "compare" };
      if (L[i] <= R[j]) {
        a[k] = L[i++];
      } else {
        a[k] = R[j++];
      }
      pushStep(steps, a, colors);
      k++;
    }
    while (i < L.length) {
      a[k] = L[i++];
      pushStep(steps, a, { [k]: "swap" });
      k++;
    }
    while (j < R.length) {
      a[k] = R[j++];
      pushStep(steps, a, { [k]: "swap" });
      k++;
    }
  }

  function sort(l, r) {
    if (l >= r) return;
    const m = (l + r) >> 1;
    sort(l, m);
    sort(m + 1, r);
    merge(l, m, r);
    // Optional: mark segment as increasingly "sorted"
    const colors = {};
    for (let i = l; i <= r; i++) colors[i] = "pivot";
    pushStep(steps, a, colors);
  }

  sort(0, a.length - 1);
  const colors = {};
  for (let i = 0; i < a.length; i++) colors[i] = "sorted";
  pushStep(steps, a, colors);
  return steps;
}

// Quick Sort
function quickSortSteps(input) {
  const a = clone(input);
  const steps = [];

  function partition(lo, hi) {
    const pivot = a[hi];
    let i = lo;
    pushStep(steps, a, { [hi]: "pivot" });

    for (let j = lo; j < hi; j++) {
      pushStep(steps, a, { [j]: "compare", [hi]: "pivot" });
      if (a[j] < pivot) {
        if (i !== j) {
          [a[i], a[j]] = [a[j], a[i]];
          pushStep(steps, a, { [i]: "swap", [j]: "swap", [hi]: "pivot" });
        }
        i++;
      }
    }
    if (i !== hi) {
      [a[i], a[hi]] = [a[hi], a[i]];
      pushStep(steps, a, { [i]: "swap", [hi]: "swap" });
    }
    // pivot placed
    pushStep(steps, a, { [i]: "sorted" });
    return i;
  }

  function q(lo, hi) {
    if (lo >= hi) return;
    const p = partition(lo, hi);
    q(lo, p - 1);
    q(p + 1, hi);
  }

  q(0, a.length - 1);
  // Ensure all are marked sorted at the end
  const colors = {};
  for (let i = 0; i < a.length; i++) colors[i] = "sorted";
  pushStep(steps, a, colors);
  return steps;
}

// Heap Sort
function heapSortSteps(input) {
  const a = clone(input);
  const steps = [];

  function heapify(n, i) {
    while (true) {
      let largest = i;
      const l = 2 * i + 1, r = 2 * i + 2;

      if (l < n) {
        pushStep(steps, a, { [i]: "pivot", [l]: "compare" });
        if (a[l] > a[largest]) largest = l;
      }
      if (r < n) {
        pushStep(steps, a, { [largest]: "pivot", [r]: "compare" });
        if (a[r] > a[largest]) largest = r;
      }
      if (largest === i) break;
      [a[i], a[largest]] = [a[largest], a[i]];
      pushStep(steps, a, { [i]: "swap", [largest]: "swap" });
      i = largest;
    }
  }

  const n = a.length;
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) heapify(n, i);

  for (let end = n - 1; end > 0; end--) {
    [a[0], a[end]] = [a[end], a[0]];
    pushStep(steps, a, { 0: "swap", [end]: "sorted" });
    heapify(end, 0);
  }
  pushStep(steps, a, { 0: "sorted" });
  return steps;
}

// Map algorithms to names
const ALGORITHMS = {
  "Bubble Sort": bubbleSortSteps,
  "Selection Sort": selectionSortSteps,
  "Insertion Sort": insertionSortSteps,
  "Merge Sort": mergeSortSteps,
  "Quick Sort": quickSortSteps,
  "Heap Sort": heapSortSteps,
};

export default function SortingVisualizer() {
  // data + playback state
  const [base, setBase] = useState(() =>
    Array.from({ length: 40 }, (_, i) => i + 5).sort(() => Math.random() - 0.5)
  );
  const [arr, setArr] = useState(base);
  const [algo, setAlgo] = useState("Merge Sort");
  const [speed, setSpeed] = useState(350); // ms per step
  const [steps, setSteps] = useState([]);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);

  // current colors for rendering
  const colors = useMemo(() => {
    if (!steps[pos]) return new Map();
    return steps[pos].colors || new Map();
  }, [steps, pos]);

  // derive arr from step
  useEffect(() => {
    if (!steps[pos]) return;
    setArr(steps[pos].arr);
  }, [steps, pos]);

  // playback loop
  useEffect(() => {
    if (!playing) return;
    if (pos >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setPos((p) => p + 1), speed);
    return () => clearTimeout(t);
  }, [playing, pos, steps, speed]);

  // controls
  const onGenerate = () => {
    const fresh = Array.from({ length: 40 }, (_, i) => i + 5).sort(
      () => Math.random() - 0.5
    );
    setPlaying(false);
    setBase(fresh);
    setArr(fresh);
    setSteps([]);
    setPos(0);
  };

  const onShuffle = () => {
    const fresh = clone(base).sort(() => Math.random() - 0.5);
    setPlaying(false);
    setBase(fresh);
    setArr(fresh);
    setSteps([]);
    setPos(0);
  };

  const onStart = () => {
    const gen = ALGORITHMS[algo];
    if (!gen) return;
    const s = gen(base);
    setSteps(s);
    setPos(0);
    setPlaying(true);
  };

  const onPauseToggle = () => setPlaying((p) => !p);

  const onReset = () => {
    setPlaying(false);
    setArr(base);
    setSteps([]);
    setPos(0);
  };

  return (
    <div className="sv-root">
      <h1 className="sv-title">Sorting Visualizer</h1>

      <div className="sv-controls">
        <button onClick={onGenerate} className="btn">Generate New Array</button>
        <button onClick={onShuffle} className="btn">Shuffle</button>

        <label className="row">
          <span>Algorithm</span>
          <select
            value={algo}
            onChange={(e) => setAlgo(e.target.value)}
            className="select"
          >
            {Object.keys(ALGORITHMS).map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
        </label>

        <label className="row">
          <span>Speed</span>
          <input
            type="range"
            min="50"
            max="1000"
            step="50"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
          />
          <span className="small">{speed} ms</span>
        </label>

        <button onClick={onStart} className="btn primary">Play</button>
        <button onClick={onPauseToggle} className="btn">
          {playing ? "Pause" : "Resume"}
        </button>
        <button onClick={onReset} className="btn warn">Reset</button>
      </div>

      <div className="sv-board">
        {arr.map((v, i) => {
          const role = colors.get(i); // compare | swap | pivot | sorted | undefined
          const cls = ["bar"];
          if (role) cls.push(role);
          const h = (v / Math.max(...arr, 1)) * 100;
          return (
            <div
              key={i}
              className={cls.join(" ")}
              style={{ height: `${h}%` }}
              title={`${v}`}
            />
          );
        })}
      </div>

      <div className="sv-footer">
        Highlights: <span className="legend compare">compare</span> •{" "}
        <span className="legend swap">swap/write</span> •{" "}
        <span className="legend pivot">pivot/focus</span> •{" "}
        <span className="legend sorted">sorted</span>
      </div>
    </div>
  );
}
