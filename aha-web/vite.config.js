import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { webData } from './tools/storage.mjs'

const backend = process.env.STOCK_BACKEND_URL || `http://127.0.0.1:${process.env.SERVER_PORT || 8082}`
const proxy = { '/api/': backend }

export default defineConfig({
  plugins: [vue()],
  base: './',
  publicDir: webData,
  server: { port: 5182, proxy },
  preview: { port: 4182, proxy },
})
