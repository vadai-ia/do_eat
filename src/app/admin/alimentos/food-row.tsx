"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { Check, Loader2 } from "lucide-react";
import { updateFood } from "./actions";
import { Input, cx } from "@/components/ui";

type Props = { id: string; name: string; isActive: boolean };

/**
 * One food of the official list. Saves by itself: the checkbox on click, the name on Enter or
 * when the field loses focus (only if it changed). No save button.
 */
export function FoodRow({ id, name, isActive }: Props) {
  const formRef = useRef<HTMLFormElement>(null);
  const save = () => formRef.current?.requestSubmit();

  return (
    <form ref={formRef} action={updateFood} className="flex items-center gap-2">
      <input type="hidden" name="id" value={id} />
      <Input
        name="name"
        required
        defaultValue={name}
        aria-label="Nombre del alimento"
        onBlur={(e) => {
          const v = e.currentTarget.value.trim();
          if (!v) e.currentTarget.value = name; // never save an empty name
          else if (v !== name) save();
        }}
        className={cx("py-1.5", !isActive && "text-muted line-through")}
      />
      <input
        type="checkbox"
        name="is_active"
        defaultChecked={isActive}
        onChange={save}
        title={isActive ? "Activo: la IA puede usarlo" : "Inactivo: la IA no lo usa"}
        aria-label="Activo"
        className="size-4 shrink-0 accent-sage"
      />
      <SaveState />
    </form>
  );
}

function SaveState() {
  const { pending } = useFormStatus();
  return (
    <span className="grid w-4 shrink-0 place-items-center text-muted" aria-live="polite">
      {pending ? <Loader2 size={14} className="animate-spin" aria-label="Guardando" /> : <Check size={14} className="opacity-0" aria-hidden />}
    </span>
  );
}
