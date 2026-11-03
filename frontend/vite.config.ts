import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Porta fixa: o CORS do backend libera http://localhost:5173 por padrão.
    // Com strictPort, o Vite falha em vez de subir em outra porta (que o CORS bloquearia).
    host: 'localhost',
    port: 5173,
    strictPort: true,
  },
})
