"use client";

import React, { useMemo, useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { SeverityLevel } from "@/types/triage";
import { UIStrings } from "@/lib/translations";

export interface PhotorealisticEarthSceneProps {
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

const EARTH_RADIUS = 1.72;
const DEFAULT_LAT = 20.59; // India center
const DEFAULT_LNG = 78.96;

function latLonToVec3(latDeg: number, lonDeg: number, radius = EARTH_RADIUS): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - latDeg);
  const theta = THREE.MathUtils.degToRad(lonDeg + 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

const HUBS = [
  { lat: 25.2, lon: 55.27 },
  { lat: 51.51, lon: -0.13 },
  { lat: 50.11, lon: 8.68 },
  { lat: 1.35, lon: 103.82 },
  { lat: 35.68, lon: 139.65 },
  { lat: -1.29, lon: 36.82 },
  { lat: -33.87, lon: 151.21 },
];

// Camera beats along normalized scroll progress [0..1]
const CAMERA_BEATS = [
  { p: 0.0, pos: new THREE.Vector3(-2.1, 1.05, 4.35), target: new THREE.Vector3(-0.6, 0.15, 0) },
  { p: 0.28, pos: new THREE.Vector3(-1.1, 1.45, 5.45), target: new THREE.Vector3(-0.2, 0.0, 0) },
  { p: 0.56, pos: new THREE.Vector3(0.32, 0.95, 3.35), target: new THREE.Vector3(0.25, 0.45, 0.8) },
  { p: 0.82, pos: new THREE.Vector3(-0.75, 1.25, 4.9), target: new THREE.Vector3(0.0, 0.05, 0) },
  { p: 1.0, pos: new THREE.Vector3(1.15, 0.92, 5.25), target: new THREE.Vector3(0.1, -0.08, 0) },
];

function lerpBeats(p: number) {
  const c = THREE.MathUtils.clamp(p, 0, 1);
  let a = CAMERA_BEATS[0];
  let b = CAMERA_BEATS[CAMERA_BEATS.length - 1];
  for (let i = 0; i < CAMERA_BEATS.length - 1; i++) {
    if (c >= CAMERA_BEATS[i].p && c <= CAMERA_BEATS[i + 1].p) {
      a = CAMERA_BEATS[i];
      b = CAMERA_BEATS[i + 1];
      break;
    }
  }
  const span = Math.max(0.0001, b.p - a.p);
  const t = THREE.MathUtils.smoothstep((c - a.p) / span, 0, 1);
  return {
    pos: new THREE.Vector3().lerpVectors(a.pos, b.pos, t),
    target: new THREE.Vector3().lerpVectors(a.target, b.target, t),
  };
}

/**
 * Optional Phase 2 slot for curated CC0 .glb hero props (e.g. satellite / smartphone).
 * Mount via useGLTF when props are added to public/models/.
 */
function GltfHeroProp() {
  return null;
}

export function PhotorealisticEarthScene({
  status,
  theme,
  scrollProgressRef,
  focusLatLng,
  diveActive = false,
}: PhotorealisticEarthSceneProps) {
  const { camera } = useThree();
  const globeRef = useRef<THREE.Group>(null);
  const cloudsRef = useRef<THREE.Mesh>(null);
  const orbit1Ref = useRef<THREE.Mesh>(null);
  const orbit2Ref = useRef<THREE.Mesh>(null);
  const starsRef = useRef<THREE.Points>(null);
  const beaconRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const coreDotRef = useRef<THREE.Mesh>(null);

  const smoothProgressRef = useRef(0);
  const lookTarget = useMemo(() => new THREE.Vector3(), []);

  const targetLat = focusLatLng?.lat ?? DEFAULT_LAT;
  const targetLng = focusLatLng?.lng ?? DEFAULT_LNG;
  const targetBaseRotY = useMemo(
    () => -THREE.MathUtils.degToRad(targetLng + 180) + Math.PI / 2,
    [targetLng]
  );

  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const day = loader.load("/textures/earth_day.jpg");
    const spec = loader.load("/textures/earth_spec.jpg");
    const lights = loader.load("/textures/earth_lights.jpg");
    const clouds = loader.load("/textures/earth_clouds.png");
    day.colorSpace = THREE.SRGBColorSpace;
    lights.colorSpace = THREE.SRGBColorSpace;
    clouds.colorSpace = THREE.SRGBColorSpace;
    return { day, spec, lights, clouds };
  }, []);

  useEffect(() => {
    return () => {
      textures.day.dispose();
      textures.spec.dispose();
      textures.lights.dispose();
      textures.clouds.dispose();
    };
  }, [textures]);

  const sunDir = useMemo(() => new THREE.Vector3(0.85, 0.42, 0.72).normalize(), []);

  const earthMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uDayMap: { value: textures.day },
          uSpecMap: { value: textures.spec },
          uLightsMap: { value: textures.lights },
          uSunDir: { value: sunDir },
          uGlowColor: { value: new THREE.Color("#38bdf8") },
        },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vWorldPos = worldPos.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform sampler2D uDayMap;
          uniform sampler2D uSpecMap;
          uniform sampler2D uLightsMap;
          uniform vec3 uSunDir;
          uniform vec3 uGlowColor;
          varying vec2 vUv;
          varying vec3 vWorldNormal;
          varying vec3 vWorldPos;
          void main() {
            vec3 N = normalize(vWorldNormal);
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 L = normalize(uSunDir);
            float ndl = dot(N, L);
            float dayMix = smoothstep(-0.18, 0.24, ndl);
            vec3 dayColor = texture2D(uDayMap, vUv).rgb;
            float specMask = texture2D(uSpecMap, vUv).r;
            vec3 nightLights = texture2D(uLightsMap, vUv).rgb;
            dayColor = pow(dayColor, vec3(1.12)) * (0.28 + 0.92 * max(ndl, 0.0));
            vec3 H = normalize(L + V);
            float spec = pow(max(dot(N, H), 0.0), 42.0) * specMask * max(ndl, 0.0) * 0.65;
            vec3 nightBase = dayColor * 0.14 + vec3(0.012, 0.025, 0.055);
            vec3 cityGlow = nightLights * vec3(1.08, 0.88, 0.68) * 1.45 * (1.0 - dayMix * 0.85);
            vec3 color = mix(nightBase, dayColor, dayMix) + cityGlow + vec3(0.55, 0.85, 1.0) * spec;
            float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
            color += uGlowColor * fresnel * (0.35 + 0.45 * dayMix);
            gl_FragColor = vec4(color, 1.0);
          }
        `,
      }),
    [textures, sunDir]
  );

  // Smooth BackSide Fresnel outer halo (zero thick blue donut cutoff)
  const atmoMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color("#38bdf8") },
        },
        vertexShader: /* glsl */ `
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            vec4 worldPos = modelMatrix * vec4(position, 1.0);
            vNormal = normalize(mat3(modelMatrix) * normal);
            vViewDir = normalize(cameraPosition - worldPos.xyz);
            gl_Position = projectionMatrix * viewMatrix * worldPos;
          }
        `,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          varying vec3 vNormal;
          varying vec3 vViewDir;
          void main() {
            float rim = clamp(dot(-vNormal, vViewDir), 0.0, 1.0);
            float intensity = pow(rim, 4.5) * 0.72;
            gl_FragColor = vec4(uColor * intensity, intensity);
          }
        `,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  const arcUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uReveal: { value: 0.3 },
      uColor: { value: new THREE.Color("#22d3ee") },
    }),
    []
  );

  const arcMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: arcUniforms,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: /* glsl */ `
          uniform float uTime;
          uniform float uReveal;
          uniform vec3 uColor;
          varying vec2 vUv;
          void main() {
            if (vUv.x > uReveal) discard;
            float pulse = smoothstep(0.0, 0.12, fract(vUv.x * 1.8 - uTime * 0.45)) *
                          smoothstep(0.32, 0.12, fract(vUv.x * 1.8 - uTime * 0.45));
            float alpha = clamp(0.22 + pulse * 0.95, 0.0, 1.0) * smoothstep(0.0, 0.08, uReveal);
            vec3 col = mix(uColor, vec3(1.0), pulse * 0.55);
            gl_FragColor = vec4(col, alpha);
          }
        `,
      }),
    [arcUniforms]
  );

  const hotspotPos = useMemo(
    () => latLonToVec3(targetLat, targetLng, EARTH_RADIUS * 1.006),
    [targetLat, targetLng]
  );

  const hotspotQuat = useMemo(
    () => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), hotspotPos.clone().normalize()),
    [hotspotPos]
  );

  const arcGeometries = useMemo(() => {
    const dest = latLonToVec3(targetLat, targetLng, EARTH_RADIUS * 1.005);
    return HUBS.map((h) => {
      const start = latLonToVec3(h.lat, h.lon, EARTH_RADIUS * 1.005);
      const mid = start.clone().add(dest).multiplyScalar(0.5);
      const dist = start.distanceTo(dest);
      mid.normalize().multiplyScalar(EARTH_RADIUS + dist * 0.28);
      const curve = new THREE.QuadraticBezierCurve3(start, mid, dest);
      return new THREE.TubeGeometry(curve, 44, 0.007, 6, false);
    });
  }, [targetLat, targetLng]);

  const starGeo = useMemo(() => {
    const count = 1200;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 14 + Math.random() * 34;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      pos[i * 3 + 2] = r * Math.cos(phi);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return g;
  }, []);

  const targetStatusColor = useMemo(() => {
    if (status === "CRITICAL" || status === "HIGH") return new THREE.Color("#ef4444");
    if (status === "MODERATE" || status === "SCANNING") return new THREE.Color("#f59e0b");
    if (status === "NON_EMERGENCY" || status === "LOW") return new THREE.Color("#10b981");
    return new THREE.Color(theme === "light" ? "#0891b2" : "#22d3ee");
  }, [status, theme]);

  useFrame((state, delta) => {
    const elapsed = state.clock.getElapsedTime();
    const rawP = scrollProgressRef?.current ?? 0;
    smoothProgressRef.current = THREE.MathUtils.lerp(smoothProgressRef.current, rawP, Math.min(1, delta * 6));
    const p = smoothProgressRef.current;

    const beat = lerpBeats(p);
    const diveT = THREE.MathUtils.smoothstep(p, 0.78, 0.94);
    const plungePos = new THREE.Vector3(0.0, 0.25, 1.92);
    const plungeTarget = new THREE.Vector3(0.0, 0.18, 0.0);
    const desiredCamPos = diveActive
      ? new THREE.Vector3(0.0, 0.35, 2.38)
      : beat.pos.clone().lerp(plungePos, diveT);
    const desiredTarget = diveActive
      ? new THREE.Vector3(0.0, 0.25, 0.0)
      : beat.target.clone().lerp(plungeTarget, diveT);
    camera.position.lerp(desiredCamPos, Math.min(1, delta * (diveActive ? 3.2 : 5)));
    lookTarget.lerp(desiredTarget, Math.min(1, delta * (diveActive ? 3.2 : 5)));
    camera.lookAt(lookTarget);

    if (globeRef.current) {
      const desiredY = targetBaseRotY + p * 0.65 * (1.0 - diveT * 0.85) + Math.sin(elapsed * 0.12) * 0.03;
      const desiredX = THREE.MathUtils.degToRad(targetLat * 0.35) * diveT;
      globeRef.current.rotation.y = THREE.MathUtils.lerp(globeRef.current.rotation.y, desiredY, Math.min(1, delta * 3.5));
      globeRef.current.rotation.x = THREE.MathUtils.lerp(globeRef.current.rotation.x, desiredX, Math.min(1, delta * 3.5));
    }
    if (cloudsRef.current) cloudsRef.current.rotation.y = elapsed * 0.012;
    if (orbit1Ref.current) orbit1Ref.current.rotation.z = 0.15 + elapsed * 0.025;
    if (orbit2Ref.current) orbit2Ref.current.rotation.z = 0.25 - elapsed * 0.018;
    if (starsRef.current) starsRef.current.rotation.y = elapsed * 0.004;

    arcUniforms.uTime.value = elapsed;
    arcUniforms.uReveal.value = THREE.MathUtils.smoothstep(p, 0.05, 0.42);
    arcUniforms.uColor.value.lerp(targetStatusColor, Math.min(1, delta * 4));

    if (ring1Ref.current) {
      const s = 1.0 + ((elapsed * 0.65) % 1.0) * 1.15;
      ring1Ref.current.scale.setScalar(s);
      const m = ring1Ref.current.material as THREE.MeshBasicMaterial;
      m.opacity = Math.max(0, (1.0 - (s - 1.0) / 1.15) * 0.85);
      m.color.lerp(targetStatusColor, Math.min(1, delta * 4));
    }
    if (coreDotRef.current) {
      (coreDotRef.current.material as THREE.MeshBasicMaterial).color.lerp(
        targetStatusColor,
        Math.min(1, delta * 4)
      );
    }
  });

  return (
    <group>
      <group ref={globeRef}>
        <mesh material={earthMaterial}>
          <sphereGeometry args={[EARTH_RADIUS, 96, 64]} />
        </mesh>

        <mesh ref={cloudsRef}>
          <sphereGeometry args={[EARTH_RADIUS * 1.012, 64, 48]} />
          <meshBasicMaterial
            map={textures.clouds}
            transparent
            opacity={0.28}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </mesh>

        <mesh>
          <sphereGeometry args={[EARTH_RADIUS * 1.018, 36, 18]} />
          <meshBasicMaterial color="#22d3ee" wireframe transparent opacity={0.03} depthWrite={false} />
        </mesh>

        {arcGeometries.map((geo, idx) => (
          <mesh key={idx} geometry={geo} material={arcMaterial} />
        ))}

        <group ref={beaconRef} position={hotspotPos} quaternion={hotspotQuat}>
          <mesh ref={coreDotRef}>
            <circleGeometry args={[0.026, 24]} />
            <meshBasicMaterial color="#ef4444" side={THREE.DoubleSide} />
          </mesh>
          <mesh ref={ring1Ref}>
            <ringGeometry args={[0.052, 0.062, 48]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
          <mesh>
            <ringGeometry args={[0.095, 0.102, 48]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.45} side={THREE.DoubleSide} depthWrite={false} />
          </mesh>
        </group>

        <GltfHeroProp />
      </group>

      {/* Smooth BackSide Fresnel Outer Atmosphere Halo (1.09x radius) */}
      <mesh material={atmoMaterial}>
        <sphereGeometry args={[EARTH_RADIUS * 1.09, 64, 48]} />
      </mesh>

      <mesh ref={orbit1Ref} rotation={[Math.PI * 0.42, 0.35, 0.15]}>
        <torusGeometry args={[EARTH_RADIUS * 1.38, 0.0035, 8, 128]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.14} depthWrite={false} />
      </mesh>

      <mesh ref={orbit2Ref} rotation={[Math.PI * 0.55, -0.45, 0.25]}>
        <torusGeometry args={[EARTH_RADIUS * 1.56, 0.0025, 8, 128]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.08} depthWrite={false} />
      </mesh>

      <points ref={starsRef} geometry={starGeo}>
        <pointsMaterial
          color={theme === "light" ? "#475569" : "#cbd5e1"}
          size={0.08}
          transparent
          opacity={theme === "light" ? 0.35 : 0.72}
          depthWrite={false}
        />
      </points>
    </group>
  );
}
