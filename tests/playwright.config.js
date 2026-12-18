import { join } from 'node:path'
import { defineConfig } from '@playwright/test'

export function reports(suite) {
  if (process.argv.includes('--list')) return 'list'
  return [['list'], [join(import.meta.dirname, 'ci/required-reporter.js'), { suite }]]
}

export default defineConfig({
  testDir: './t2',
  testMatch: '**/*.spec.js',
  forbidOnly: true,
  workers: 1,
  reporter: reports('t2'),
  use: {
    baseURL: 'http://127.0.0.1:5173',
    browserName: 'chromium',
  },
  webServer: {
    cwd: join(import.meta.dirname, '../final-frontend'),
    command: 'npm run dev -- --host 127.0.0.1 --port 5173 --strictPort',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: false,
    timeout: 30000,
  },
})
