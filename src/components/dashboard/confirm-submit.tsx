"use client";

import type { ComponentProps, MouseEvent } from "react";
import { useFormStatus } from "react-dom";
import { buttonClass } from "@/components/ui/button";

type Props = Omit<ComponentProps<"button">, "type"> & {
  message: string;
  variant?: Parameters<typeof buttonClass>[0];
  size?: Parameters<typeof buttonClass>[1];
};

/** Submit button that asks for confirmation first (deletes, role changes…). */
export function ConfirmSubmit({ message, variant = "ghost", size = "sm", className, onClick, children, ...props }: Props) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending || props.disabled}
      className={buttonClass(variant, size, className)}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        if (!window.confirm(message)) {
          e.preventDefault();
          return;
        }
        onClick?.(e);
      }}
      {...props}
    >
      {children}
    </button>
  );
}
