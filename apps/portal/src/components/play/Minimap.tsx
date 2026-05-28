import { useRef, useEffect, useCallback } from "react";
import { useGameStore, tileColor } from "@/store/useGameStore";
import { useEngine } from "@/components/EngineProvider";
import { parseHexKey } from "@civ/math";

const W = 200;
const H = 120;

export function Minimap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const map = useGameStore((s) => s.state.map);
  const mapSize = useGameStore((s) => s.state.mapSize);
  const { sendToEngine } = useEngine();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const tW = W / mapSize.width;
    const tH = H / mapSize.height;
    ctx.clearRect(0, 0, W, H);

    for (const [hexId, tile] of Object.entries(map)) {
      const { q, r } = parseHexKey(hexId);
      // Axial → rectangular minimap coordinates (same projection as world space)
      const x = (q + mapSize.width / 2) * tW;
      const y = (r + q / 2 + mapSize.height / 2) * tH;
      ctx.fillStyle = tileColor(tile);
      ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(tW) + 1, Math.ceil(tH) + 1);
    }
  }, [map, mapSize]);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const q = Math.round((px / W) * mapSize.width - mapSize.width / 2);
      const r = Math.round((py / H) * mapSize.height - mapSize.height / 2 - q / 2);
      sendToEngine({ type: "FOCUS_HEX", coord: { q, r } });
    },
    [mapSize, sendToEngine],
  );

  return (
    <canvas
      ref={canvasRef}
      width={W}
      height={H}
      onClick={handleClick}
      className="cursor-crosshair rounded border border-white/20"
      title="Click to pan camera"
    />
  );
}
