import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export const LAZY_PRELOAD_EXCLUDES = [
  'three',
  'stage-3d',
  'VeloxStage3D',
  'pit-crew',
  'livingPitCrewActors',
  'drive-track',
  'driveTrackEnvironment',
  'workbench-deep',
  'WorkbenchDeep',
  'project-docs',
  'ProjectDocsDrawer',
  'EvStudioBlueprint',
  'buildPosterEngine',
] as const;

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    chunkSizeWarningLimit: 650,
    modulePreload: {
      resolveDependencies(filename, deps) {
        if (filename.includes('VeloxStage3D')) {
          return deps.filter(
            (dep) =>
              dep.includes('three') ||
              !LAZY_PRELOAD_EXCLUDES.some((tok) => dep.includes(tok)),
          );
        }
        return deps.filter(
          (dep) => !LAZY_PRELOAD_EXCLUDES.some((tok) => dep.includes(tok)),
        );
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
          if (id.includes('/src/components/ProjectDocsDrawer') || id.includes('/docs/')) {
            return 'project-docs';
          }
          if (id.includes('/node_modules/qrcode/')) {
            return 'workbench-deep';
          }
          return undefined;
        },
      },
    },
  },
});
