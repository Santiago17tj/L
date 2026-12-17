import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/ui',use:{baseURL:process.env.TEST_BASE_URL||'http://127.0.0.1:5182'},webServer:process.env.TEST_BASE_URL?undefined:{command:'npm run dev -- --host 127.0.0.1 --port 5182',url:'http://127.0.0.1:5182',reuseExistingServer:false},reporter:'list'});
