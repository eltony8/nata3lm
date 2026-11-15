"use client";
import { createContext, useContext, useEffect, useRef } from "react";
import type { CheckResult } from "@/lib/labs/types";

export type TaskInfo = { id: string; title: string };
export type TaskStatus = "locked" | "current" | "passed";

export type LabContextValue = {
  labKey: string;
  tasks: TaskInfo[];
  mode: "split" | "inline";
  statusOf: (id: string) => TaskStatus;
  selectedId: string | null;
  select: (id: string) => void;
  /** DOM nodes the selected task portals into (split mode) */
  workspaceEl: HTMLElement | null;
  actionsEl: HTMLElement | null;
  markPassed: (id: string) => void;
  record: (e: { attempt?: boolean; hint?: boolean }) => void;
  /** mobile: show the workspace tab */
  showWorkspace: () => void;
};

export const LabContext = createContext<LabContextValue | null>(null);

export function useLab() {
  const c = useContext(LabContext);
  if (!c) throw new Error("<Task> لازم يكون جوه صفحة لاب (LabShell)");
  return c;
}

/** What a workspace (CodeLab, CircuitLab, …) offers the task's action bar. */
export type WorkspaceApi = {
  /** "شغّل": run without grading */
  run?: () => Promise<void> | void;
  runLabel?: string;
  /** "اتأكد": grade the work */
  check?: () => Promise<CheckResult> | CheckResult;
  /** put the reference solution into the workspace (after 2 failed attempts) */
  showSolution?: () => void;
  /** clear the work back to the starting point */
  reset?: () => void;
};

export type TaskContextValue = {
  taskKey: string;
  register: (api: WorkspaceApi) => void;
  /** for workspaces that grade themselves (e.g. DsLab, step by step) */
  report: (r: CheckResult) => void;
  passed: boolean;
};

export const TaskContext = createContext<TaskContextValue | null>(null);

export function useTask() {
  const c = useContext(TaskContext);
  if (!c) throw new Error("مساحة الشغل لازم تكون جوه <Task>");
  return c;
}

/** Registers the latest workspace callbacks with the task (refreshed every render). */
export function useWorkspace(api: WorkspaceApi) {
  const { register } = useTask();
  const ref = useRef(api);
  useEffect(() => {
    ref.current = api;
  });
  useEffect(() => {
    register({
      run: api.run ? () => ref.current.run?.() : undefined,
      runLabel: api.runLabel,
      check: api.check ? () => ref.current.check!() : undefined,
      showSolution: api.showSolution ? () => ref.current.showSolution?.() : undefined,
      reset: api.reset ? () => ref.current.reset?.() : undefined,
    });
    // only the presence of each action matters for registration
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [register, !!api.run, !!api.check, !!api.showSolution, !!api.reset, api.runLabel]);
}
