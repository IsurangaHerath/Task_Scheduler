import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [react()],
    server: {
        host: true,
        port: 5173,
        // Polling is required for file changes to be detected on Docker bind mounts (Windows/WSL2)
        watch: {
            usePolling: process.env.VITE_USE_POLLING === 'true',
            interval: 300,
        },
        proxy: {
            '/api': {
                target: process.env.VITE_PROXY_TARGET || 'http://localhost:5000',
                changeOrigin: true,
            }
        }
    },
    test: {
        environment: 'jsdom',
        setupFiles: ['./src/test/setup.js'],
        css: false,
    }
})
