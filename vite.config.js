import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path';
import svgr from 'vite-plugin-svgr';
import {apiPlugin} from './tools/vite-api.js';

// https://vite.dev/config/
export default defineConfig({
    plugins: [
        react(),
        svgr(),
        apiPlugin(),
    ],
    resolve: {
        alias: {
            '@': path.resolve(__dirname, './src'),
            '@shared': path.resolve(__dirname, './shared'),
            '@styles': path.resolve(__dirname, 'src/styles')
        }
    },
    // Pas nodig bij het voorbeeld-pdf; vooraf klaarzetten scheelt een herlading
    optimizeDeps: {include: ['@cantoo/pdf-lib', '@cantoo/fontkit']},
    // Exclude LEGACY directory from build
    build: {
        rollupOptions: {
            external: (id) => id.includes('/LEGACY/'),
            output: {
                manualChunks: {
                    // React ecosystem
                    'react-vendor': ['react', 'react-dom', 'react-router'],

                    // Canvas/Graphics libraries (DesignPage)
                    'pixi': ['pixi.js'],

                    // Audio libraries (AudioPage)
                    'wavesurfer': ['wavesurfer.js'],

                    // Data fetching & state management
                    'tanstack-query': ['@tanstack/react-query', '@tanstack/react-query-persist-client', '@tanstack/query-sync-storage-persister'],

                    // Supabase
                    'supabase': ['@supabase/supabase-js'],

                    // Utilities
                    'axios': ['axios']
                }
            }
        },
        chunkSizeWarningLimit: 600 // Increase to 600kb to reduce warnings
    },
    define: {
        // PIXI.js optimalisatie
        __PIXI_DEVTOOLS__: process.env.NODE_ENV === 'development',
    }
})
