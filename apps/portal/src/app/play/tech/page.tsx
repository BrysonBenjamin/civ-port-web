"use client";
import { CivTree } from "@/components/trees/CivTree";

export default function TechTreePage() {
  return (
    <div style={{ position: "fixed", inset: 0, background: "#0d0a06", overflow: "hidden", zIndex: 100 }}>
      <CivTree kind="tech" turn={243} />
    </div>
  );
}
