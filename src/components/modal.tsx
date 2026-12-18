"use client";

import { useEffect, useId, useRef, type ReactNode, type RefObject } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { btnClass, cx, type BtnKind } from "@/components/ui";

type DialogProps = {
  title: string;
  description?: string;
  /** Wider dialog for forms with many fields. */
  wide?: boolean;
  /** Opens on first render (deep links such as ?nuevo=1 or ?editar=…). */
  defaultOpen?: boolean;
  /** When the dialog was opened by the URL, closing it navigates here so a reload doesn't reopen it. */
  closeHref?: string;
  children: ReactNode;
};

/**
 * Native <dialog>. Esc, the X, a click on the backdrop, or any element with `data-close`
 * inside it closes it. <Submit> closes the dialog it lives in once its Server Action ends.
 */
function Dialog({ dialogRef, title, description, wide, defaultOpen, closeHref, children }: DialogProps & { dialogRef: RefObject<HTMLDialogElement | null> }) {
  const router = useRouter();
  const titleId = useId();
  const openedByUrl = useRef(false);

  useEffect(() => {
    if (defaultOpen && !dialogRef.current?.open) {
      openedByUrl.current = true;
      dialogRef.current?.showModal();
    }
  }, [defaultOpen, dialogRef]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={(e) => {
        const submitted = e.currentTarget.dataset.submitted === "1";
        delete e.currentTarget.dataset.submitted;
        // Next time it opens it shows the saved values (or an empty "new" form), not leftovers.
        e.currentTarget.querySelectorAll("form").forEach((f) => f.reset());
        const navigate = openedByUrl.current && closeHref && !submitted;
        openedByUrl.current = false;
        if (navigate) router.replace(closeHref, { scroll: false });
      }}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (t === e.currentTarget || t.closest("[data-close]")) dialogRef.current?.close();
      }}
      className={cx(
        "m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto rounded-2xl border border-line bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-[2px] open:animate-in",
        wide ? "max-w-2xl" : "max-w-md",
      )}
    >
      <div className="p-5">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <div id={titleId} className="font-extrabold">{title}</div>
            {description && <div className="mt-0.5 text-[12.5px] text-muted">{description}</div>}
          </div>
          <button type="button" data-close aria-label="Cerrar" className="rounded-lg p-1 text-muted hover:bg-panel2 hover:text-ink">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** A dialog with no trigger of its own, opened by the URL (e.g. the "Editar" links of a table). */
export function Modal(props: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  return <Dialog dialogRef={ref} {...props} />;
}

type ModalButtonProps = DialogProps & {
  /** Text of the button that opens the modal. */
  label: string;
  /** Rendered icon element (e.g. <UserPlus />): component functions can't cross the server→client boundary. */
  icon?: ReactNode;
  kind?: BtnKind;
  small?: boolean;
};

/** Button that opens a dialog. */
export function ModalButton({ label, icon, kind = "primary", small, ...dialog }: ModalButtonProps) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={cx(btnClass(kind, small), small ? "[&_svg]:size-3.5" : "[&_svg]:size-4")}
      >
        {icon}
        {label}
      </button>
      <Dialog dialogRef={ref} {...dialog} />
    </>
  );
}

/** Card header: title on the left, actions (usually a ModalButton) on the right. */
export function CardHeader({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="font-extrabold">{title}</div>
      {children && <div className="flex items-center gap-1.5">{children}</div>}
    </div>
  );
}

/** Footer for a form inside a modal: Cancel + the submit button. */
export function ModalActions({ children }: { children: ReactNode }) {
  return (
    <div className="mt-1 flex justify-end gap-2 sm:col-span-full">
      <button type="button" data-close className={btnClass("ghost")}>Cancelar</button>
      {children}
    </div>
  );
}
