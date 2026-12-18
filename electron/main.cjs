const { app, BrowserWindow, Menu } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 5199;
// Backups go to the D: drive if this computer has one, otherwise to a folder in Documents.
function chooseBackupDir() {
  if (fs.existsSync('D:/')) return 'D:/Backups/ThaiPlace';
  return path.join(app.getPath('documents'), 'ThaiPlaceBackups');
}
const BACKUP_EVERY_MS = 10000; // check for changes every 10 seconds

// Manager settings (menu, prices, extras, manager PIN...) are ALSO saved in one small file that never gets cleaned up:
//   Documents\ThaiPlaceSettings.json
// If the app ever starts without them, they are put back automatically.
const SETTINGS_KEYS = [
  'thaiplace_custom_menu', 'thaiplace_protein_prices', 'thaiplace_extra_prices',
  'thaiplace_protein_removed', 'thaiplace_extra_removed', 'thaiplace_manager_pin',
  'thaiplace_misc_kb', 'thaiplace_print_copies',
  'thaiplace_gift_cards', 'thaiplace_gift_cards_safe', // customers' gift card balances
  'thaiplace_regulars',                                // regular customers' saved orders
];

// Developer tools (F12 / Ctrl+Shift+I). Keep this false for the finished app.
const ALLOW_DEVTOOLS = false;

// Old backups are deleted automatically (only files named backup-YYYY-MM-DD.json and backup-YYYY-MM-DD-HHh.json).
const KEEP_HOURLY_DAYS = 7;    // hourly copies are kept this many days
const KEEP_DAILY_DAYS = 365;   // daily copies are kept this many days

// Printing: receipts print from a hidden window, with no pop-up.
// Print settings live in a file you can edit WITHOUT rebuilding:
//   Documents\ThaiPlacePrintSettings.json   (created the first time the app runs)
const DEFAULT_PRINT_SETTINGS = {
  silent: true,            // true = print with no dialog
  printerName: '',         // '' = Windows default printer, or the exact printer name
  contentWidthMm: 72,      // width of the receipt text area
  leftMarginMm: 0,         // push everything right (+) if the left edge is cut off
  fontScale: 1,            // 1 = normal big print. Try 1.15 for bigger, 0.9 for smaller
  customPageSize: false,   // true = give the printer an exact page size (some drivers get this wrong)
  paperWidthMm: 79.375,    // 3 1/8 inch roll (only used when customPageSize is true)
  marginType: 'printableArea', // 'printableArea', 'none' or 'default'
};

function printSettingsPath() {
  return path.join(app.getPath('documents'), 'ThaiPlacePrintSettings.json');
}

function loadPrintSettings() {
  const file = printSettingsPath();
  try {
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, JSON.stringify(DEFAULT_PRINT_SETTINGS, null, 2));
      return { ...DEFAULT_PRINT_SETTINGS };
    }
    return { ...DEFAULT_PRINT_SETTINGS, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
  } catch (e) {
    return { ...DEFAULT_PRINT_SETTINGS };
  }
}
const DIST = path.join(__dirname, '..', 'dist');
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
};

// ---------- Square Terminal (card payments) ----------
// Settings live in Documents\ThaiPlaceSquareSettings.json (token, location, device). The web page never sees the token.
const SQUARE_VERSION = '2024-10-17';
function squareSettingsPath() { return path.join(app.getPath('documents'), 'ThaiPlaceSquareSettings.json'); }
function loadSquare() {
  try { return JSON.parse(fs.readFileSync(squareSettingsPath(), 'utf8')); } catch (e) { return {}; }
}
function squareBase(cfg) {
  return cfg.environment === 'production' ? 'https://connect.squareup.com' : 'https://connect.squareupsandbox.com';
}
async function squareFetch(method, apiPath, body) {
  const cfg = loadSquare();
  if (!cfg.accessToken) throw new Error('Square is not set up yet (Manager > Settings > Card Terminal).');
  const res = await fetch(squareBase(cfg) + apiPath, {
    method,
    headers: { Authorization: 'Bearer ' + cfg.accessToken, 'Square-Version': SQUARE_VERSION, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = (json.errors || []).map((e) => e.detail || e.code).join('; ') || ('Square error ' + res.status);
    throw new Error(msg);
  }
  return json;
}
function readBody(req) {
  return new Promise((resolve) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => resolve(b)); });
}
function sendJson(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(obj));
}
async function handleSquare(req, res, url) {
  // A simple header other websites cannot send, so only this app can use these endpoints
  if (req.headers['x-pos'] !== '1') return sendJson(res, 403, { error: 'Not allowed' });
  try {
    const params = new URL(req.url, 'http://x').searchParams;
    if (url === '/__square_status') {
      const c = loadSquare();
      return sendJson(res, 200, {
        configured: !!(c.accessToken && c.deviceId),
        hasToken: !!c.accessToken,
        environment: c.environment === 'production' ? 'production' : 'sandbox',
        deviceId: c.deviceId || '',
        locationId: c.locationId || '',
      });
    }
    if (url === '/__square_settings' && req.method === 'POST') {
      const inc = JSON.parse((await readBody(req)) || '{}');
      const cur = loadSquare();
      const next = {
        accessToken: inc.accessToken ? String(inc.accessToken).trim() : cur.accessToken || '', // empty = keep the saved token
        deviceId: inc.deviceId != null ? String(inc.deviceId).trim() : cur.deviceId || '',
        locationId: inc.locationId != null ? String(inc.locationId).trim() : cur.locationId || '',
        environment: inc.environment === 'production' ? 'production' : 'sandbox',
      };
      fs.writeFileSync(squareSettingsPath(), JSON.stringify(next, null, 2));
      return sendJson(res, 200, { ok: true });
    }
    if (url === '/__square_test' && req.method === 'POST') {
      const j = await squareFetch('GET', '/v2/locations');
      return sendJson(res, 200, { ok: true, locations: (j.locations || []).map((l) => ({ id: l.id, name: l.name })) });
    }
    if (url === '/__square_checkout' && req.method === 'POST') {
      const inc = JSON.parse((await readBody(req)) || '{}');
      const cfg = loadSquare();
      if (!cfg.deviceId) throw new Error('No Square Terminal device ID saved (Manager > Settings > Card Terminal).');
      const cents = Math.round(Number(inc.amountCents));
      if (!(cents > 0)) throw new Error('Nothing to charge.');
      const j = await squareFetch('POST', '/v2/terminals/checkouts', {
        idempotency_key: require('crypto').randomUUID(),
        checkout: {
          amount_money: { amount: cents, currency: 'USD' },
          device_options: { device_id: cfg.deviceId },
          reference_id: String(inc.referenceId || '').slice(0, 40),
          note: String(inc.note || '').slice(0, 250),
        },
      });
      return sendJson(res, 200, { id: j.checkout.id, status: j.checkout.status });
    }
    if (url === '/__square_checkout' && req.method === 'GET') {
      const j = await squareFetch('GET', '/v2/terminals/checkouts/' + encodeURIComponent(params.get('id')));
      return sendJson(res, 200, {
        id: j.checkout.id,
        status: j.checkout.status,
        paymentIds: j.checkout.payment_ids || [],
        cancelReason: j.checkout.cancel_reason || '',
      });
    }
    if (url === '/__square_cancel' && req.method === 'POST') {
      const j = await squareFetch('POST', '/v2/terminals/checkouts/' + encodeURIComponent(params.get('id')) + '/cancel');
      return sendJson(res, 200, { id: j.checkout.id, status: j.checkout.status });
    }
    return sendJson(res, 404, { error: 'Unknown request' });
  } catch (e) {
    return sendJson(res, 500, { error: String(e.message || e) });
  }
}

let lastSaved = '';

// ---- crash log (Documents\ThaiPlaceCrashLog.txt) ----
function logCrash(msg) {
  try {
    const file = path.join(app.getPath('documents'), 'ThaiPlaceCrashLog.txt');
    try { if (fs.statSync(file).size > 1000000) fs.writeFileSync(file, ''); } catch (e) { /* no file yet */ }
    fs.appendFileSync(file, `[${new Date().toLocaleString()}] ${String(msg).slice(0, 4000)}\n`);
  } catch (e) { /* never let logging crash the app */ }
}
process.on('uncaughtException', (e) => logCrash('uncaughtException: ' + (e && e.stack || e)));
process.on('unhandledRejection', (e) => logCrash('unhandledRejection: ' + (e && e.stack || e)));

// ---- saved manager settings ----
function settingsFile() { return path.join(app.getPath('documents'), 'ThaiPlaceSettings.json'); }

function readSettingsFile() {
  for (const f of [settingsFile(), settingsFile() + '.prev']) {
    try {
      const obj = JSON.parse(fs.readFileSync(f, 'utf8'));
      if (obj && typeof obj === 'object') return obj;
    } catch (e) { /* try the next copy */ }
  }
  return null;
}

function writeSettingsFile(obj) {
  const file = settingsFile();
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj));
  try { if (fs.existsSync(file)) fs.copyFileSync(file, file + '.prev'); } catch (e) { /* ignore */ }
  fs.renameSync(tmp, file); // swap in the new file in one step so a crash never leaves a half-written file
}

// First run with no settings file: take each setting from the newest backup that has it.
function settingsFromBackups() {
  const found = {};
  try {
    for (const dir of backupDirs()) {
      if (!fs.existsSync(dir)) continue;
      const files = fs.readdirSync(dir)
        .filter((n) => /^backup-\d{4}-\d{2}-\d{2}(-\d{2}h)?\.json$/.test(n))
        .map((n) => ({ n, t: fs.statSync(path.join(dir, n)).mtimeMs }))
        .sort((a, b) => b.t - a.t);
      for (const { n } of files) {
        if (SETTINGS_KEYS.every((k) => k in found)) break;
        let data;
        try { data = JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8')); } catch (e) { continue; }
        for (const k of SETTINGS_KEYS) if (!(k in found) && typeof data[k] === 'string') found[k] = data[k];
      }
    }
  } catch (e) { /* ignore */ }
  return found;
}

// Shown to the app so it can warn when backups are not saving.
let backupStatus = { ok: null, usingFallback: false, dir: '', lastSuccess: null, error: '' };

// First choice is BACKUP_DIR; if it cannot be written (for example no D: drive), use a folder in Documents.
function backupDirs() {
  return [chooseBackupDir(), path.join(app.getPath('documents'), 'ThaiPlaceBackups')];
}

function writeBackupTo(dir, body) {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'latest.json'), body);
  const now = new Date();
  const day = now.toISOString().slice(0, 10);
  const hour = String(now.getHours()).padStart(2, '0');
  fs.writeFileSync(path.join(dir, `backup-${day}.json`), body);
  // one extra copy per hour, so a bad overwrite can never destroy the only good file
  fs.writeFileSync(path.join(dir, `backup-${day}-${hour}h.json`), body);
}

function writeBackup(body) {
  let lastError;
  const dirs = backupDirs();
  for (let i = 0; i < dirs.length; i++) {
    try {
      writeBackupTo(dirs[i], body);
      backupStatus = { ok: true, usingFallback: i > 0, dir: dirs[i], lastSuccess: Date.now(), error: '' };
      lastSaved = body;
      return;
    } catch (e) {
      lastError = e;
    }
  }
  backupStatus = { ...backupStatus, ok: false, error: String(lastError) };
  throw lastError;
}

function cleanupOldBackups() {
  try {
    const now = Date.now();
    const dir = backupStatus.dir || chooseBackupDir();
    for (const name of fs.readdirSync(dir)) {
      const hourly = /^backup-\d{4}-\d{2}-\d{2}-\d{2}h\.json$/.test(name);
      const daily = /^backup-\d{4}-\d{2}-\d{2}\.json$/.test(name);
      if (!hourly && !daily) continue; // never touch latest.json or any other file
      const full = path.join(dir, name);
      const ageDays = (now - fs.statSync(full).mtimeMs) / 86400000;
      if (ageDays > (hourly ? KEEP_HOURLY_DAYS : KEEP_DAILY_DAYS)) fs.unlinkSync(full);
    }
  } catch (e) {
    // ignore, try again next hour
  }
}

async function backupNow(win) {
  try {
    if (!win || win.isDestroyed()) return;
    const json = await win.webContents.executeJavaScript(
      'JSON.stringify(Object.fromEntries(Object.entries(localStorage)))'
    );
    const data = JSON.parse(json);
    if (Object.keys(data).length === 0) return; // never overwrite a good backup with an empty one
    if (json === lastSaved) return;             // nothing changed
    writeBackup(json);
  } catch (e) {
    // ignore, try again next time
  }
}

function printHtmlHidden(html) {
  const cfg = loadPrintSettings();
  // size and position of the receipt text, from the settings file
  const sizeCss = `<style>:root{--s:${cfg.fontScale || 1};}body{width:${cfg.contentWidthMm}mm !important;margin-left:${cfg.leftMarginMm}mm !important;}</style>`;
  const page = html.includes('</head>') ? html.replace('</head>', sizeCss + '</head>') : sizeCss + html;

  return new Promise((resolve, reject) => {
    const win = new BrowserWindow({ show: false, width: 420, webPreferences: { sandbox: true } });
    win.webContents.on('did-finish-load', async () => {
      try {
        const options = { silent: !!cfg.silent, printBackground: false, margins: { marginType: cfg.marginType } };
        if (cfg.printerName) options.deviceName = cfg.printerName;
        if (cfg.customPageSize) {
          // measure the receipt, then size the page to it (1 px = 264.583 microns)
          const px = await win.webContents.executeJavaScript('Math.ceil(document.documentElement.scrollHeight)');
          options.pageSize = {
            width: Math.round(cfg.paperWidthMm * 1000),
            height: Math.max(Math.round(px * 264.583) + 10000, 60000),
          };
        }
        win.webContents.print(options, (success, reason) => {
          win.close();
          if (success) resolve();
          else reject(new Error(reason || 'print failed'));
        });
      } catch (e) {
        win.close();
        reject(e);
      }
    });
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(page));
  });
}

// A test receipt with a ruler, so you can see exactly where the printing starts and stops.
function buildTestHtml() {
  const cfg = loadPrintSettings();
  let ruler = '';
  for (let mm = 0; mm <= 70; mm += 10) {
    ruler += `<div style="position:absolute;left:${mm}mm;top:0;height:5mm;border-left:0.4mm solid #000;padding-left:0.6mm;font-size:9px">${mm}</div>`;
  }
  return `<!DOCTYPE html><html><head><style>
    body{font-family:monospace;font-size:11px;margin:0;padding:0;}
  </style></head><body>
    <div style="border:0.6mm solid #000;padding:1mm">
      <div style="text-align:center"><b style="font-size:14px">PRINT TEST</b></div>
      <div style="position:relative;height:6mm;margin:2mm 0;border-bottom:0.3mm solid #000">${ruler}</div>
      <div style="display:flex;justify-content:space-between"><span>LEFT</span><span>RIGHT</span></div>
      <div>123456789012345678901234567890123456789012</div>
      <div>--------------------------------------------</div>
      <div>width ${cfg.contentWidthMm}mm, left margin ${cfg.leftMarginMm}mm</div>
      <div>custom page size: ${cfg.customPageSize ? 'ON' : 'off'}</div>
      <div>margins: ${cfg.marginType}</div>
      <div>printer: ${cfg.printerName || '(Windows default)'}</div>
    </div>
  </body></html>`;
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = req.url.split('?')[0];

      if (url === '/__backup') {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            if (Object.keys(data).length === 0) return res.end('skipped');
            writeBackup(body);
            res.end('ok');
          } catch (e) {
            res.statusCode = 500;
            res.end(String(e));
          }
        });
        return;
      }

      if (url === '/__settings_load') {
        let values = readSettingsFile();
        if (!values) { values = settingsFromBackups(); if (Object.keys(values).length) { try { writeSettingsFile(values); } catch (e) { logCrash('settings seed: ' + e); } } }
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify({ keys: SETTINGS_KEYS, values }));
      }

      if (url === '/__settings_save') {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const { set = {}, remove = [] } = JSON.parse(body);
            const cur = readSettingsFile() || {};
            for (const k of Object.keys(set)) if (SETTINGS_KEYS.includes(k) && typeof set[k] === 'string') cur[k] = set[k];
            for (const k of remove) delete cur[k];
            writeSettingsFile(cur);
            res.end('ok');
          } catch (e) {
            logCrash('settings save: ' + e);
            res.statusCode = 500;
            res.end(String(e));
          }
        });
        return;
      }

      if (url === '/__log') {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        let body = '';
        req.on('data', (c) => { if (body.length < 8000) body += c; });
        req.on('end', () => { logCrash('screen error: ' + body); res.end('ok'); });
        return;
      }

      if (url.startsWith('/__square_')) { handleSquare(req, res, url); return; }

      if (url === '/__backup_status') {
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(backupStatus));
      }

      if (url === '/__print_test') {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        printHtmlHidden(buildTestHtml())
          .then(() => res.end('printed'))
          .catch((e) => { res.statusCode = 500; res.end(String(e)); });
        return;
      }

      if (url === '/__print') {
        if (req.method !== 'POST') { res.statusCode = 405; return res.end(); }
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', async () => {
          try {
            await printHtmlHidden(body);
            res.end('printed');
          } catch (e) {
            res.statusCode = 500;
            res.end(String(e));
          }
        });
        return;
      }

      let file = path.join(DIST, decodeURIComponent(url));
      if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
        file = path.join(DIST, 'index.html');
      }
      res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
      fs.createReadStream(file).pipe(res);
    });
    server.listen(PORT, '127.0.0.1', resolve);
  });
}

if (!app.requestSingleInstanceLock()) app.quit();


app.whenReady().then(async () => {
  loadPrintSettings(); // creates Documents\ThaiPlacePrintSettings.json the first time
  await startServer();
  if (!ALLOW_DEVTOOLS) {
    if (process.platform === 'darwin') {
      // Mac: keep a minimal menu bar. Without it, Cmd+C / Cmd+V / Cmd+Q stop working on a Mac.
      Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }]));
    } else {
      Menu.setApplicationMenu(null); // Windows: no menu bar
    }
  }
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    autoHideMenuBar: true,
    icon: path.join(DIST, 'icon.png'),
    backgroundColor: '#f1f5f9', // no white flash while loading
    show: false,                // shown as soon as the first screen is drawn (below)
    webPreferences: { devTools: ALLOW_DEVTOOLS, backgroundThrottling: false },
  });
  // Open maximized so the window fits the screen ABOVE the Windows taskbar. A fixed-size window can hang
  // below the taskbar, and then taps on the bottom part of the bottom-row buttons land on the taskbar instead.
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  setTimeout(() => { try { if (!win.isDestroyed() && !win.isVisible()) { win.maximize(); win.show(); } } catch (e) { /* ignore */ } }, 4000); // never stay hidden
  if (ALLOW_DEVTOOLS) {
    win.webContents.on('before-input-event', (e, input) => {
      if (input.key === 'F12' && input.type === 'keyDown') win.webContents.toggleDevTools();
    });
  }
  win.loadURL(`http://127.0.0.1:${PORT}`);

  // ---- stay up: if the screen crashes, freezes or fails to load, bring it back (saved data is not touched) ----
  let reloadTimes = [];
  const recover = (why) => {
    logCrash('recovering: ' + why);
    const now = Date.now();
    reloadTimes = reloadTimes.filter((t) => now - t < 60000);
    if (reloadTimes.length >= 5) return; // stuck in a loop: stop and let someone look at the log
    reloadTimes.push(now);
    setTimeout(() => { try { if (!win.isDestroyed()) win.loadURL(`http://127.0.0.1:${PORT}`); } catch (e) { logCrash('reload failed: ' + e); } }, 1500);
  };
  win.webContents.on('render-process-gone', (e, details) => { if (details.reason !== 'clean-exit') recover('screen process gone: ' + details.reason); });
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => { if (isMain && code !== -3) recover('page failed to load: ' + desc); });
  let hangTimer = null;
  win.on('unresponsive', () => { logCrash('screen not responding'); hangTimer = setTimeout(() => recover('still not responding after 15s'), 15000); });
  win.on('responsive', () => { clearTimeout(hangTimer); });
  win.webContents.on('console-message', (...args) => {
    const d = args[0] && typeof args[0] === 'object' && 'level' in args[0] ? args[0] : { level: args[1], message: args[2] };
    if (d.level === 3 || d.level === 'error') logCrash('console error: ' + d.message);
  });

  win.webContents.on('did-finish-load', () => setTimeout(() => backupNow(win), 3000));
  setInterval(() => backupNow(win), BACKUP_EVERY_MS);

  cleanupOldBackups();
  setInterval(cleanupOldBackups, 60 * 60 * 1000);
});

app.on('window-all-closed', () => app.quit());
