import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The backend's CORS allowlist names this exact origin. Without
    // strictPort, Vite silently moves to 5174/5175/... when 5173 is busy, and
    // every API call then fails CORS for a reason that looks like a server
    // outage. Failing to start is the clearer error.
    port: 5173,
    strictPort: true,
  },
})
