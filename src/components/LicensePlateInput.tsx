import * as React from "react";
import { cn } from "@/lib/utils";

export interface LicensePlateInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  containerClassName?: string;
}

/**
 * EU flag: 12 yellow stars in a circle on blue background.
 */
const EuStars = () => {
  const stars = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * 2 * Math.PI - Math.PI / 2;
    const r = 7;
    const cx = 10 + r * Math.cos(angle);
    const cy = 10 + r * Math.sin(angle);
    return (
      <circle key={i} cx={cx} cy={cy} r={0.9} fill="#F5C518" />
    );
  });
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4" aria-hidden="true">
      {stars}
    </svg>
  );
};

/**
 * Dutch-style license plate input.
 * Yellow background, blue EU strip with stars + "NL".
 */
export const LicensePlateInput = React.forwardRef<
  HTMLInputElement,
  LicensePlateInputProps
>(({ className, containerClassName, ...props }, ref) => {
  return (
    <div
      className={cn(
        "inline-flex h-12 w-[220px] items-stretch overflow-hidden rounded-md border-2 border-black bg-[#F5C518] shadow-md ring-offset-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2",
        containerClassName,
      )}
    >
      <div className="flex h-full w-7 flex-col items-center justify-center gap-0.5 bg-[#003399] text-white select-none">
        <EuStars />
        <div className="text-[11px] font-bold leading-none">NL</div>
      </div>

      <input
        ref={ref}
        type="text"
        autoCapitalize="characters"
        autoComplete="off"
        spellCheck={false}
        {...props}
        className={cn(
          "min-w-0 flex-1 bg-transparent px-2 text-center text-xl font-extrabold uppercase tracking-[0.18em] text-black placeholder:text-black/30 focus:outline-none",
          className,
        )}
        style={{
          fontFamily:
            '"Kenteken", "UKNumberPlate", "Arial Black", system-ui, sans-serif',
          ...(props.style ?? {}),
        }}
      />
    </div>
  );
});
LicensePlateInput.displayName = "LicensePlateInput";
