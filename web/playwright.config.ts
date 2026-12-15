import { defineConfig,devices } from '@playwright/test';
export default defineConfig({
  testDir:'./tests',testMatch:'**/*.spec.ts',fullyParallel:false,workers:1,
  reporter:[['list'],['json',{outputFile:'.reports/e2e.json'}]],
  use:{baseURL:'http://127.0.0.1:4321/decision-language-model/',channel:'chrome',headless:true,trace:'retain-on-failure'},
  projects:[{name:'desktop',use:{viewport:{width:1440,height:1000}}},{name:'mobile',use:{...devices['iPhone 13'],defaultBrowserType:'chromium',channel:'chrome'}}],
  webServer:{command:'npm run preview',url:'http://127.0.0.1:4321/decision-language-model/',reuseExistingServer:true,timeout:60000},
});
