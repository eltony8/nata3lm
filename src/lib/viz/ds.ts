/* ───────────── Array ───────────── */

export type ArrayStep = {
  array: (number | null)[];
  highlight: number[];
  found?: number;
  note: string;
};

export function arrayInsertSteps(arr: number[], index: number, value: number): ArrayStep[] {
  const i = Math.max(0, Math.min(index, arr.length));
  const a: (number | null)[] = [...arr, null];
  const steps: ArrayStep[] = [
    { array: [...a], highlight: [], note: `نضيف ${value} في index ${i}: نزحزح العناصر يمين` },
  ];
  for (let j = arr.length; j > i; j--) {
    a[j] = a[j - 1];
    a[j - 1] = null;
    steps.push({ array: [...a], highlight: [j], note: `${a[j]} اتنقل من ${j - 1} لـ ${j}` });
  }
  a[i] = value;
  steps.push({
    array: [...a],
    highlight: [i],
    note: `حطينا ${value} في ${i} (${arr.length - i} نقلة)`,
  });
  return steps;
}

export function arrayDeleteSteps(arr: number[], index: number): ArrayStep[] {
  if (index < 0 || index >= arr.length) return [{ array: [...arr], highlight: [], note: "الـ index برّه الـ array" }];
  const a: (number | null)[] = [...arr];
  const removed = a[index];
  a[index] = null;
  const steps: ArrayStep[] = [{ array: [...a], highlight: [index], note: `مسحنا ${removed}، نزحزح الباقي شمال` }];
  for (let j = index; j < arr.length - 1; j++) {
    a[j] = a[j + 1];
    a[j + 1] = null;
    steps.push({ array: [...a], highlight: [j], note: `${a[j]} اتنقل من ${j + 1} لـ ${j}` });
  }
  a.pop();
  steps.push({ array: [...a], highlight: [], note: `خلصنا: الطول بقى ${a.length}` });
  return steps;
}

export function arraySearchSteps(arr: number[], value: number): ArrayStep[] {
  const steps: ArrayStep[] = [];
  for (let i = 0; i < arr.length; i++) {
    const hit = arr[i] === value;
    steps.push({
      array: [...arr],
      highlight: [i],
      found: hit ? i : undefined,
      note: hit ? `لقيناه في index ${i} ✓` : `${arr[i]} ≠ ${value}`,
    });
    if (hit) return steps;
  }
  steps.push({ array: [...arr], highlight: [], note: `${value} مش موجود (${arr.length} مقارنات)` });
  return steps;
}

/* ───────────── Linked list ───────────── */

export type ListStep = {
  list: number[];
  current?: number;
  inserted?: number;
  removed?: number;
  note: string;
};

export function listInsertSteps(list: number[], value: number, where: "head" | "tail"): ListStep[] {
  if (where === "head") {
    return [
      { list, note: `نعمل node جديدة فيها ${value}` },
      {
        list: [value, ...list],
        inserted: 0,
        note: "الـ next بتاعها يشاور على الـ head القديم، وهي تبقى الـ head",
      },
    ];
  }
  const steps: ListStep[] = [];
  for (let i = 0; i < list.length; i++)
    steps.push({
      list,
      current: i,
      note: i === list.length - 1 ? "وصلنا لآخر node" : "نمشي للـ next",
    });
  steps.push({
    list: [...list, value],
    inserted: list.length,
    note: `آخر node تشاور على ${value}`,
  });
  return steps;
}

export function listDeleteSteps(list: number[], value: number): ListStep[] {
  const steps: ListStep[] = [];
  for (let i = 0; i < list.length; i++) {
    steps.push({
      list,
      current: i,
      note: list[i] === value ? `لقينا ${value}` : `${list[i]} مش هو، نمشي`,
    });
    if (list[i] === value) {
      steps.push({
        list,
        removed: i,
        note: i === 0 ? "الـ head يبقى الـ node اللي بعدها" : "اللي قبلها يشاور على اللي بعدها",
      });
      steps.push({ list: list.filter((_, j) => j !== i), note: "اتمسحت ✓" });
      return steps;
    }
  }
  steps.push({ list, note: `${value} مش في الـ list` });
  return steps;
}

export function listSearchSteps(list: number[], value: number): ListStep[] {
  const steps: ListStep[] = [];
  for (let i = 0; i < list.length; i++) {
    const hit = list[i] === value;
    steps.push({
      list,
      current: i,
      note: hit ? `لقيناه بعد ${i + 1} خطوة ✓` : `${list[i]} ≠ ${value}`,
    });
    if (hit) return steps;
  }
  steps.push({ list, note: `${value} مش موجود` });
  return steps;
}

/* ───────────── Binary search tree ───────────── */

export type BST = { value: number; left: BST | null; right: BST | null } | null;
export type TreeStep = {
  tree: BST;
  path: number[];
  current?: number;
  found?: number;
  added?: number;
  note: string;
};

export function bstInsert(t: BST, v: number): BST {
  if (!t) return { value: v, left: null, right: null };
  if (v < t.value) return { ...t, left: bstInsert(t.left, v) };
  if (v > t.value) return { ...t, right: bstInsert(t.right, v) };
  return t;
}

export const bstFrom = (values: number[]) => values.reduce<BST>((t, v) => bstInsert(t, v), null);

export function inorder(t: BST): number[] {
  return t ? [...inorder(t.left), t.value, ...inorder(t.right)] : [];
}

function walk(t: BST, v: number, verb: string): { steps: TreeStep[]; hit: boolean } {
  const steps: TreeStep[] = [];
  const path: number[] = [];
  let n = t;
  while (n) {
    path.push(n.value);
    if (v === n.value) {
      steps.push({
        tree: t,
        path: [...path],
        current: n.value,
        found: n.value,
        note: `${v} = ${n.value}: لقيناه ✓`,
      });
      return { steps, hit: true };
    }
    const goLeft = v < n.value;
    steps.push({
      tree: t,
      path: [...path],
      current: n.value,
      note: `${v} ${goLeft ? "<" : ">"} ${n.value}: روح ${goLeft ? "شمال" : "يمين"}`,
    });
    n = goLeft ? n.left : n.right;
  }
  steps.push({
    tree: t,
    path: [...path],
    note: verb === "search" ? `${v} مش موجود` : `لقينا مكان فاضي`,
  });
  return { steps, hit: false };
}

export function bstSearchSteps(t: BST, v: number): TreeStep[] {
  return walk(t, v, "search").steps;
}

export function bstInsertSteps(t: BST, v: number): TreeStep[] {
  const { steps, hit } = walk(t, v, "insert");
  if (hit) return [...steps.slice(0, -1), { ...steps[steps.length - 1], note: `${v} موجود أصلاً` }];
  const tree = bstInsert(t, v);
  return [...steps, { tree, path: steps[steps.length - 1]?.path ?? [], added: v, note: `حطينا ${v} هنا ✓` }];
}

function minNode(t: NonNullable<BST>): number {
  return t.left ? minNode(t.left) : t.value;
}

export function bstDelete(t: BST, v: number): BST {
  if (!t) return null;
  if (v < t.value) return { ...t, left: bstDelete(t.left, v) };
  if (v > t.value) return { ...t, right: bstDelete(t.right, v) };
  if (!t.left) return t.right;
  if (!t.right) return t.left;
  const s = minNode(t.right);
  return { value: s, left: t.left, right: bstDelete(t.right, s) };
}

export function bstDeleteSteps(t: BST, v: number): TreeStep[] {
  const { steps, hit } = walk(t, v, "search");
  if (!hit) return steps;
  const find = (n: BST): NonNullable<BST> | null =>
    !n ? null : v === n.value ? n : find(v < n.value ? n.left : n.right);
  const node = find(t)!;
  const kids = (node.left ? 1 : 0) + (node.right ? 1 : 0);
  const why =
    kids === 0
      ? "مالهاش أولاد: نشيلها على طول"
      : kids === 1
        ? "ليها ابن واحد: ابنها ياخد مكانها"
        : `ليها ابنين: ناخد أصغر قيمة في اليمين (${minNode(node.right!)}) مكانها`;
  return [
    ...steps,
    { tree: t, path: steps[steps.length - 1].path, current: v, note: why },
    { tree: bstDelete(t, v), path: [], note: "اتمسحت ✓" },
  ];
}

/** x = in-order position, y = depth (for drawing). */
export function treeLayout(t: BST) {
  const nodes: { value: number; x: number; y: number }[] = [];
  const edges: [number, number][] = [];
  let i = 0;
  const go = (n: BST, depth: number) => {
    if (!n) return;
    go(n.left, depth + 1);
    nodes.push({ value: n.value, x: i++, y: depth });
    go(n.right, depth + 1);
    if (n.left) edges.push([n.value, n.left.value]);
    if (n.right) edges.push([n.value, n.right.value]);
  };
  go(t, 0);
  return { nodes, edges, width: i, depth: Math.max(0, ...nodes.map((n) => n.y)) + 1 };
}
