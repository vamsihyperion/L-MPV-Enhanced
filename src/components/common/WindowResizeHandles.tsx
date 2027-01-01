import React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";

type ResizeDirection =
  | "East"
  | "North"
  | "NorthEast"
  | "NorthWest"
  | "South"
  | "SouthEast"
  | "SouthWest"
  | "West";

const EDGES: Array<{
  dir: ResizeDirection;
  cursor: string;
  style: React.CSSProperties;
}> = [
  { dir: "North", cursor: "n-resize", style: { top: 0, left: 8, right: 8, height: 5 } },
  { dir: "South", cursor: "s-resize", style: { bottom: 0, left: 8, right: 8, height: 5 } },
  { dir: "West", cursor: "w-resize", style: { left: 0, top: 8, bottom: 8, width: 5 } },
  { dir: "East", cursor: "e-resize", style: { right: 0, top: 8, bottom: 8, width: 5 } },
  { dir: "NorthWest", cursor: "nw-resize", style: { top: 0, left: 0, width: 10, height: 10 } },
  { dir: "NorthEast", cursor: "ne-resize", style: { top: 0, right: 0, width: 10, height: 10 } },
  { dir: "SouthWest", cursor: "sw-resize", style: { bottom: 0, left: 0, width: 10, height: 10 } },
  { dir: "SouthEast", cursor: "se-resize", style: { bottom: 0, right: 0, width: 10, height: 10 } },
];

/**
 * Thin invisible edge & corner hit targets that enable smooth window resizing
 * for frameless windows on Linux (GTK3 / Wayland / X11) and Windows.
 */
export const WindowResizeHandles: React.FC = () => {
  const handleMouseDown = (dir: ResizeDirection) => (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    void getCurrentWindow().startResizeDragging(dir).catch(() => {});
  };

  return (
    <>
      {EDGES.map(({ dir, cursor, style }) => (
        <div
          key={dir}
          aria-hidden="true"
          onMouseDown={handleMouseDown(dir)}
          style={{
            position: "fixed",
            zIndex: 99999,
            cursor,
            background: "transparent",
            ...style,
          }}
        />
      ))}
    </>
  );
};
