# ADR-001: Procedural WebGL2 PMREM Clearcoat Pipeline & Asynchronous 3D Chunk Architecture

- **Status**: Accepted
- **Date**: 2026-11-28
- **Author**: Truong Van Tinh (Principal Solution Architect)
- **Scope**: `src/components/VeloxStage3D.tsx`, `src/scene/studioEnvironment.ts`, `src/scene/cockpitOledTexture.ts`, `vite.config.ts`

## 1. Context & Problem Statement

Automotive configurators typically suffer from two competing failure modes:
1. **Asset Bloat & Network Latency**: Shipping multi-megabyte `.glb` car meshes plus 4K `.hdr`/`.exr` studio HDRIs frequently bloats initial page loads past 15–30 MB, breaks strict Content-Security-Policy (CSP) rules on static CDNs, and stalls mobile First Contentful Paint (FCP).
2. **Flat Toy-Like Shading**: Naive procedural Three.js models using standard Lambert/Phong lighting lack physically accurate automotive clearcoat reflections, readable brake hardware, crisp Matrix LED optics, and smooth camera damping.

Velox EV Motors v4.0 must deliver Porsche/Rimac-grade studio clearcoat fidelity, articulated Gullwing doors, velocity-responsive active aero wings, Matrix LED DRLs, Red OLED rear optical blades, cross-drilled carbon-ceramic brake rotors, and live cockpit OLED telemetry — while shipping **zero external binary assets**, keeping strict CSP intact, and maintaining a lean initial JavaScript entry bundle.

## 2. Architectural Decisions

### Decision 2.1 — Procedural Studio Cyclorama HDRI via `THREE.PMREMGenerator`
Rather than fetching an external `.hdr` file, `createShowroomStudioEnvironment()` builds a temporary virtual cyclorama scene containing twin overhead longitudinal LED softboxes, lateral flank bounce strips, front key fill, and cyan/lime rear accent halos, then pre-filters it into a GPU mipmapped radiance cubemap using `PMREMGenerator.fromScene(envScene, 0.032)` before immediately disposing the temporary geometry and generator.
- **Result**: Automotive clearcoat paint (`MeshPhysicalMaterial` with `metalness >= 0.86`, `roughness <= 0.17`, `clearcoat: 1.0`, `clearcoatRoughness: 0.045`, `ior: 1.54`) exhibits crisp studio lightbar specular ribbons across every beveled fender haunch and hood dome at **0 KB network cost**.

### Decision 2.2 — Multi-Element Sculptural Automotive Craft & Procedural Canvas Textures
To eliminate primitive "boxy" silhouettes without external binary meshes:
- **Widebody Fender Haunches & Airfoil Wing**: Extruded Bezier wheel-arch flares (`createFenderArchShape`) and a cambered NACA-style inverted-downforce airfoil (`createAirfoilWingShape`) give sharp automotive shoulders and a genuinely profiled active rear aero wing that lifts and pitches continuously with Rolling Road / Wind Tunnel velocity.
- **Crystalline Matrix LED Optics & 14-Blade Red OLED Rear Bar**: Multi-prism octahedron Matrix LED elements inside recessed polycarbonate pods paired with a 14-fin sculptural Red OLED tailbar and F1-style diffuser rain beacon.
- **Procedural Cross-Drilled Ceramic Brake Rotors & Live Cockpit OLED**: `createBrakeRotorTexture()` synthesizes brushed ceramic discs with swept J-hook slots and ventilation drill patterns onto an offscreen 256×256 `<canvas>`, while `cockpitOledTexture.ts` streams live telemetry (speed, SOC, e-AWD torque split, downforce) onto the cabin dashboard display.

### Decision 2.3 — Frame-Rate Independent Critically-Damped Camera Cinematography
Camera preset transitions (`Hero 3/4`, `Front Matrix DRL`, `Rear Diffuser`, `Gullwing Open`, `OLED Cockpit`, `X-Ray 800V Chassis`, `Forged Wheel`) use exponential decay interpolation:
$$\alpha = 1 - e^{-\lambda \cdot \Delta t}$$
with $\Delta t$ clamped to $50\text{ ms}$. This eliminates frame-rate-dependent lag across 60 Hz, 120 Hz, and headless software renderers.

### Decision 2.4 — Asynchronous Code-Splitting (`React.lazy` + Rollup `manualChunks`)
`VeloxStage3D.tsx` is lazy-loaded via `React.lazy()` inside `ConfiguratorStudio.tsx`, and `vite.config.ts` isolates `three`, `react`, `engines`, and `qrcode` into dedicated cacheable chunks.
- Initial shell (`index-*.js`) stays ~140 kB raw (~35 kB gzip) and renders immediately while `three-*.js` (~514 kB raw / ~131 kB gzip) streams asynchronously behind an exact-height Suspense container (0 CLS).
- An `IntersectionObserver` pauses the `requestAnimationFrame` loop when the 3D viewport scrolls out of view, and a `webglcontextlost` listener gracefully degrades to the vector `EvStudioBlueprint` CAD stage.

## 3. Consequences & Trade-Offs

- **Positive**: Zero external CDN dependencies for 3D geometry/textures; strict CSP (`default-src 'self'`) preserved; instant deterministic spec rebuilds (`disposeObjectTree` prevents WebGL memory leaks on paint/rim/caliper switches); crisp 60 fps rendering even on integrated GPUs.
- **Trade-Off**: Procedural Bezier extrusions cannot match CAD NURBS curvature of a 500k-polygon OEM studio scan, so silhouette craft relies heavily on widebody fender arches, optical housing contrast, and PMREM clearcoat highlights.
- **Mitigation**: Keep geometry modular inside `buildVeloxHypercarGroup()` so a future signed GLTF/Draco asset loader can swap in cleanly behind the exact same `DynamicCarRefs` animation contract.
