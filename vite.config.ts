import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] })
  ],
  base: '/mapbuilder-3d/',
  build: {
    // The builder (Three.js + exporters) is lazy-loaded as its own ~760 kB chunk
    // and only downloaded when someone opens /builder, so the default 500 kB
    // warning no longer reflects first-load cost.
    chunkSizeWarningLimit: 800,
  },
})
