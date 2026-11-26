"use client";

import React, { memo, forwardRef, useSyncExternalStore } from "react";
import { LiquidMetal as LiquidMetalShader } from "@paper-design/shaders-react";
import { cn } from "@/lib/utils";

const emptySubscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

// ============================================================================
// LiquidMetal - Base WebGL fluid shader wrapper component
// ============================================================================

export interface LiquidMetalProps {
  /** Base background color of the liquid metal */
  colorBack?: string;
  /** Tint/highlight color for the chrome effect */
  colorTint?: string;
  /** Animation speed (0.1 - 2.0 recommended) */
  speed?: number;
  /** Pattern complexity/repetition (1 - 10) */
  repetition?: number;
  /** Wave distortion amount (0 - 1) */
  distortion?: number;
  /** Texture scale */
  scale?: number;
  /** Additional CSS classes */
  className?: string;
  /** Inline styles */
  style?: React.CSSProperties;
}

export const LiquidMetal = memo(function LiquidMetal({
  colorBack = "#55555c",
  colorTint = "#e4e4e7",
  speed = 0.45,
  repetition = 4,
  distortion = 0.18,
  scale = 1,
  className,
  style,
}: LiquidMetalProps) {
  const isMounted = useSyncExternalStore(emptySubscribe, getClientSnapshot, getServerSnapshot);

  if (!isMounted) {
    return (
      <div
        className={cn(
          "absolute inset-0 z-0 overflow-hidden bg-gradient-to-br from-zinc-900 via-zinc-800 to-black opacity-40",
          className
        )}
        style={style}
      />
    );
  }

  return (
    <div
      className={cn("absolute inset-0 z-0 overflow-hidden pointer-events-none", className)}
      style={style}
    >
      <LiquidMetalShader
        colorBack={colorBack}
        colorTint={colorTint}
        speed={speed}
        repetition={repetition}
        distortion={distortion}
        softness={0.1}
        shiftRed={0.2}
        shiftBlue={-0.2}
        angle={45}
        shape="none"
        scale={scale}
        fit="cover"
        style={{ width: "100%", height: "100%" }}
      />
    </div>
  );
});

LiquidMetal.displayName = "LiquidMetal";

// ============================================================================
// LiquidMetalBorder - Container with liquid metal animated border
// ============================================================================

export interface LiquidMetalBorderProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  borderWidth?: number;
  borderRadius?: string;
  metalConfig?: Omit<LiquidMetalProps, "className" | "style">;
}

export const LiquidMetalBorder = forwardRef<HTMLDivElement, LiquidMetalBorderProps>(
  (
    {
      children,
      borderWidth = 1.5,
      borderRadius = "1rem",
      metalConfig,
      className,
      style,
      ...props
    },
    ref
  ) => {
    return (
      <div
        ref={ref}
        className={cn("relative p-[1.5px] overflow-hidden group transition-all", className)}
        style={{ borderRadius, ...style }}
        {...props}
      >
        {/* Animated Liquid Metal Border Layer */}
        <LiquidMetal
          colorBack={metalConfig?.colorBack ?? "#4b5563"}
          colorTint={metalConfig?.colorTint ?? "#f3f4f6"}
          speed={metalConfig?.speed ?? 0.35}
          repetition={metalConfig?.repetition ?? 3}
          distortion={metalConfig?.distortion ?? 0.15}
          scale={metalConfig?.scale ?? 1.2}
          className="absolute inset-0 z-0 rounded-[inherit]"
        />

        {/* Inner Glass Container */}
        <div
          className="relative z-10 w-full h-full rounded-[calc(inherit-1px)]"
          style={{ borderRadius: `calc(${borderRadius} - ${borderWidth}px)` }}
        >
          {children}
        </div>
      </div>
    );
  }
);

LiquidMetalBorder.displayName = "LiquidMetalBorder";

// ============================================================================
// LiquidMetalBackground - Ambient liquid mercury background with radial mask
// ============================================================================

export function LiquidMetalBackground({
  className,
  opacity = 0.25,
}: {
  className?: string;
  opacity?: number;
}) {
  return (
    <div
      className={cn(
        "fixed inset-0 pointer-events-none overflow-hidden z-0 select-none",
        className
      )}
      style={{ opacity }}
    >
      <LiquidMetal
        colorBack="#18181b"
        colorTint="#a1a1aa"
        speed={0.25}
        repetition={3}
        distortion={0.25}
        scale={1.5}
      />
      {/* Radial fade mask to blend liquid metal into dark obsidian space */}
      <div
        className="absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(ellipse 80% 60% at 50% 35%, transparent 10%, #09090b 85%)",
        }}
      />
    </div>
  );
}

export default LiquidMetal;
