import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/app/primitives";
import type { DeviceState } from "./CheckIn";

function FigureCard({ label, note, children, className }: { label: string; note?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-0 flex-1 items-center justify-between gap-14 rounded-panel border-hair border-rule bg-surface px-22 py-8", className)}>
      <div className="min-w-0">
        <p className="m-0 font-sans text-caption font-medium text-dim-2">{label}</p>
        {note ? <p className="m-0 mt-2 font-sans text-caption text-dim-2">{note}</p> : null}
      </div>
      <div className="flex-none text-right">{children}</div>
    </div>
  );
}

const big = "m-0 font-sans text-[40px] font-medium leading-none tracking-[-0.03em] text-ink";

/** The three numbers a doctor at the desk glances at, one line each. */
export function FigureCards({ today, waiting, firstNote, device, deviceLabel, labels }: {
  today: number | null; waiting: number | null; firstNote?: string; device: DeviceState; deviceLabel: string;
  labels: { today: string; waiting: string; device: string };
}) {
  return (
    <div className="flex h-full flex-col gap-10">      <FigureCard label={labels.today}>{today === null ? <Skeleton className="h-[40px] w-[56px]" /> : <p className={big}>{today}</p>}</FigureCard>
      <FigureCard label={labels.waiting} note={firstNote}>{waiting === null ? <Skeleton className="h-[40px] w-[56px]" /> : <p className={big}>{waiting}</p>}</FigureCard>
      <FigureCard label={labels.device}>{device === null ? <Skeleton className="h-[28px] w-[96px]" /> : <p className="m-0 font-sans text-[24px] font-medium leading-none tracking-[-0.02em] text-ink">{deviceLabel}</p>}</FigureCard>
    </div>
  );
}
