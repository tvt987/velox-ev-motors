import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const WORKBENCH_DEEP_TOKENS = [
  '/src/components/WorkbenchDeep',
  '/src/components/GhostTelemetryArena',
  '/src/components/TrackTelemetryLab',
  '/src/components/LaunchControlLab',
  '/src/components/SpecArenaSection',
  '/src/components/RangePhysicsLab',
  '/src/components/RoutePlannerSection',
  '/src/components/FinanceTcoSection',
  '/src/components/ShowroomBookingSection',
  '/src/components/SavedBuildsDrawer',
  '/src/components/BuildCompareModal',
  '/src/components/SpecPrintSheet',
  '/src/components/EvStudioBlueprint',
  '/src/components/VietQrDisplay',
  '/src/components/QrSvg',
  '/src/engines/buildPosterEngine',
  '/src/engines/routePlannerEngine',
  '/src/engines/tradeInEngine',
  '/src/engines/fleetLeasingEngine',
  '/src/engines/corporateTaxShieldEngine',
  '/src/engines/bookingEngine',
  '/src/engines/vietQr',
  '/src/utils/liveShaderMaterialInspector',
  '/src/utils/fileExport',
  '/node_modules/qrcode/',
];

const STAGE_3D_TOKENS = [
  '/src/components/ConfiguratorStudio',
  '/src/components/VeloxStage3D',
  '/src/components/VeloxStageOverlays',
  '/src/components/Icons',
  '/src/scene/',
  '/src/data/',
  '/src/engines/evPhysics',
  '/src/engines/launchControl',
  '/src/engines/drivePhysicsEngine',
  '/src/engines/evHarmonicSynth',
  '/src/engines/buildShareUrl',
  '/src/utils/studioMotion',
  '/src/utils/clientPerfTelemetryGuard',
];

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 650,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter((dep) => !dep.includes('workbench-deep'));
      },
    },
    rollupOptions: {
      output: {
        manualChunks(rawId) {
          const id = rawId.split('\\').join('/');
          if (id.includes('/node_modules/three/')) {
            return 'three';
          }
          if (
            id.includes('/node_modules/react/') ||
            id.includes('/node_modules/react-dom/') ||
            id.includes('/node_modules/scheduler/')
          ) {
            return 'react';
          }
          for (const tok of WORKBENCH_DEEP_TOKENS) {
            if (id.includes(tok)) {
              return 'workbench-deep';
            }
          }
          for (const tok of STAGE_3D_TOKENS) {
            if (id.includes(tok)) {
              return 'stage-3d';
            }
          }
          return undefined;
        },
      },
    },
  },
});
