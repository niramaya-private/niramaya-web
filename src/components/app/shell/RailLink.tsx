"use client";

import Link from "next/link";

import { describeShortcut } from "@/lib/shortcuts";
import { Icon, type IconName } from "@/components/app/icons";
import { isModifiedClick, useAppNavigate } from "@/components/app/motion";

/**
 * One row of the rail. A real link (so open-in-new-tab and the status bar
 * work), whose plain left click goes through `useAppNavigate` for the circle
 * reveal that grows from the row itself.
 */
export function RailLink({
  href,
  label,
  icon,
  shortcutKey,
  current,
  waiting = 0,
  pillOff = false,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: IconName;
  shortcutKey: string;
  current: boolean;
  /** How many things are waiting on this screen, shown as a count at the end of the row. */
  waiting?: number;
  /** No sliding pill behind the rows (it has not been measured): the row paints its own fill. */
  pillOff?: boolean;
  onNavigate?: () => void;
}) {
  const navigate = useAppNavigate();
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      data-pill={pillOff ? "off" : undefined}
      title={`${label} (${describeShortcut(`g ${shortcutKey}`, "other")})`}
      className="rail-link"
      onClick={(e) => {
        onNavigate?.();
        if (isModifiedClick(e) || e.defaultPrevented) return;
        e.preventDefault();
        navigate(href, { origin: e.currentTarget });
      }}
    >
      <Icon name={icon} size={17} className="[stroke-width:1.7]" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {waiting > 0 ? (
        <>
          <span
            aria-hidden="true"
            className="rounded-pill bg-bucket-guiltfree px-8 py-2 font-num text-micro font-medium leading-[1.3] text-on-bucket"
          >
            {waiting > 99 ? "99+" : waiting}
          </span>
          <span className="sr-only">, {waiting} waiting for review</span>
        </>
      ) : null}
    </Link>
  );
}
