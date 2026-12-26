"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import dynamic from "next/dynamic";
import Lenis from "lenis";
import { InputConsole } from "@/components/ui/InputConsole";
import { ActionCard } from "@/components/ui/ActionCard";
import { IncidentRadar } from "@/components/ui/IncidentRadar";
import { TriageReport, SeverityLevel } from "@/types/triage";
import { SupportedLanguage, UI_TRANSLATIONS } from "@/lib/translations";
import { AlertCircle, Loader2 } from "lucide-react";

const SceneCanvas = dynamic(() => import("@/components/scene/SceneCanvas"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-0 bg-[#04070d]" />,
});
const UnifiedHybridGlobe = dynamic(() => import("@/components/scene/UnifiedHybridGlobe"), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-0 bg-[#04070d]" />,
});

type AnalysisLifecycle = "idle" | "validating" | "analyzing" | "success" | "error";
type ConsoleTab = "input" | "action" | "radar";

interface AnalysisPayload {
  text: string;
  imageBase64: string | null;
  imageMimeType: string | null;
  gpsCoords: string | null;
  manualLocation: string;
}

const CHAPTERS = [
  { id: "ch01", num: "01" },
  { id: "ch02", num: "02" },
  { id: "ch03", num: "03" },
  { id: "ch04", num: "04" },
  { id: "ch05", num: "05" },
];

const PAGE_COPY: Record<
  SupportedLanguage,
  {
    liteOn: string;
    liteOff: string;
    call112: string;
    workspace: string;
    ch01Eyebrow: string;
    ch01Line1: string;
    ch01Line2: string;
    ch01Body: string;
    scrollCue: string;
    ch02Eyebrow: string;
    ch02Line1: string;
    ch02Line2: string;
    ch02Body: string;
    ch03Eyebrow: string;
    ch03Line1: string;
    ch03Line2: string;
    ch03Body: string;
    ch04Eyebrow: string;
    ch04Title: string;
    tabInput: string;
    tabAction: string;
    tabRadar: string;
    gpsHint: string;
    locateBtn: string;
    zoomBackBtn: string;
    ch05Eyebrow: string;
    ch05Line1: string;
    ch05Line2: string;
    ch05Body: string;
    call112Full: string;
    launchConsole: string;
    orbitBtn: string;
    divePune: string;
    labelsOn: string;
    labelsOff: string;
    radarBtn: string;
    closeBtn: string;
  }
> = {
  "en-IN": {
    liteOn: "2D Lite",
    liteOff: "3D On",
    call112: "Call 112",
    workspace: "Workspace",
    ch01Eyebrow: "01 · Golden Hour Intelligence",
    ch01Line1: "REAL-TIME",
    ch01Line2: "RESQVANTA 2.0",
    ch01Body: "From human panic to structured safety guidance and generic 112 dispatch packets in under 2 seconds.",
    scrollCue: "Scroll to explore ↓",
    ch02Eyebrow: "02 · Multilingual Distress Intake",
    ch02Line1: "SIGNAL",
    ch02Line2: "IGNITION",
    ch02Body: "Accepts fragmented voice, photo, and text emergency reports across EN · हिं · म · ગુ.",
    ch03Eyebrow: "03 · Voice · Vision · GPS",
    ch03Line1: "EPISTEMIC",
    ch03Line2: "VERIFICATION",
    ch03Body: "Explicitly separates user-reported facts, visual inferences, and missing critical details to prevent hallucinations.",
    ch04Eyebrow: "04 · Live Dispatch Console",
    ch04Title: "Real Gemini Emergency Triage",
    tabInput: "Input",
    tabAction: "Action Card",
    tabRadar: "Radar & History",
    gpsHint: "Add GPS or a landmark to zoom into street-level satellite view.",
    locateBtn: "↓ Locate on Globe & Satellite Map",
    zoomBackBtn: "↑ Zoom Back to Globe",
    ch05Eyebrow: "05 · Action Ready",
    ch05Line1: "112 BRIDGE",
    ch05Line2: "READY",
    ch05Body: "Keep scrolling to plunge straight into the satellite map view — or call 112 directly.",
    call112Full: "Call 112 Emergency",
    launchConsole: "Launch Dispatch Console →",
    orbitBtn: "↑ Orbit",
    divePune: "Dive Pune",
    labelsOn: "Labels",
    labelsOff: "Labels Off",
    radarBtn: "Radar",
    closeBtn: "Close",
  },
  "hi-IN": {
    liteOn: "2D लाइट",
    liteOff: "3D चालू",
    call112: "112 कॉल",
    workspace: "वर्कस्पेस",
    ch01Eyebrow: "01 · गोल्डन आवर इंटेलिजेंस",
    ch01Line1: "रियल-टाइम",
    ch01Line2: "रेस्क्वांटा 2.0",
    ch01Body: "घबराहट को 2 सेकंड से कम में सुरक्षित निर्देशों और 112 डिस्पैच पैकेट में बदलें।",
    scrollCue: "नीचे स्क्रॉल करें ↓",
    ch02Eyebrow: "02 · बहुभाषी आपातकालीन इनटेक",
    ch02Line1: "सिग्नल",
    ch02Line2: "इग्निशन",
    ch02Body: "EN · हिं · म · ગુ में आवाज़, फोटो और टेक्स्ट से आपातकालीन रिपोर्ट लें।",
    ch03Eyebrow: "03 · वॉइस · विज़न · GPS",
    ch03Line1: "सटीक",
    ch03Line2: "सत्यापन",
    ch03Body: "तथ्यों, दृश्य अनुमानों और लापता महत्वपूर्ण जानकारी को स्पष्ट रूप से अलग करता है।",
    ch04Eyebrow: "04 · लाइव डिस्पैच कंसोल",
    ch04Title: "रियल जेमिनी आपातकालीन ट्राइएज",
    tabInput: "इनपुट",
    tabAction: "एक्शन कार्ड",
    tabRadar: "रडार और इतिहास",
    gpsHint: "सैटेलाइट दृश्य के लिए GPS या लैंडमार्क जोड़ें।",
    locateBtn: "↓ ग्लोब और सैटेलाइट पर देखें",
    zoomBackBtn: "↑ वापस ग्लोब पर",
    ch05Eyebrow: "05 · कार्रवाई के लिए तैयार",
    ch05Line1: "112 ब्रिज",
    ch05Line2: "तैयार",
    ch05Body: "सीधे सैटेलाइट मैप में उतरने के लिए स्क्रॉल करें — या तुरंत 112 पर कॉल करें।",
    call112Full: "112 आपातकालीन कॉल",
    launchConsole: "डिस्पैच कंसोल खोलें →",
    orbitBtn: "↑ ऑर्बिट",
    divePune: "पुणे देखें",
    labelsOn: "लेबल",
    labelsOff: "लेबल बंद",
    radarBtn: "रडार",
    closeBtn: "बंद करें",
  },
  "mr-IN": {
    liteOn: "2D लाइट",
    liteOff: "3D चालू",
    call112: "112 कॉल",
    workspace: "वर्कस्पेस",
    ch01Eyebrow: "01 · गोल्डन अवर इंटेलिजन्स",
    ch01Line1: "रिअल-टाइम",
    ch01Line2: "रेस्क्वांटा 2.0",
    ch01Body: "घाबरगुंडीचे 2 सेकंदांत अचूक सुरक्षा सूचना आणि 112 डिस्पॅच पॅकेटमध्ये रूपांतर करा.",
    scrollCue: "पुढे पाहण्यासाठी स्क्रोल करा ↓",
    ch02Eyebrow: "02 · बहुभाषिक आपत्कालीन इनपुट",
    ch02Line1: "सिग्नल",
    ch02Line2: "इग्निशन",
    ch02Body: "EN · हिं · म · ગુ मध्ये आवाज, फोटो आणि मजकुराद्वारे तातडीची नोंद घ्या.",
    ch03Eyebrow: "03 · व्हॉइस · व्हिजन · GPS",
    ch03Line1: "अचूक",
    ch03Line2: "पडताळणी",
    ch03Body: "तथ्ये, दृश्य अंदाज आणि अपुरी महत्त्वाची माहिती स्वतंत्रपणे दर्शवते.",
    ch04Eyebrow: "04 · लाइव्ह डिस्पॅच कंसोल",
    ch04Title: "रिअल जेमिनी आपत्कालीन ट्रायएज",
    tabInput: "इनपुट",
    tabAction: "अॅक्शन कार्ड",
    tabRadar: "रडार आणि इतिहास",
    gpsHint: "सॅटेलाइट दृश्यासाठी GPS किंवा ठिकाण जोडा.",
    locateBtn: "↓ ग्लोब आणि सॅटेलाइटवर पहा",
    zoomBackBtn: "↑ परत ग्लोबवर",
    ch05Eyebrow: "05 · मदतीसाठी सज्ज",
    ch05Line1: "112 ब्रिज",
    ch05Line2: "सज्ज",
    ch05Body: "थेट सॅटेलाइट नकाशावर जाण्यासाठी स्क्रोल करा — किंवा लगेच 112 वर कॉल करा.",
    call112Full: "112 आपत्कालीन कॉल",
    launchConsole: "डिस्पॅच कंसोल उघडा →",
    orbitBtn: "↑ ऑर्बिट",
    divePune: "पुणे पहा",
    labelsOn: "लेबल",
    labelsOff: "लेबल बंद",
    radarBtn: "रडार",
    closeBtn: "बंद करा",
  },
  "gu-IN": {
    liteOn: "2D લાઇટ",
    liteOff: "3D ચાલુ",
    call112: "112 કૉલ",
    workspace: "વર્કસ્પેસ",
    ch01Eyebrow: "01 · ગોલ્ડન અવર ઇન્ટેલિજન્સ",
    ch01Line1: "રિયલ-ટાઇમ",
    ch01Line2: "રેસ્ક્વાંટા 2.0",
    ch01Body: "ગભરાટને 2 સેકન્ડથી ઓછા સમયમાં સુરક્ષા સૂચનાઓ અને 112 ડિસ્પેચ પેકેટમાં બદલો.",
    scrollCue: "આગળ જોવા સ્ક્રોલ કરો ↓",
    ch02Eyebrow: "02 · બહુભાષી કટોકટી ઇનપુટ",
    ch02Line1: "સિગ્નલ",
    ch02Line2: "ઇગ્નિશન",
    ch02Body: "EN · हिं · म · ગુ માં અવાજ, ફોટો અને ટેક્સ્ટ દ્વારા તાત્કાલિક રિપોર્ટ લો.",
    ch03Eyebrow: "03 · વોઇસ · વિઝન · GPS",
    ch03Line1: "ચોક્કસ",
    ch03Line2: "ચકાસણી",
    ch03Body: "હકીકતો, દ્રશ્ય અનુમાનો અને ખૂટતી મહત્વની માહિતીને સ્પષ્ટ રીતે અલગ કરે છે.",
    ch04Eyebrow: "04 · લાઇવ ડિસ્પેચ કન્સોલ",
    ch04Title: "રિયલ જેમિની ઇમરજન્સી ટ્રાએજ",
    tabInput: "ઇનપુટ",
    tabAction: "એક્શન કાર્ડ",
    tabRadar: "રડાર અને ઇતિહાસ",
    gpsHint: "સેટેલાઇટ દૃશ્ય માટે GPS અથવા સ્થળ ઉમેરો.",
    locateBtn: "↓ ગ્લોબ અને સેટેલાઇટ પર જુઓ",
    zoomBackBtn: "↑ પાછા ગ્લોબ પર",
    ch05Eyebrow: "05 · મદદ માટે તૈયાર",
    ch05Line1: "112 બ્રિજ",
    ch05Line2: "તૈયાર",
    ch05Body: "સીધા સેટેલાઇટ નકશામાં જવા માટે સ્ક્રોલ કરો — અથવા તરત 112 પર કૉલ કરો.",
    call112Full: "112 ઇમરજન્સી કૉલ",
    launchConsole: "ડિસ્પેચ કન્સોલ ખોલો →",
    orbitBtn: "↑ ઓર્બિટ",
    divePune: "પુણે જુઓ",
    labelsOn: "લેબલ",
    labelsOff: "લેબલ બંધ",
    radarBtn: "રડાર",
    closeBtn: "બંધ કરો",
  },
};

export default function ResQvantaApp() {
  const [is3DMode, setIs3DMode] = useState(true);
  const [activeChapter, setActiveChapter] = useState(0);
  const [consoleTab, setConsoleTab] = useState<ConsoleTab>("input");
  const [activeHotspot, setActiveHotspot] = useState<string | null>("multimodal");
  const [language, setLanguage] = useState<SupportedLanguage>("en-IN");

  // Unified Controlled Draft State
  const [inputText, setInputText] = useState("");
  const [manualLocation, setManualLocation] = useState("");
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [imageMimeType, setImageMimeType] = useState<string | null>(null);
  const [gpsCoords, setGpsCoords] = useState<string | null>(null);
  const [diveActive, setDiveActive] = useState(false);

  // Real Analysis State
  const [lifecycle, setLifecycle] = useState<AnalysisLifecycle>("idle");
  const [pendingSnapshotText, setPendingSnapshotText] = useState("");
  const [isResolving, setIsResolving] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [triageReport, setTriageReport] = useState<TriageReport | null>(null);
  const [incidentFeed, setIncidentFeed] = useState<TriageReport[]>([]);
  const [lastPayload, setLastPayload] = useState<AnalysisPayload | null>(null);

  const activeRequestIdRef = useRef<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollProgressRef = useRef<number>(0);
  const lenisRef = useRef<Lenis | null>(null);
  const [mapDrawerOpen, setMapDrawerOpen] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState(true);
  const [inFinale, setInFinale] = useState(false);
  const [showHybridMap, setShowHybridMap] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ display_name: string; lat: string; lon: string }>>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Debounced free OpenStreetMap Nominatim location search (zero API key)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!inFinale || q.length < 3) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5`
        );
        if (res.ok) {
          const data = await res.json();
          setSearchResults(Array.isArray(data) ? data : []);
        }
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [searchQuery, inFinale]);

  // Force dark obsidian 2.0 theme
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", "dark");
  }, []);

  // Smooth scrolling via Lenis driving the live 3D Earth camera without per-frame React re-renders
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) setIs3DMode(false);
    const lenis = new Lenis({ lerp: 0.075, smoothWheel: !reduced, syncTouch: false });
    lenisRef.current = lenis;
    let rafId = 0;
    let lastIdx = -1;

    const raf = (time: number) => {
      lenis.raf(time);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const p = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      scrollProgressRef.current = p;

      const nowShowMap = p >= 0.72;
      setShowHybridMap((prev) => (prev === nowShowMap ? prev : nowShowMap));
      const nowFinale = p >= 0.90;
      setInFinale((prev) => (prev === nowFinale ? prev : nowFinale));

      const idx = Math.min(4, Math.floor(p * 5));
      if (idx !== lastIdx) {
        lastIdx = idx;
        setActiveChapter(idx);
      }
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollToId = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { duration: 1.0 });
    } else {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  // Parse real GPS coordinates ("lat, lng") so the 3D globe rotates to the user's location
  const focusLatLng = useMemo(() => {
    if (!gpsCoords) return null;
    const parts = gpsCoords.split(",").map((s) => parseFloat(s.trim()));
    if (parts.length === 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      return { lat: parts[0], lng: parts[1] };
    }
    return null;
  }, [gpsCoords]);

  const t = UI_TRANSLATIONS[language];
  const copy = PAGE_COPY[language];
  const isLoading = lifecycle === "validating" || lifecycle === "analyzing";
  const coreStatus: "IDLE" | "SCANNING" | SeverityLevel = isLoading
    ? "SCANNING"
    : triageReport
    ? triageReport.severity_level
    : "IDLE";

  const handleAnalyze = async (payload: {
    text: string;
    imageBase64: string | null;
    imageMimeType: string | null;
    gpsCoords: string | null;
    manualLocation?: string;
    targetLangOverride?: SupportedLanguage;
  }) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();

    const cleanText = payload.text.trim();
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    activeRequestIdRef.current = requestId;
    const controller = new AbortController();
    abortControllerRef.current = controller;
    // 20-second safety timeout so primary (8s) + fallback (9s) both have room
    let timedOut = false;
    const timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 20000);

    setLifecycle("analyzing");
    setTriageReport(null);
    setApiError(null);
    setPendingSnapshotText(cleanText || "[Scene Photo]");
    setLastPayload({
      text: cleanText,
      imageBase64: payload.imageBase64,
      imageMimeType: payload.imageMimeType,
      gpsCoords: payload.gpsCoords,
      manualLocation: payload.manualLocation || "",
    });
    if (payload.gpsCoords && payload.gpsCoords.includes(",")) {
      setDiveActive(true);
    }
    setConsoleTab("action");
    scrollToId("ch04");

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          requestId,
          text: cleanText,
          imageBase64: payload.imageBase64,
          imageMimeType: payload.imageMimeType,
          gpsCoords: payload.gpsCoords,
          manualLocation: payload.manualLocation || "",
          language: payload.targetLangOverride || language,
        }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `Server returned HTTP ${res.status}`);
      }
      const data: TriageReport = await res.json();
      if (activeRequestIdRef.current !== requestId) return;
      setTriageReport(data);
      setIncidentFeed((prev) => [data, ...prev.filter((i) => i.requestId !== data.requestId)]);
      setLifecycle("success");
    } catch (err: unknown) {
      if ((err as { name?: string })?.name === "AbortError" && !timedOut) return;
      if (activeRequestIdRef.current !== requestId) return;
      setLifecycle("error");
      setApiError(
        timedOut
          ? "Request timed out after 20 seconds. Check your connection / API key, retry, or call 112 immediately."
          : err instanceof Error
          ? err.message
          : "Could not complete Gemini analysis. If this is an emergency, please call 112 immediately."
      );
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const handleResolveMissing = async (additionalDetails: string) => {
    if (!lastPayload || isResolving) return;
    setIsResolving(true);
    setApiError(null);
    const requestId = `req_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    activeRequestIdRef.current = requestId;
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...lastPayload,
          requestId,
          followUpContext: additionalDetails,
          language,
        }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to update analysis.");
      }
      const updated: TriageReport = await res.json();
      if (activeRequestIdRef.current !== requestId) return;
      setTriageReport(updated);
      setIncidentFeed((prev) => [updated, ...prev]);
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : "Could not update report.");
    } finally {
      setIsResolving(false);
    }
  };

  const handleClear = () => {
    setInputText("");
    setManualLocation("");
    setImageBase64(null);
    setImageMimeType(null);
    setGpsCoords(null);
    setApiError(null);
  };

  return (
    <div className="min-h-screen relative overflow-x-clip bg-[#04070d] text-slate-100 selection:bg-cyan-400 selection:text-slate-950">
      {/* Chapters 01–04: Cool Three.js Globe (unmounts in Finale to save M5 memory) */}
      {is3DMode && !inFinale && (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <SceneCanvas
            status={coreStatus}
            viewMode="hero"
            theme="dark"
            activeHotspot={activeHotspot}
            onSelectHotspot={setActiveHotspot}
            t={t}
            gpsCoords={gpsCoords}
            scrollProgressRef={scrollProgressRef}
            focusLatLng={focusLatLng}
          />
        </div>
      )}

      {/* Chapter 05 → Finale: Interactive MapLibre Hybrid Satellite Handoff (z-20 above <main> when active) */}
      {is3DMode && showHybridMap && (
        <UnifiedHybridGlobe
          status={coreStatus}
          scrollProgressRef={scrollProgressRef}
          focusLatLng={focusLatLng}
          labelsVisible={labelsVisible}
          interactive={inFinale}
          onSelectCoords={(c) => setGpsCoords(c)}
        />
      )}

      {/* Subtle 8-Column Hairline Grid & Contrast Scrim */}
      <div className="rq2-grid-overlay" aria-hidden="true" />
      <div className="rq2-scrim" aria-hidden="true" />

      {/* Minimal Fixed 2.0 Top Bar */}
      <header className="fixed top-0 inset-x-0 h-[60px] z-50 px-4 sm:px-10 flex items-center justify-between bg-[#04070d]/50 backdrop-blur-md border-b border-white/[0.06]">
        <button
          type="button"
          onClick={() => scrollToId("ch01")}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold tracking-[0.14em] text-white cursor-pointer"
        >
          <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
          <span>
            RESQVANTA <strong className="text-cyan-400">2.0</strong>
          </span>
        </button>

        <nav className="flex items-center gap-2" aria-label="Primary actions">
          <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-full bg-white/[0.06] border border-white/[0.12]">
            {(
              [
                { code: "en-IN", label: "EN" },
                { code: "hi-IN", label: "हिं" },
                { code: "mr-IN", label: "म" },
                { code: "gu-IN", label: "ગુ" },
              ] as const
            ).map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLanguage(l.code)}
                className={`px-2 py-1 rounded-full text-[11px] font-bold transition cursor-pointer ${
                  language === l.code
                    ? "bg-cyan-400 text-[#04070d]"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setIs3DMode((v) => !v)}
            className="hidden sm:inline-flex items-center px-3.5 h-9 rounded-full text-xs font-semibold bg-white/[0.06] text-slate-200 border border-white/[0.14] hover:bg-white/[0.1] cursor-pointer"
          >
            {is3DMode ? copy.liteOn : copy.liteOff}
          </button>
          <a
            href="tel:112"
            className="inline-flex items-center px-3.5 h-9 rounded-full text-xs font-semibold bg-red-500/20 text-red-200 border border-red-500/55 hover:bg-red-500/30"
          >
            {copy.call112}
          </a>
          <button
            type="button"
            onClick={() => {
              setConsoleTab("input");
              scrollToId("ch04");
            }}
            className="inline-flex items-center px-4 h-9 rounded-full text-xs font-semibold bg-cyan-400 text-[#04070d] hover:bg-cyan-300 cursor-pointer"
          >
            {copy.workspace}
          </button>
        </nav>
      </header>

      {/* 5-Chapter Continuous 2.0 Scroll Journey */}
      <main className="relative z-10">
        {/* 01 · HERO */}
        <section id="ch01" className="min-h-screen px-6 sm:px-16 lg:px-24 flex items-center">
          <div className="max-w-xl pt-12">
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-cyan-400 mb-4">
              {copy.ch01Eyebrow}
            </div>
            <h1 className="text-5xl sm:text-7xl font-extrabold leading-[0.94] tracking-[-0.03em] uppercase mb-5">
              <span className="block text-white">{copy.ch01Line1}</span>
              <span className="block text-cyan-400">{copy.ch01Line2}</span>
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-[42ch] leading-relaxed mb-8">
              {copy.ch01Body}
            </p>
            <button
              type="button"
              onClick={() => scrollToId("ch02")}
              className="text-xs font-semibold tracking-[0.16em] uppercase text-slate-400 hover:text-cyan-400 transition cursor-pointer"
            >
              {copy.scrollCue}
            </button>
          </div>
        </section>

        {/* 02 · SIGNAL IGNITION */}
        <section id="ch02" className="min-h-screen px-6 sm:px-16 lg:px-24 flex items-center">
          <div className="max-w-xl">
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-cyan-400 mb-4">
              {copy.ch02Eyebrow}
            </div>
            <h2 className="text-4xl sm:text-6xl font-extrabold leading-[0.96] tracking-[-0.03em] uppercase mb-5">
              <span className="block text-white">{copy.ch02Line1}</span>
              <span className="block text-cyan-400">{copy.ch02Line2}</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-300 max-w-[42ch] leading-relaxed">
              {copy.ch02Body}
            </p>
          </div>
        </section>

        {/* 03 · EPISTEMIC VERIFICATION */}
        <section id="ch03" className="min-h-screen px-6 sm:px-16 lg:px-24 flex items-center">
          <div className="max-w-xl">
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-cyan-400 mb-4">
              {copy.ch03Eyebrow}
            </div>
            <h2 className="text-4xl sm:text-6xl font-extrabold leading-[0.96] tracking-[-0.03em] uppercase mb-5">
              <span className="block text-white">{copy.ch03Line1}</span>
              <span className="block text-cyan-400">{copy.ch03Line2}</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-300 max-w-[44ch] leading-relaxed">
              {copy.ch03Body}
            </p>
          </div>
        </section>

        {/* 04 · LIVE DISPATCH CONSOLE (100% Real Original Functions) */}
        <section id="ch04" className="min-h-screen px-4 sm:px-10 py-24 flex items-center justify-center">
          <div className="rq2-console w-full max-w-5xl p-4 sm:p-6 md:p-8 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-white/[0.08]">
              <div>
                <div className="text-[10px] font-bold tracking-[0.18em] uppercase text-cyan-400">
                  {copy.ch04Eyebrow}
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-white">
                  {copy.ch04Title}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["input", "action", "radar"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setConsoleTab(tab)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                      consoleTab === tab
                        ? "bg-cyan-400/20 text-cyan-300 border border-cyan-400/50"
                        : "bg-white/[0.05] text-slate-300 border border-white/[0.1] hover:bg-white/[0.09]"
                    }`}
                  >
                    {tab === "input"
                      ? copy.tabInput
                      : tab === "action"
                      ? copy.tabAction
                      : `${copy.tabRadar} (${incidentFeed.length})`}
                  </button>
                ))}
              </div>
            </div>

            {apiError && (
              <div className="mb-4 p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-200 text-sm flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{apiError}</span>
                </span>
                <span className="flex items-center gap-2">
                  {lastPayload && (
                    <button
                      type="button"
                      onClick={() => handleAnalyze(lastPayload)}
                      className="px-3 py-1 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                    >
                      Retry
                    </button>
                  )}
                  <a
                    href="tel:112"
                    className="px-3 py-1 rounded-full text-xs font-semibold bg-red-500/30 hover:bg-red-500/45 text-red-100"
                  >
                    Call 112
                  </a>
                </span>
              </div>
            )}

            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              {focusLatLng ? (
                <button
                  type="button"
                  onClick={() => {
                    const next = !diveActive;
                    setDiveActive(next);
                    if (next) setConsoleTab("radar");
                  }}
                  className="px-3 py-1.5 rounded-full font-semibold bg-cyan-400/15 border border-cyan-400/40 text-cyan-300 hover:bg-cyan-400/25 cursor-pointer"
                >
                  {diveActive ? copy.zoomBackBtn : copy.locateBtn}
                </button>
              ) : (
                <span className="text-slate-400">
                  {copy.gpsHint}
                </span>
              )}
            </div>

            {consoleTab === "input" && (
              <InputConsole
                onAnalyze={handleAnalyze}
                isLoading={isLoading}
                theme="dark"
                language={language}
                t={t}
                inputText={inputText}
                onInputTextChange={setInputText}
                manualLocation={manualLocation}
                onManualLocationChange={setManualLocation}
                imageBase64={imageBase64}
                imageMimeType={imageMimeType}
                onImageChange={(b64, mime) => {
                  setImageBase64(b64);
                  setImageMimeType(mime);
                }}
                gpsCoords={gpsCoords}
                onGpsCoordsChange={setGpsCoords}
                onCancelAnalysis={() => {
                  if (abortControllerRef.current) abortControllerRef.current.abort();
                  activeRequestIdRef.current = null;
                  setLifecycle("idle");
                }}
                isDraftModified={Boolean(triageReport && inputText.trim() && inputText.trim() !== lastPayload?.text?.trim())}
              />
            )}

            {consoleTab === "action" && (
              <div>
                {isLoading ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-300">
                    <Loader2 className="w-7 h-7 animate-spin text-cyan-400" />
                    <p className="text-sm">Analyzing “{pendingSnapshotText}” with Gemini…</p>
                  </div>
                ) : triageReport ? (
                  <ActionCard
                    report={triageReport}
                    onResolveMissingInfo={handleResolveMissing}
                    onTranslateActiveReport={() => {
                      if (lastPayload) handleAnalyze({ ...lastPayload, targetLangOverride: language });
                    }}
                    isResolving={isResolving}
                    theme="dark"
                    language={language}
                    t={t}
                  />
                ) : (
                  <div className="py-12 text-center text-slate-400 text-sm">
                    Submit an emergency report in the <strong>Input</strong> tab to generate a live Gemini Action Card.
                  </div>
                )}
              </div>
            )}

            {consoleTab === "radar" && (
              <IncidentRadar
                gpsCoords={gpsCoords}
                onGpsCoordsChange={setGpsCoords}
                activeReport={triageReport}
                theme="dark"
                language={language}
              />
            )}
          </div>
        </section>

        {/* 05 · 112 BRIDGE READY + CONTINUOUS DIVE FINALE */}
        <section id="ch05" className="min-h-[180vh] px-6 sm:px-16 lg:px-24 flex items-start pt-[28vh]">
          <div
            className={`max-w-xl transition-opacity duration-300 ${
              inFinale ? "pointer-events-none opacity-0" : "opacity-100"
            }`}
          >
            <div className="text-[11px] font-bold tracking-[0.2em] uppercase text-emerald-400 mb-4">
              {copy.ch05Eyebrow}
            </div>
            <h2 className="text-4xl sm:text-6xl font-extrabold leading-[0.96] tracking-[-0.03em] uppercase mb-5">
              <span className="block text-white">{copy.ch05Line1}</span>
              <span className="block text-emerald-400">{copy.ch05Line2}</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-300 max-w-[42ch] leading-relaxed mb-8">
              {copy.ch05Body}
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="tel:112"
                className="inline-flex items-center px-6 h-12 rounded-full text-sm font-semibold bg-red-500/20 text-red-200 border border-red-500/55 hover:bg-red-500/30"
              >
                {copy.call112Full}
              </a>
              <button
                type="button"
                onClick={() => {
                  setConsoleTab("input");
                  scrollToId("ch04");
                }}
                className="inline-flex items-center px-6 h-12 rounded-full text-sm font-semibold bg-cyan-400 text-[#04070d] hover:bg-cyan-300 cursor-pointer"
              >
                {copy.launchConsole}
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Finale Interactive Floating Bar (appears on the SAME live MapLibre globe at bottom of scroll) */}
      {inFinale && (
        <>
          <div className="fixed top-[72px] left-1/2 -translate-x-1/2 z-40 flex flex-nowrap whitespace-nowrap max-w-[96vw] overflow-x-auto items-center gap-2 px-3 py-1.5 rounded-full bg-[#04070d]/85 backdrop-blur-md border border-cyan-400/25 shadow-xl text-xs">
            <button
              type="button"
              onClick={() => scrollToId("ch04")}
              className="px-3 py-1 rounded-full font-semibold bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
            >
              {copy.orbitBtn}
            </button>
            <span className="font-mono text-cyan-300 px-1.5 shrink-0">
              {(focusLatLng?.lat ?? 20.59).toFixed(2)}°N, {(focusLatLng?.lng ?? 78.96).toFixed(2)}°E
            </span>
            <button
              type="button"
              onClick={() => setGpsCoords("18.5308, 73.8475")}
              className="px-3 py-1 rounded-full font-semibold bg-cyan-400/20 border border-cyan-400/45 text-cyan-200 hover:bg-cyan-400/30 cursor-pointer shrink-0"
            >
              {copy.divePune}
            </button>
            <button
              type="button"
              onClick={() => setLabelsVisible((v) => !v)}
              className="px-3 py-1 rounded-full font-semibold bg-white/10 hover:bg-white/20 text-slate-200 cursor-pointer shrink-0"
            >
              {labelsVisible ? copy.labelsOn : copy.labelsOff}
            </button>
            <a
              href="tel:112"
              className="px-3 py-1 rounded-full font-semibold bg-red-500/25 border border-red-500/50 text-red-100 shrink-0"
            >
              112
            </a>
            <button
              type="button"
              onClick={() => setMapDrawerOpen((v) => !v)}
              className="px-3 py-1 rounded-full font-semibold bg-cyan-400/20 border border-cyan-400/40 text-cyan-200 cursor-pointer shrink-0"
            >
              {mapDrawerOpen ? copy.closeBtn : copy.radarBtn}
            </button>
          </div>

          <div className="fixed top-[120px] left-1/2 -translate-x-1/2 z-40 w-[min(360px,92vw)]">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                language === "hi-IN"
                  ? "स्थान खोजें (जैसे पुणे, मुंबई)…"
                  : language === "mr-IN"
                  ? "ठिकाण शोधा (उदा. पुणे, मुंबई)…"
                  : language === "gu-IN"
                  ? "સ્થળ શોધો (જેમ કે પુણે, મુંબઈ)…"
                  : "Search place (e.g., Shivajinagar Pune)…"
              }
              className="w-full px-4 py-2 rounded-full text-xs bg-[#04070d]/88 backdrop-blur-md border border-cyan-400/30 text-white placeholder:text-slate-400 focus:outline-none focus:border-cyan-400"
            />
            {isSearching && (
              <div className="mt-1 px-3 py-1.5 rounded-xl bg-[#04070d]/90 text-[11px] text-slate-400">
                Searching…
              </div>
            )}
            {searchResults.length > 0 && (
              <div className="mt-1.5 rounded-2xl bg-[#04070d]/94 backdrop-blur-xl border border-cyan-400/25 overflow-hidden shadow-2xl">
                {searchResults.map((item, i) => (
                  <button
                    key={`${item.lat}-${item.lon}-${i}`}
                    type="button"
                    onClick={() => {
                      const lat = parseFloat(item.lat);
                      const lng = parseFloat(item.lon);
                      if (Number.isFinite(lat) && Number.isFinite(lng)) {
                        setGpsCoords(`${lat.toFixed(4)}, ${lng.toFixed(4)}`);
                        setSearchQuery(item.display_name.split(",")[0]);
                        setSearchResults([]);
                      }
                    }}
                    className="w-full text-left px-3.5 py-2 text-[11px] text-slate-200 hover:bg-cyan-400/15 border-b border-white/[0.06] last:border-b-0 cursor-pointer truncate"
                  >
                    {item.display_name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {mapDrawerOpen && (
            <div className="fixed top-[128px] right-4 bottom-20 w-[min(420px,92vw)] z-40 overflow-y-auto p-4 rounded-2xl bg-[#04070d]/92 backdrop-blur-xl border border-cyan-400/25 shadow-2xl">
              <IncidentRadar
                gpsCoords={gpsCoords}
                onGpsCoordsChange={setGpsCoords}
                activeReport={triageReport}
                theme="dark"
                language={language}
              />
            </div>
          )}
        </>
      )}

      {/* Bottom Minimal 01–05 Dot Rail */}
      <nav
        aria-label="Chapter progress"
        className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1.5 p-1.5 rounded-full bg-[#04070d]/70 backdrop-blur-md border border-white/[0.1]"
      >
        {CHAPTERS.map((ch, idx) => (
          <button
            key={ch.id}
            type="button"
            onClick={() => scrollToId(ch.id)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold tracking-[0.08em] transition cursor-pointer ${
              activeChapter === idx
                ? "bg-cyan-400/20 text-cyan-300"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {ch.num}
          </button>
        ))}
      </nav>
    </div>
  );
}
