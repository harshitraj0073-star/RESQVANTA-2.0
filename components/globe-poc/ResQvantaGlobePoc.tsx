"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

type ImageryLayer = "esri" | "sentinel";

const PRESETS = [
  { name: "Shivajinagar Pune", lat: 18.5308, lng: 73.8475 },
  { name: "Mumbai", lat: 19.076, lng: 72.8777 },
  { name: "New Delhi", lat: 28.6139, lng: 77.209 },
];

const INDIA_HUBS: Array<[number, number]> = [
  [77.209, 28.6139], // Delhi
  [72.8777, 19.076], // Mumbai
  [77.5946, 12.9716], // Bengaluru
];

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

export default function ResQvantaGlobePoc() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);

  const [layer, setLayer] = useState<ImageryLayer>("esri");
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 20.59, lng: 78.96 });
  const [zoom, setZoom] = useState<number>(1.7);
  const [manualLat, setManualLat] = useState("18.5308");
  const [manualLng, setManualLng] = useState("73.8475");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const updateBeaconAndArcs = (lng: number, lat: number) => {
    setCoords({ lat, lng });
    setManualLat(lat.toFixed(4));
    setManualLng(lng.toFixed(4));
    if (markerRef.current) markerRef.current.setLngLat([lng, lat]);
    const map = mapRef.current;
    if (map && map.getSource("signal-arcs")) {
      (map.getSource("signal-arcs") as maplibregl.GeoJSONSource).setData(buildArcGeoJSON(lng, lat));
    }
  };

  const flyToLocation = (lat: number, lng: number) => {
    setErrorMsg(null);
    updateBeaconAndArcs(lng, lat);
    mapRef.current?.flyTo({
      center: [lng, lat],
      zoom: 16,
      pitch: 55,
      bearing: 20,
      speed: 0.75,
      curve: 1.8,
      essential: true,
    });
  };

  const backToOrbit = () => {
    mapRef.current?.flyTo({
      center: [78.96, 20.59],
      zoom: 1.7,
      pitch: 0,
      bearing: 0,
      speed: 0.85,
      curve: 1.6,
      essential: true,
    });
  };

  const handleGpsLock = () => {
    setErrorMsg(null);
    if (!navigator.geolocation) {
      setErrorMsg("Geolocation is not supported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        flyToLocation(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        setErrorMsg(`GPS denied or unavailable: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(manualLat);
    const lng = Number(manualLng);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
      setErrorMsg("Latitude must be between -90 and 90.");
      return;
    }
    if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
      setErrorMsg("Longitude must be between -180 and 180.");
      return;
    }
    flyToLocation(lat, lng);
  };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");

    const map = new maplibregl.Map({
      container: containerRef.current,
      attributionControl: false,
      style: {
        version: 8,
        projection: { type: "globe" },
        sky: {
          "atmosphere-blend": 0.65,
        },
        sources: {
          esri: {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: "Powered by Esri — Maxar, Earthstar Geographics, GIS User Community",
          },
          sentinel: {
            type: "raster",
            tiles: [
              "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg",
            ],
            tileSize: 256,
            maxzoom: 14,
            attribution: "Sentinel-2 cloudless by EOX IT Services GmbH",
          },
        },
        layers: [
          {
            id: "bg",
            type: "background",
            paint: { "background-color": "#04070d" },
          },
          {
            id: "esri-layer",
            type: "raster",
            source: "esri",
            layout: { visibility: "visible" },
          },
          {
            id: "sentinel-layer",
            type: "raster",
            source: "sentinel",
            layout: { visibility: "none" },
          },
        ],
      },
      center: [78.96, 20.59],
      zoom: 1.7,
      pitch: 0,
      bearing: 0,
    });

    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-left");

    // Pulsing cyan/crimson HTML beacon marker
    const el = document.createElement("div");
    el.style.width = "16px";
    el.style.height = "16px";
    el.style.borderRadius = "9999px";
    el.style.background = "#22d3ee";
    el.style.border = "2px solid #ffffff";
    el.style.boxShadow = "0 0 0 6px rgba(34,211,238,0.28), 0 0 18px rgba(239,68,68,0.65)";
    const marker = new maplibregl.Marker({ element: el }).setLngLat([78.96, 20.59]).addTo(map);
    markerRef.current = marker;

    map.on("load", () => {
      map.addSource("signal-arcs", {
        type: "geojson",
        data: buildArcGeoJSON(78.96, 20.59),
      });
      map.addLayer({
        id: "signal-arcs-layer",
        type: "line",
        source: "signal-arcs",
        paint: {
          "line-color": "#22d3ee",
          "line-width": 2,
          "line-opacity": 0.85,
        },
      });
    });

    map.on("click", (e) => {
      updateBeaconAndArcs(e.lngLat.lng, e.lngLat.lat);
    });

    map.on("zoom", () => {
      setZoom(Number(map.getZoom().toFixed(2)));
    });

    mapRef.current = map;

    return () => {
      marker.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    map.setLayoutProperty("esri-layer", "visibility", layer === "esri" ? "visible" : "none");
    map.setLayoutProperty("sentinel-layer", "visibility", layer === "sentinel" ? "visible" : "none");
  }, [layer]);

  return (
    <div className="relative w-screen h-screen bg-[#04070d] text-slate-100 overflow-hidden">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top Bar */}
      <div className="fixed top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-2 pointer-events-auto">
          <Link
            href="/"
            className="px-3.5 py-2 rounded-full text-xs font-semibold bg-[#04070d]/80 backdrop-blur-md border border-white/15 hover:border-cyan-400/50 text-white"
          >
            ← Back to RESQVANTA 2.0
          </Link>
          <button
            type="button"
            onClick={backToOrbit}
            className="px-3.5 py-2 rounded-full text-xs font-semibold bg-[#04070d]/80 backdrop-blur-md border border-cyan-400/35 text-cyan-300 hover:bg-cyan-400/15 cursor-pointer"
          >
            ↑ Back to Orbit
          </button>
        </div>

        <div className="flex items-center gap-2 pointer-events-auto px-3.5 py-2 rounded-full bg-[#04070d]/80 backdrop-blur-md border border-white/15 text-[11px] font-mono">
          <span className="text-cyan-300">
            {coords.lat.toFixed(4)}° N, {coords.lng.toFixed(4)}° E
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-slate-300">z={zoom}</span>
          <span className="text-slate-500">|</span>
          <button
            type="button"
            onClick={() => setLayer((l) => (l === "esri" ? "sentinel" : "esri"))}
            className="text-emerald-300 hover:text-emerald-200 cursor-pointer font-semibold"
          >
            {layer === "esri" ? "Esri World Imagery" : "EOX Sentinel-2"}
          </button>
        </div>
      </div>

      {/* Compact Dark-Glass Control Panel */}
      <div className="fixed top-20 left-4 z-20 w-[min(300px,90vw)] p-4 rounded-2xl bg-[#04070d]/82 backdrop-blur-xl border border-cyan-400/25 space-y-3 text-xs">
        <div className="font-bold tracking-[0.12em] uppercase text-cyan-400 text-[10px]">
          Free Globe → Satellite POC (0 API Key)
        </div>

        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => flyToLocation(p.lat, p.lng)}
              className="px-2.5 py-1.5 rounded-full bg-white/[0.06] hover:bg-cyan-400/20 border border-white/15 hover:border-cyan-400/45 text-slate-200 cursor-pointer"
            >
              {p.name}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleGpsLock}
          className="w-full py-2 rounded-full font-semibold bg-cyan-400/20 border border-cyan-400/50 text-cyan-200 hover:bg-cyan-400/30 cursor-pointer"
        >
          Lock Browser GPS
        </button>

        <form onSubmit={handleManualSubmit} className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              step="any"
              value={manualLat}
              onChange={(e) => setManualLat(e.target.value)}
              placeholder="Lat (-90..90)"
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/15 text-white font-mono text-[11px]"
            />
            <input
              type="number"
              step="any"
              value={manualLng}
              onChange={(e) => setManualLng(e.target.value)}
              placeholder="Lng (-180..180)"
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] border border-white/15 text-white font-mono text-[11px]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-1.5 rounded-full font-semibold bg-cyan-400 text-[#04070d] hover:bg-cyan-300 cursor-pointer"
          >
            Fly to Location
          </button>
        </form>

        {errorMsg && (
          <div className="p-2 rounded-lg bg-red-500/15 border border-red-500/40 text-red-200 text-[11px]">
            {errorMsg}
          </div>
        )}

        <p className="text-[10px] text-slate-400 leading-relaxed">
          Click anywhere on the globe to move the beacon. Zero API keys or credit cards required.
        </p>
      </div>
    </div>
  );
}
