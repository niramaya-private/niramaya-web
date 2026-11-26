"use client";
import { useRef, useState } from "react";
import { useT } from "@/i18n";
import { Icon } from "@/components/app/icons";
import { Modal } from "@/components/app/primitives";

/** The one discreet place that says what Niramaya is and is not: an info button in the sidebar that opens five short lines. */
export function AboutButton() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={ref} type="button" onClick={() => setOpen(true)} aria-label={t("about.open")} title={t("about.open")}
        className="tap grid h-[34px] w-[34px] flex-none place-items-center rounded-pill border-hair border-rule bg-transparent text-ink transition-colors duration-hover ease-out hover:bg-rail-wash">
        <Icon name="info" size={15} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} triggerRef={ref} title={t("about.title")} className="max-w-[460px]">
        <ul className="m-0 flex list-none flex-col gap-12 p-0 font-sans text-body-s leading-[1.55] text-ink">
          {[1, 2, 3, 4, 5].map((n) => <li key={n}>{t(`about.l${n}`)}</li>)}
        </ul>
      </Modal>
    </>
  );
}
