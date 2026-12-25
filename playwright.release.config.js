import base from './playwright.local.config.js'

const baseURL = process.env.WES_RELEASE_URL
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(baseURL)) throw Error('Start with npm run test:release')
export default {
  ...base,
  testDir: './tests/release',
  timeout: 60000,
  use: { ...base.use, baseURL, trace: 'off', serviceWorkers: 'allow' },
  webServer: undefined,
}
