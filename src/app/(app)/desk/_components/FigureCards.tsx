import { cn } from "@/lib/utils";
import { DisplayFigure, Skeleton } from "@/components/app/primitives";
import type { DeviceState } from "./CheckIn";

function FigureCard({ label, note, children, className }: { label: string; note?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-h-[118px] flex-1 flex-col justify-between rounded-panel border-hair border-rule bg-surface px-22 py-18", className)}>
      <p className="m-0 font-sans text-caption font-medium text-dim-2">{label}</p>
      <div className="mt-10">{children}</div>
      {note ? <p className="m-0 mt-6 min-h-[1.45em] font-sans text-caption text-dim-2">{note}</p> : <span className="mt-6 block min-h-[1.45em]" />}
    </div>
  );
}

/** The three numbers a doctor at the desk glances at: Nabla style big figures, stacked. */
export function FigureCards({ today, waiting, firstNote, device, deviceLabel, labels }: {
  today: number | null; waiting: number | null; firstNote?: string; device: DeviceState; deviceLabel: string;
  labels: { today: string; waiting: string; device: string };
}) {
  return (
    <div className="flex h-full flex-col gap-14">
      <FigureCard label={labels.today}>
        {today === null ? <Skeleton className="h-[48px] w-[40%]" /> : <DisplayFigure value={String(today)} maxPx={56} />}
      </FigureCard>
      <FigureCard label={labels.waiting} note={firstNote}>
        {waiting === null ? <Skeleton className="h-[48px] w-[40%]" /> : <DisplayFigure value={String(waiting)} maxPx={56} />}
      </FigureCard>
      <FigureCard label={labels.device}>
        {device === null ? <Skeleton className="h-[48px] w-[60%]" /> : <DisplayFigure value={deviceLabel} maxPx={36} minPx={24} />}
      </FigureCard>
    </div>
  );
}
