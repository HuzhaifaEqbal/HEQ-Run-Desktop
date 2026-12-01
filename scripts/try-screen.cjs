// Development check for computer control: takes the screen picture Hajeen would see and saves it, then exits.
// Run: node_modules\electron\dist\electron.exe scripts/try-screen.cjs <out.jpg>
const fs = require('node:fs');
const { app } = require('electron');
app.whenReady().then(async () => {
  try {
    const { runControl } = require('../electron/computer.cjs');
    const r = await runControl('screen_look', {});
    fs.writeFileSync(process.argv[2] || 'screen.jpg', Buffer.from(r.pictures[0].data, 'base64'));
    console.log('SCREEN', JSON.stringify(r.screen));
  } catch (e) {
    console.log('FAIL', e.message);
  }
  app.quit();
});
