import { cn } from "@/lib/utils";

/** Das „A“ als Baum. Steht immer neben einer Überschrift und wird deshalb nicht vorgelesen. */
export function Logo({ className }: { className?: string }) {
  return <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={512} height={512} className={cn("size-9 shrink-0", className)} />;
}
