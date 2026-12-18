import { defineConfig } from '@playwright/test'

export default defineConfig({
	testDir: './tests',
	testMatch: '**/*.spec.ts',
	use: {
		baseURL: 'http://127.0.0.1:4173',
		channel: process.env.PW_CHANNEL || 'chrome',
		timezoneId: 'Asia/Shanghai',
		viewport: { width: 1672, height: 941 },
	},
	webServer: {
		command: 'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
		url: 'http://127.0.0.1:4173/',
	},
})
