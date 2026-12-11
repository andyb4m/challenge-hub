import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

type Variant = "default" | "outline" | "ghost" | "destructive";
type Size = "default" | "sm" | "lg" | "icon";

const variantClasses: Record<Variant, string> = {
  // The accent: primary actions only. Dark text on it (9.1:1).
  default: "bg-primary text-background hover:bg-primary-dark",
  outline:
    "border border-line-light bg-transparent text-foreground hover:bg-raised",
  ghost: "text-muted hover:bg-raised hover:text-foreground",
  destructive: "bg-error-dark text-white hover:bg-error-dark/90",
};

const sizeClasses: Record<Size, string> = {
  // Every size keeps a 44px touch target; sm only tightens padding.
  default: "h-11 px-4 text-sm",
  sm: "h-11 px-3 text-sm",
  lg: "h-12 px-6 text-base",
  icon: "h-11 w-11 shrink-0 p-0",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/**
 * Button styling for a non-button element, e.g. a `<Link>` that navigates.
 * Use this instead of nesting `<Button>` in `<Link>` (a button inside a
 * link is invalid HTML and makes two tab stops).
 */
export function buttonVariants({
  variant = "default",
  size = "default",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors duration-150",
    "motion-reduce:transition-none",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    "disabled:pointer-events-none disabled:opacity-60",
    variantClasses[variant],
    sizeClasses[size],
    className
  );
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={buttonVariants({ variant, size, className })}
      {...props}
    />
  )
);
Button.displayName = "Button";
