"use client";

import { useState } from "react";

export function TabsBlock({ tabs, panels }: { tabs: { label: string }[]; panels: React.ReactNode[] }) {
  const [activeTab, setActiveTab] = useState(0);

  return (
    <div className="border-line bg-surface my-6 rounded-2xl border p-4 shadow-xs sm:p-5">
      {/* Tab bar */}
      <div role="tablist" className="border-line flex scrollbar-none items-center gap-2 overflow-x-auto border-b pb-3">
        {tabs.map((tab, idx) => {
          const isActive = idx === activeTab;
          return (
            <button
              key={idx}
              role="tab"
              id={`tab-${idx}`}
              aria-selected={isActive}
              aria-controls={`tabpanel-${idx}`}
              onClick={() => setActiveTab(idx)}
              className={`inline-flex min-h-[38px] shrink-0 items-center rounded-full px-4 text-xs font-bold transition-all ${
                isActive
                  ? "bg-primary text-primary-ink shadow-xs"
                  : "bg-surface-2 text-muted hover:text-ink hover:bg-surface border-line border"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panel */}
      <div
        role="tabpanel"
        id={`tabpanel-${activeTab}`}
        aria-labelledby={`tab-${activeTab}`}
        className="pt-4 focus:outline-none"
      >
        {panels[activeTab]}
      </div>
    </div>
  );
}
