import { defineConfig } from '@playwright/test';

// desktop: feature 001's flows on the standalone page; hosted: the same board served by dist-server/server.js;
// phone: the phone layout at 360 × 740 with touch (feature 002).
const hosted = /hosted[^/]*\.spec\.ts$/;
// feature 001 flows that also run against the server: the files they write must be the same (feature 002 US2)
const shared = /\/(create|edit|keyboard-move|priority|delete|archive|undo|drag|columns|merge-backlog|refresh|scale|attachments|attachment-move|months|version)\.spec\.ts$/;
const phone = /phone[^/]*\.spec\.ts$/;
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  use: { browserName: 'chromium' },
  projects: [
    { name: 'desktop', testIgnore: [hosted, phone] },
    { name: 'hosted', testMatch: [hosted, shared] },
    { name: 'phone', testMatch: [phone, /\/version\.spec\.ts$/], use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true } },
  ],
});
