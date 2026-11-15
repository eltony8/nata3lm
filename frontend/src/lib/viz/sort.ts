export const sortAlgorithms = ["bubble", "selection", "insertion", "quick"] as const;
export type SortAlgorithm = (typeof sortAlgorithms)[number];

export type SortStep = {
  array: number[];
  compare?: [number, number];
  swap?: [number, number];
  /** indexes already in their final place */
  sorted: number[];
  pivot?: number;
  note: string;
};

/** Every compare/swap of the algorithm, ending with a fully sorted step. */
export function sortSteps(input: number[], algo: SortAlgorithm): SortStep[] {
  const a = [...input];
  const steps: SortStep[] = [];
  const done = new Set<number>();
  const push = (s: Omit<SortStep, "array" | "sorted">) => steps.push({ ...s, array: [...a], sorted: [...done] });
  const swap = (i: number, j: number) => {
    [a[i], a[j]] = [a[j], a[i]];
  };
  const n = a.length;

  if (algo === "bubble") {
    for (let end = n - 1; end > 0; end--) {
      let swapped = false;
      for (let i = 0; i < end; i++) {
        push({ compare: [i, i + 1], note: `قارن ${a[i]} و ${a[i + 1]}` });
        if (a[i] > a[i + 1]) {
          swap(i, i + 1);
          swapped = true;
          push({ swap: [i, i + 1], note: `بدّل: ${a[i + 1]} أكبر من ${a[i]}` });
        }
      }
      done.add(end);
      if (!swapped) break;
    }
  } else if (algo === "selection") {
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      for (let j = i + 1; j < n; j++) {
        push({ compare: [min, j], note: `أصغر لحد دلوقتي ${a[min]}، قارنه بـ ${a[j]}` });
        if (a[j] < a[min]) min = j;
      }
      if (min !== i) {
        swap(i, min);
        push({ swap: [i, min], note: `حط ${a[i]} في مكانه (${i})` });
      }
      done.add(i);
    }
  } else if (algo === "insertion") {
    for (let i = 1; i < n; i++) {
      let j = i;
      push({ compare: [j - 1, j], note: `خد ${a[i]} ودخّله في الجزء المترتب` });
      while (j > 0 && a[j - 1] > a[j]) {
        swap(j - 1, j);
        push({ swap: [j - 1, j], note: `${a[j]} أكبر، يتزحزح يمين` });
        j--;
        if (j > 0) push({ compare: [j - 1, j], note: `قارن ${a[j - 1]} و ${a[j]}` });
      }
    }
  } else {
    const quick = (lo: number, hi: number) => {
      if (lo > hi) return;
      if (lo === hi) {
        done.add(lo);
        return;
      }
      const pivot = a[hi];
      let i = lo;
      for (let j = lo; j < hi; j++) {
        push({ compare: [j, hi], pivot: hi, note: `الـ pivot ${pivot}: قارن ${a[j]}` });
        if (a[j] < pivot) {
          if (i !== j) {
            swap(i, j);
            push({ swap: [i, j], pivot: hi, note: `${a[i]} أصغر من الـ pivot، يروح الشمال` });
          }
          i++;
        }
      }
      if (i !== hi) {
        swap(i, hi);
        push({ swap: [i, hi], pivot: i, note: `الـ pivot ${pivot} في مكانه النهائي` });
      }
      done.add(i);
      quick(lo, i - 1);
      quick(i + 1, hi);
    };
    quick(0, n - 1);
  }
  for (let i = 0; i < n; i++) done.add(i);
  push({ note: "اترتبت ✓" });
  return steps;
}
