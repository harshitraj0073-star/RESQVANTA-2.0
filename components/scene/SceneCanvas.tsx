"use client";

import React, { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { PhotorealisticEarthScene } from "./PhotorealisticEarthScene";
import { SeverityLevel } from "@/types/triage";
import { UIStrings } from "@/lib/translations";

interface SceneCanvasProps {
  status: "IDLE" | "SCANNING" | SeverityLevel;
  viewMode: "hero" | "workspace" | "radar";
  theme: "light" | "dark";
  activeHotspot: string | null;
  onSelectHotspot: (id: string | null) => void;
  t: UIStrings;
  gpsCoords?: string | null;
  flyoverStage?: "space" | "country" | "city";
  scrollProgressRef?: React.RefObject<number>;
  focusLatLng?: { lat: number; lng: number } | null;
  diveActive?: boolean;
}

export default function SceneCanvas({
  status,
  viewMode,
  theme,
  activeHotspot,
  onSelectHotspot,
  t,
  gpsCoords,
  flyoverStage = "city",
  scrollProgressRef,
  focusLatLng,
  diveActive = false,
}: SceneCanvasProps) {
  return (
    <div className="w-full h-full relative">
      <Canvas
        camera={{ position: [-2.1, 1.05, 4.35], fov: 38 }}
        dpr={[1, 1.5]}
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          alpha: true,
        }}
        className="w-full h-full"
      >
        <Suspense fallback={null}>
          <PhotorealisticEarthScene
            status={status}
            viewMode={viewMode}
            theme={theme}
            activeHotspot={activeHotspot}
            onSelectHotspot={onSelectHotspot}
            t={t}
            gpsCoords={gpsCoords}
            flyoverStage={flyoverStage}
            scrollProgressRef={scrollProgressRef}
            focusLatLng={focusLatLng}
            diveActive={diveActive}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}
