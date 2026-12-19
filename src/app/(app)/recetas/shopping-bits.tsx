"use client";

import { useFormStatus } from "react-dom";
import { Check, ShoppingCart } from "lucide-react";
import { toggleCheck, toggleShopping } from "./actions";
import { cx } from "@/components/ui";

function CartButton({ on }: { on: boolean }) {
  const { pending } = useFormStatus();
  const shown = pending ? !on : on; // optimistic
  return (
    <button disabled={pending} aria-pressed={shown}
      className={cx("inline-flex items-center gap-1.5 rounded-full p-1.5 text-[13px] font-bold", shown ? "text-sage-ink" : "text-muted hover:text-ink")}>
      <ShoppingCart size={18} fill={shown ? "currentColor" : "none"} />
      {shown ? "En mi lista" : "Al súper"}
    </button>
  );
}

export function ShoppingButton({ recipeId, on }: { recipeId: string; on: boolean }) {
  return (
    <form action={toggleShopping}>
      <input type="hidden" name="recipe_id" value={recipeId} />
      <input type="hidden" name="on" value={on ? "1" : "0"} />
      <CartButton on={on} />
    </form>
  );
}

function CheckRow({ on, name, note }: { on: boolean; name: string; note: string }) {
  const { pending } = useFormStatus();
  const shown = pending ? !on : on;
  return (
    <button disabled={pending} role="checkbox" aria-checked={shown} className="flex w-full items-center gap-3 py-2 text-left">
      <span className={cx("inline-flex size-5 shrink-0 items-center justify-center rounded-md border", shown ? "border-sage bg-sage text-bg" : "border-line")}>
        {shown && <Check size={14} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className={cx("text-[14px]", shown && "text-muted line-through")}>{name}</span>
        <span className="block truncate text-[11.5px] text-muted">{note}</span>
      </span>
    </button>
  );
}

export function ShoppingItem({ foodId, on, name, note }: { foodId: string; on: boolean; name: string; note: string }) {
  return (
    <form action={toggleCheck}>
      <input type="hidden" name="food_id" value={foodId} />
      <input type="hidden" name="on" value={on ? "1" : "0"} />
      <CheckRow on={on} name={name} note={note} />
    </form>
  );
}
