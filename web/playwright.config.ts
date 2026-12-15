import { defineConfig,devices } from '@playwright/test';
import process from 'node:process';
const baseURL=process.env.TEST_BASE_URL||'http://127.0.0.1:4321/decision-language-model/';
export default defineConfig({
  testDir:'./tests',testMatch:'**/*.spec.ts',fullyParallel:false,workers:1,
  reporter:[['list'],['json',{outputFile:'.reports/e2e.json'}]],
  use:{baseURL,channel:'chrome',headless:true,trace:'retain-on-failure'},
  projects:[{name:'desktop',use:{viewport:{width:1440,height:1000}}},{name:'mobile',use:{...devices['iPhone 13'],defaultBrowserType:'chromium',channel:'chrome'}}],
  webServer:process.env.TEST_BASE_URL?undefined:{command:'npm run preview',url:baseURL,reuseExistingServer:true,timeout:60000},
});
