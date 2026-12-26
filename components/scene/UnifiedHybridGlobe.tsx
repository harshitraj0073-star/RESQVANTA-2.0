"use client";

import React, { useEffect, useRef } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { SeverityLevel } from "@/types/triage";

export interface UnifiedHybridGlobeProps {
  status: "IDLE" | "SCANNING" | SeverityLevel;
  scrollProgressRef: React.RefObject<number>;
  focusLatLng?: { lat: number; lng: number } | null;
  labelsVisible?: boolean;
  interactive?: boolean;
  onSelectCoords?: (coords: string) => void;
}

const DEFAULT_LAT = 20.59;
const DEFAULT_LNG = 78.96;

const INDIA_HUBS: Array<[number, number]> = [
  [77.209, 28.6139], // Delhi
  [72.8777, 19.076], // Mumbai
  [77.5946, 12.9716], // Bengaluru
  [88.3639, 22.5726], // Kolkata
];

function getStatusColor(status: "IDLE" | "SCANNING" | SeverityLevel): string {
  if (status === "CRITICAL" || status === "HIGH") return "#ef4444";
  if (status === "MODERATE" || status === "SCANNING") return "#f59e0b";
  if (status === "LOW" || status === "NON_EMERGENCY") return "#10b981";
  return "#22d3ee";
}

function buildArcGeoJSON(targetLng: number, targetLat: number): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = INDIA_HUBS.map(([hLng, hLat], idx) => {
    const coords: Array<[number, number]> = [];
    const steps = 32;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lng = hLng + (targetLng - hLng) * t;
      const lat = hLat + (targetLat - hLat) * t + Math.sin(t * Math.PI) * 1.4;
      coords.push([lng, lat]);
    }
    return {
      type: "Feature",
      properties: { id: idx },
      geometry: { type: "LineString", coordinates: coords },
    };
  });
  return { type: "FeatureCollection", features };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

export default function UnifiedHybridGlobe({
  status,
  scrollProgressRef,
  focusLatLng,
  labelsVisible = true,
  interactive = false,
  onSelectCoords,
}: UnifiedHybridGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const markerElRef = useRef<HTMLDivElement | null>(null);
  const vignetteRef = useRef<HTMLDivElement | null>(null);
  const focusRef = useRef<{ lat: number; lng: number }>({
    lat: focusLatLng?.lat ?? DEFAULT_LAT,
    lng: focusLatLng?.lng ?? DEFAULT_LNG,
  });
  const interactiveRef = useRef(interactive);
  const hasRealFocusRef = useRef(Boolean(focusLatLng));

  interactiveRef.current = interactive;
  hasRealFocusRef.current = Boolean(focusLatLng);
  focusRef.current = {
    lat: focusLatLng?.lat ?? DEFAULT_LAT,
    lng: focusLatLng?.lng ?? DEFAULT_LNG,
  };

  // Initialize ONE single MapLibre GL JS 3D globe
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: containerRef.current,
      attributionControl: false,
      interactive: true,
      style: {
        version: 8,
        projection: { type: "globe" },
        sky: {
          "atmosphere-blend": 0.65,
        },
        sources: {
          "esri-imagery": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution:
              "Powered by Esri, Maxar, Earthstar Geographics, HERE, Garmin, © OpenStreetMap contributors",
          },
          "esri-roads": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            maxzoom: 19,
          },
          "esri-labels": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            maxzoom: 19,
          },
        },
        layers: [
          {
            id: "bg",
            type: "background",
            paint: { "background-color": "#04070d" },
          },
          {
            id: "esri-imagery-layer",
            type: "raster",
            source: "esri-imagery",
            layout: { visibility: "visible" },
          },
          {
            id: "esri-roads-layer",
            type: "raster",
            source: "esri-roads",
            layout: { visibility: "visible" },
          },
          {
            id: "esri-labels-layer",
            type: "raster",
            source: "esri-labels",
            layout: { visibility: "visible" },
          },
        ],
      },
      center: [DEFAULT_LNG - 24, DEFAULT_LAT - 2],
      zoom: 1.9,
      pitch: 10,
      bearing: 0,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-left");
    map.addControl(
      new maplibregl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: false,
      }),
      "bottom-left"
    );

    map.on("click", (e) => {
      if (!interactiveRef.current) return;
      const lat = e.lngLat.lat;
      const lng = e.lngLat.lng;
      if (markerRef.current) markerRef.current.setLngLat([lng, lat]);
      if (typeof onSelectCoords === "function") {
        onSelectCoords(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
      }
    });

    // Pulsing HTML beacon marker
    const el = document.createElement("div");
    el.style.width = "16px";
    el.style.height = "16px";
    el.style.borderRadius = "9999px";
    el.style.background = "#22d3ee";
    el.style.border = "2px solid #ffffff";
    el.style.boxShadow = "0 0 0 7px rgba(34,211,238,0.28), 0 0 22px rgba(34,211,238,0.65)";
    markerElRef.current = el;

    const marker = new maplibregl.Marker({ element: el })
      .setLngLat([DEFAULT_LNG, DEFAULT_LAT])
      .addTo(map);
    markerRef.current = marker;

    map.on("load", () => {
      if (!map.getSource("signal-arcs")) {
        map.addSource("signal-arcs", {
          type: "geojson",
          data: buildArcGeoJSON(focusRef.current.lng, focusRef.current.lat),
        });
      }
      if (!map.getLayer("signal-arcs-layer")) {
        map.addLayer({
          id: "signal-arcs-layer",
          type: "line",
          source: "signal-arcs",
          paint: {
            "line-color": "#22d3ee",
            "line-width": 2.5,
            "line-opacity": 0.9,
          },
        });
      }
    });

    // Smooth camera choreography driven by scrollProgressRef (zero React re-renders)
    let rafId = 0;
    let smoothP = 0;
    const animate = () => {
      if (interactiveRef.current) {
        if (vignetteRef.current) vignetteRef.current.style.opacity = "0";
        rafId = requestAnimationFrame(animate);
        return;
      }

      const rawP = scrollProgressRef.current ?? 0;
      smoothP = lerp(smoothP, rawP, 0.085);

      const tLat = focusRef.current.lat;
      const tLng = focusRef.current.lng;
      const finaleZoom = hasRealFocusRef.current ? 15.6 : 5.4;

      let zoom = 1.9;
      let pitch = 10;
      let bearing = 0;
      let cLng = tLng - 24;
      let cLat = tLat - 2;

      if (smoothP < 0.25) {
        const t = clamp01(smoothP / 0.25);
        zoom = lerp(1.9, 2.5, t);
        pitch = lerp(10, 18, t);
        bearing = lerp(0, -10, t);
        cLng = lerp(tLng - 24, tLng - 12, t);
        cLat = lerp(tLat - 2, tLat, t);
      } else if (smoothP < 0.55) {
        const t = clamp01((smoothP - 0.25) / 0.30);
        zoom = lerp(2.5, 3.6, t);
        pitch = lerp(18, 28, t);
        bearing = lerp(-10, 8, t);
        cLng = lerp(tLng - 12, tLng - 4, t);
        cLat = lerp(tLat, tLat, t);
      } else if (smoothP < 0.78) {
        const t = clamp01((smoothP - 0.55) / 0.23);
        zoom = lerp(3.6, 4.3, t);
        pitch = lerp(28, 32, t);
        bearing = lerp(8, 12, t);
        cLng = lerp(tLng - 4, tLng, t);
        cLat = tLat;
      } else {
        const t = clamp01((smoothP - 0.78) / 0.20);
        zoom = lerp(4.3, finaleZoom, t);
        pitch = lerp(32, hasRealFocusRef.current ? 50 : 28, t);
        bearing = lerp(12, 18, t);
        cLng = tLng;
        cLat = tLat;
      }

      map.jumpTo({ center: [cLng, cLat], zoom, pitch, bearing });

      // Fade vignette out smoothly as camera zooms into street-level satellite
      if (vignetteRef.current) {
        const vig = 1 - clamp01((zoom - 4.0) / 4.5);
        vignetteRef.current.style.opacity = vig.toFixed(3);
      }

      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    mapRef.current = map;

    return () => {
      cancelAnimationFrame(rafId);
      marker.remove();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update marker, signal arcs, and smoothly fly when interactive and focusLatLng changes
  useEffect(() => {
    const lat = focusLatLng?.lat ?? DEFAULT_LAT;
    const lng = focusLatLng?.lng ?? DEFAULT_LNG;
    if (markerRef.current) markerRef.current.setLngLat([lng, lat]);
    const map = mapRef.current;
    if (map && map.getSource("signal-arcs")) {
      (map.getSource("signal-arcs") as maplibregl.GeoJSONSource).setData(buildArcGeoJSON(lng, lat));
    }
    if (map && interactiveRef.current && focusLatLng) {
      map.flyTo({
        center: [lng, lat],
        zoom: 15.6,
        pitch: 50,
        bearing: 18,
        speed: 0.85,
        curve: 1.6,
        essential: true,
      });
    }
  }, [focusLatLng]);

  // Tint beacon & arcs live by real Gemini severity status
  useEffect(() => {
    const color = getStatusColor(status);
    if (markerElRef.current) {
      markerElRef.current.style.background = color;
      markerElRef.current.style.boxShadow = `0 0 0 7px ${color}48, 0 0 22px ${color}aa`;
    }
    const map = mapRef.current;
    if (map && map.getLayer("signal-arcs-layer")) {
      map.setPaintProperty("signal-arcs-layer", "line-color", color);
    }
  }, [status]);

  // Toggle roads & labels overlays cleanly
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const vis = labelsVisible ? "visible" : "none";
    if (map.getLayer("esri-roads-layer")) map.setLayoutProperty("esri-roads-layer", "visibility", vis);
    if (map.getLayer("esri-labels-layer")) map.setLayoutProperty("esri-labels-layer", "visibility", vis);
  }, [labelsVisible]);

  return (
    <div
      className={`fixed inset-0 bg-[#04070d] ${interactive ? "z-20 pointer-events-auto" : "z-0 pointer-events-none"}`}
    >
      <div ref={containerRef} className="w-full h-full" />
      <div
        ref={vignetteRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 60% 50%, transparent 45%, rgba(4, 7, 13, 0.72) 100%)",
          transition: "opacity 0.25s ease",
        }}
      />
    </div>
  );
}
