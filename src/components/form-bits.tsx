"use client";

import { useFormStatus } from "react-dom";
import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { Btn, cx } from "@/components/ui";

// Icons arrive as rendered elements (e.g. icon={<Plus />}): component functions can't cross the server→client boundary.
type SubmitProps = Omit<ComponentProps<typeof Btn>, "icon"> & { pendingText?: string; icon?: ReactNode };

/**
 * Submit button that shows a pending state while its form's Server Action runs.
 * Inside a modal it closes the modal when the action ends (a failed action shows the error page instead).
 */
export function Submit({ children, pendingText = "Guardando…", icon, small, className, ...rest }: SubmitProps) {
  const { pending } = useFormStatus();
  const ref = useRef<HTMLButtonElement>(null);
  const wasPending = useRef(false);
  useEffect(() => {
    const dialog = ref.current?.closest("dialog");
    if (wasPending.current && !pending && dialog?.open) {
      dialog.dataset.submitted = "1"; // the action already navigated; the modal must not navigate again
      dialog.close();
    }
    wasPending.current = pending;
  }, [pending]);
  return (
    <Btn ref={ref} type="submit" small={small} disabled={pending || rest.disabled} className={cx(small ? "[&_svg]:size-3.5" : "[&_svg]:size-4", className)} {...rest}>
      {icon}
      {pending ? pendingText : children}
    </Btn>
  );
}

/** Submit button that asks for confirmation first (destructive or irreversible actions). */
export function ConfirmSubmit({ message, ...rest }: SubmitProps & { message: string }) {
  return (
    <Submit
      {...rest}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    />
  );
}
