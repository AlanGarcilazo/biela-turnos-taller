import { defineConfig, devices } from '@playwright/test'
export default defineConfig({
  testDir:'./tests/ui', timeout:45000, expect:{timeout:12000},
  use:{baseURL:process.env.BIELA_TEST_ORIGIN || 'http://127.0.0.1:8094'},
  projects:[
    {name:'escritorio', use:{ ...devices['Desktop Chrome'],viewport:{width:1440,height:1000} }},
    {name:'movil', use:{ ...devices['Pixel 7'],defaultBrowserType:'chromium' }},
  ],
})
