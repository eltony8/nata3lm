"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries";
import { formatUserAgent } from "@/lib/user-agent";
import { signOutDevice } from "@/server/modules/users/controller/account.controller";

type DeviceItem = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: Date;
  lastSeenAt: Date;
  current: boolean;
};

export function DevicesList({
  devices: initialDevices,
  locale,
  dict,
}: {
  devices: DeviceItem[];
  locale: string;
  dict: Dictionary;
}) {
  const router = useRouter();
  const [devices, setDevices] = useState(initialDevices);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut(deviceId: string) {
    setLoadingId(deviceId);
    setError(null);

    try {
      const res = await signOutDevice(deviceId);
      if (res.ok) {
        setDevices((prev) => prev.filter((d) => d.id !== deviceId));
        router.refresh();
      } else {
        const errorDict = dict.errors as unknown as Record<string, string>;
        setError(errorDict[res.error] ?? errorDict.server);
      }
    } catch {
      const errorDict = dict.errors as unknown as Record<string, string>;
      setError(errorDict.server);
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <div
          role="alert"
          className="border-line-strong bg-primary-soft/40 text-ink rounded-[var(--radius-control)] border p-3.5 text-sm font-medium"
        >
          {error}
        </div>
      )}

      {/* Devices list */}
      <div className="flex flex-col gap-3">
        {devices.map((device) => {
          const { browser, os } = formatUserAgent(device.userAgent);
          const firstSeen = new Date(device.createdAt).toLocaleDateString(
            locale === "ar" ? "ar-SA-u-ca-gregory-nu-latn" : "en-US",
            {
              year: "numeric",
              month: "short",
              day: "numeric",
            },
          );

          return (
            <div
              key={device.id}
              className="border-line bg-surface flex flex-col justify-between gap-4 rounded-[var(--radius-card)] border p-5 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-4">
                <div
                  className="bg-primary-soft text-primary mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                  aria-hidden="true"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-ink font-bold">
                      {browser} · {os}
                    </span>
                    {device.current && (
                      <span className="border-signal/50 bg-primary-soft text-signal-ink inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold">
                        {dict.app.devices.currentDevice}
                      </span>
                    )}
                  </div>
                  <div className="text-muted mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                    <span>
                      {dict.app.devices.firstSeen}: {firstSeen}
                    </span>
                    {device.ipAddress && (
                      <span>
                        {dict.app.devices.ip}: {device.ipAddress}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {!device.current && (
                <button
                  type="button"
                  disabled={loadingId === device.id}
                  onClick={() => handleSignOut(device.id)}
                  className="border-line text-muted hover:text-signal-ink hover:border-signal-ink hover:bg-surface-2 cursor-pointer self-start rounded-[var(--radius-control)] border px-3.5 py-2 text-xs font-bold transition-colors disabled:opacity-50 sm:self-auto"
                >
                  {loadingId === device.id ? dict.app.devices.signingOut : dict.app.devices.signOutDevice}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Info Notice about device limit */}
      <div className="border-line bg-surface-2/60 rounded-[var(--radius-card)] border p-5">
        <h2 className="font-display text-ink text-sm font-bold">{dict.app.devices.limitNoticeTitle}</h2>
        <p className="text-muted mt-1.5 text-xs leading-[1.8]">{dict.app.devices.limitNoticeDesc}</p>
      </div>
    </div>
  );
}
