import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  base: './',
  build: {
    rolldownOptions: { input: ['index.html', 'orders.html'] },
  },
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
  },
})
