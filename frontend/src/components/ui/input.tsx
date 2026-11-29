import * as React from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return <input data-slot="input" className={cn(
    "block min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-white/10 px-3.5 text-base text-white placeholder:text-[#c1d5d6] focus:border-accent",
    className,
  )} {...props} />;
}
