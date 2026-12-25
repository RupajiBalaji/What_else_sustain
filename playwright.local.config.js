import base from './playwright.config.js'

// Offline rendering checks. Allow only the loopback preview to resolve.
export default {
  ...base,
  use: {
    ...base.use,
    baseURL: 'http://127.0.0.1:4179',
    serviceWorkers: 'block',
    launchOptions: {
      ...base.use.launchOptions,
      args: [...base.use.launchOptions.args, '--disable-background-networking',
        '--disable-component-update', '--disable-sync', '--disable-breakpad',
        '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
        '--proxy-server=http://127.0.0.1:1', '--proxy-bypass-list=127.0.0.1']
    }
  },
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4179 --strictPort',
    port: 4179,
    reuseExistingServer: true
  }
}
