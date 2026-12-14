import { useEffect, useRef, useState, type CSSProperties } from "react";

import { buildBridge, type BuiltBridge } from "./build";

export class BridgeController {
  private built?: BuiltBridge;
  private observer?: ResizeObserver;
  private frameId = 0;
  private startedAt = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  async load(story: unknown): Promise<void> {
    this.dispose();
    this.built = await buildBridge(this.canvas, story);
    this.startedAt = performance.now();
    const resize = () => {
      const bounds = this.canvas.getBoundingClientRect();
      this.built?.resize(bounds.width, bounds.height);
    };
    this.observer = new ResizeObserver(resize);
    this.observer.observe(this.canvas);
    resize();

    const draw = (now: number) => {
      this.built?.render((now - this.startedAt) / 1000);
      this.frameId = requestAnimationFrame(draw);
    };
    this.frameId = requestAnimationFrame(draw);
  }

  dispose(): void {
    cancelAnimationFrame(this.frameId);
    this.observer?.disconnect();
    this.observer = undefined;
    this.built?.dispose();
    this.built = undefined;
  }
}

export async function mountBridge(canvas: HTMLCanvasElement, story: unknown): Promise<BridgeController> {
  const bridge = new BridgeController(canvas);
  await bridge.load(story);
  return bridge;
}

export interface BridgeProps {
  story: unknown;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
  onError?: (error: Error) => void;
}

export function Bridge({
  story,
  className,
  style,
  ariaLabel = "Animated fantasy story preview",
  onError,
}: BridgeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let controller: BridgeController | undefined;
    setErrorMessage("");

    mountBridge(canvas, story)
      .then((mounted) => {
        if (disposed) mounted.dispose();
        else controller = mounted;
      })
      .catch((cause: unknown) => {
        const error = cause instanceof Error ? cause : new Error(String(cause));
        if (!disposed) setErrorMessage(error.message);
        onError?.(error);
      });

    return () => {
      disposed = true;
      controller?.dispose();
    };
  }, [story, onError]);

  return (
    <figure
      className={className}
      style={{ aspectRatio: "9 / 16", margin: 0, minHeight: 240, ...style }}
    >
      <canvas
        ref={canvasRef}
        aria-label={ariaLabel}
        style={{ display: "block", width: "100%", height: "100%" }}
      />
      {errorMessage && <figcaption role="alert">{errorMessage}</figcaption>}
    </figure>
  );
}
