import type { ComponentProps } from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium transition-colors disabled:pointer-events-none disabled:bg-line disabled:text-slate",
  {
    variants: {
      variant: {
        default: "bg-ink text-white hover:bg-charcoal active:bg-charcoal",
        outline: "border border-strong bg-white text-ink hover:bg-surface",
        ghost: "text-ink hover:bg-surface",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
type Props = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean };
export function Button({
  className,
  variant,
  asChild = false,
  ...props
}: Props) {
  const Component = asChild ? Slot : "button";
  return (
    <Component
      className={cn(buttonVariants({ variant }), className)}
      {...props}
    />
  );
}
