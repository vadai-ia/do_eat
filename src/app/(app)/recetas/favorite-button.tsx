"use client";

import { Heart } from "lucide-react";
import { useFormStatus } from "react-dom";
import { toggleFavorite } from "./actions";
import { cx } from "@/components/ui";

function HeartButton({ on, withLabel }: { on: boolean; withLabel?: boolean }) {
  const { pending } = useFormStatus();
  const shown = pending ? !on : on; // optimistic
  return (
    <button disabled={pending} aria-label={shown ? "Quitar de favoritas" : "Agregar a favoritas"} aria-pressed={shown}
      className={cx("inline-flex items-center gap-1.5 rounded-full p-1.5 text-[13px] font-bold", shown ? "text-red" : "text-muted hover:text-ink")}>
      <Heart size={18} fill={shown ? "currentColor" : "none"} />
      {withLabel && (shown ? "En favoritas" : "Guardar")}
    </button>
  );
}

export function FavoriteButton({ recipeId, on, withLabel }: { recipeId: string; on: boolean; withLabel?: boolean }) {
  return (
    <form action={toggleFavorite}>
      <input type="hidden" name="recipe_id" value={recipeId} />
      <input type="hidden" name="on" value={on ? "1" : "0"} />
      <HeartButton on={on} withLabel={withLabel} />
    </form>
  );
}
