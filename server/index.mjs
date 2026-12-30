import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import {
  DISPLAY_COLUMN_ORDER,
  INITIAL_NOTION_TRADES,
  JOURNAL_META,
  JOURNAL_VIEWS,
  SELECT_OPTIONS,
} from '../shared/schema.mjs';
import {
  DEFAULT_AI_PRESETS,
  buildSystemPrompt,
  buildTradingDossier,
  computeAladinScore,
} from './ai-scoring.mjs';
import {
  DEFAULT_AI_SETTINGS,
  listOllamaModels,
  loadAttachedImagesBase64,
  maskAiSettingsForClient,
  streamAladinReply,
  testAiProvider,
} from './ai-provider.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const SCREENSHOTS_DIR = path.join(DATA_DIR, 'screenshots');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const DB_PATH = path.join(DATA_DIR, 'journal.db');
const JSON_MIRROR_PATH = path.join(DATA_DIR, 'journal-backup.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
fs.mkdirSync(AUDIO_DIR, { recursive: true });

// Initialize SQLite database
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS meta (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS trades (
    id TEXT PRIMARY KEY,
    asset TEXT NOT NULL DEFAULT '',
    date_start TEXT NOT NULL DEFAULT '',
    date_end TEXT,
    result TEXT NOT NULL DEFAULT '',
    position TEXT NOT NULL DEFAULT '',
    target_rr REAL,
    rr_achieved REAL,
    narrative TEXT NOT NULL DEFAULT '',
    session TEXT NOT NULL DEFAULT '',
    session_profile TEXT NOT NULL DEFAULT '',
    entry_model TEXT NOT NULL DEFAULT '',
    trade_type TEXT NOT NULL DEFAULT '',
    news TEXT NOT NULL DEFAULT '',
    weekly_profile TEXT NOT NULL DEFAULT '',
    emotions TEXT NOT NULL DEFAULT '',
    screenshots_json TEXT NOT NULL DEFAULT '[]',
    remarks TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    key_take_away TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS custom_options (
    field TEXT NOT NULL,
    name TEXT NOT NULL,
    color TEXT NOT NULL DEFAULT 'purple',
    PRIMARY KEY (field, name)
  );

  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'Personal',
    account_size REAL NOT NULL DEFAULT 10000,
    default_risk_percent REAL NOT NULL DEFAULT 1,
    color TEXT NOT NULL DEFAULT '#5BB2C9',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_threads (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL DEFAULT 'New Sanctuary Session',
    account_id TEXT NOT NULL DEFAULT 'all',
    persona TEXT NOT NULL DEFAULT 'mentor',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_messages (
    id TEXT PRIMARY KEY,
    thread_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    topic_tags_json TEXT NOT NULL DEFAULT '[]',
    attached_trade_id TEXT,
    model_used TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_presets (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'strategy',
    description TEXT NOT NULL DEFAULT '',
    topic_tag TEXT NOT NULL DEFAULT 'all',
    prompt_template TEXT NOT NULL,
    is_default INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ai_rules (
    id TEXT PRIMARY KEY,
    text TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Rule',
    source_thread_id TEXT,
    created_at TEXT NOT NULL
  );
`);

// Seed default ALADIN AI analysis presets (non-destructive)
{
  const seedPresetStmt = db.prepare(`
    INSERT OR IGNORE INTO ai_presets (
      id, title, category, description, topic_tag, prompt_template, is_default, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seedTs = new Date().toISOString();
  for (const p of DEFAULT_AI_PRESETS) {
    seedPresetStmt.run(
      p.id,
      p.title,
      p.category,
      p.description,
      p.topicTag,
      p.promptTemplate,
      1,
      seedTs
    );
  }
}

// Safe migration for optional account_number & broker_name on accounts
const existingAcctCols = new Set(
  db.prepare('PRAGMA table_info(accounts)').all().map((c) => c.name)
);
if (!existingAcctCols.has('account_number')) {
  db.exec('ALTER TABLE accounts ADD COLUMN account_number TEXT;');
}
if (!existingAcctCols.has('broker_name')) {
  db.exec('ALTER TABLE accounts ADD COLUMN broker_name TEXT;');
}
if (!existingAcctCols.has('broker_balance')) {
  db.exec('ALTER TABLE accounts ADD COLUMN broker_balance REAL;');
}
if (!existingAcctCols.has('broker_balance_updated_at')) {
  db.exec('ALTER TABLE accounts ADD COLUMN broker_balance_updated_at TEXT;');
}
if (!existingAcctCols.has('auto_sized')) {
  db.exec('ALTER TABLE accounts ADD COLUMN auto_sized INTEGER NOT NULL DEFAULT 0;');
}

// Safe migration for attached_screenshots_json on ai_messages
const existingAiMsgCols = new Set(
  db.prepare('PRAGMA table_info(ai_messages)').all().map((c) => c.name)
);
if (!existingAiMsgCols.has('attached_screenshots_json')) {
  db.exec("ALTER TABLE ai_messages ADD COLUMN attached_screenshots_json TEXT NOT NULL DEFAULT '[]';");
}

// Safe non-destructive migration for multi-unit P&L & multi-account fields
const existingTradeCols = new Set(
  db.prepare('PRAGMA table_info(trades)').all().map((c) => c.name)
);
if (!existingTradeCols.has('risk_percent')) {
  db.exec('ALTER TABLE trades ADD COLUMN risk_percent REAL;');
}
if (!existingTradeCols.has('pnl_percent')) {
  db.exec('ALTER TABLE trades ADD COLUMN pnl_percent REAL;');
}
if (!existingTradeCols.has('pnl_dollars')) {
  db.exec('ALTER TABLE trades ADD COLUMN pnl_dollars REAL;');
}
if (!existingTradeCols.has('account_id')) {
  db.exec('ALTER TABLE trades ADD COLUMN account_id TEXT;');
}
if (!existingTradeCols.has('broker_ticket_id')) {
  db.exec('ALTER TABLE trades ADD COLUMN broker_ticket_id TEXT;');
}
if (!existingTradeCols.has('entry_price')) {
  db.exec('ALTER TABLE trades ADD COLUMN entry_price REAL;');
}
if (!existingTradeCols.has('exit_price')) {
  db.exec('ALTER TABLE trades ADD COLUMN exit_price REAL;');
}
if (!existingTradeCols.has('sl_price')) {
  db.exec('ALTER TABLE trades ADD COLUMN sl_price REAL;');
}
if (!existingTradeCols.has('tp_price')) {
  db.exec('ALTER TABLE trades ADD COLUMN tp_price REAL;');
}
if (!existingTradeCols.has('volume')) {
  db.exec('ALTER TABLE trades ADD COLUMN volume REAL;');
}
if (!existingTradeCols.has('commission')) {
  db.exec('ALTER TABLE trades ADD COLUMN commission REAL;');
}
if (!existingTradeCols.has('swap')) {
  db.exec('ALTER TABLE trades ADD COLUMN swap REAL;');
}
if (!existingTradeCols.has('needs_review')) {
  db.exec('ALTER TABLE trades ADD COLUMN needs_review INTEGER NOT NULL DEFAULT 0;');
}
if (!existingTradeCols.has('open_time')) {
  db.exec('ALTER TABLE trades ADD COLUMN open_time TEXT;');
}
if (!existingTradeCols.has('close_time')) {
  db.exec('ALTER TABLE trades ADD COLUMN close_time TEXT;');
}

const DEFAULT_SETTINGS = {
  accountSize: 10000,
  defaultRiskPercent: 1,
  displayUnit: 'rr', // 'rr' | 'pct' | 'usd'
  activeAccountId: '', // '' or 'all' means All Accounts, otherwise specific account.id
  brandName: 'medhi_jaff',
};

function getAccountSettings() {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'account_settings'").get();
  if (!row?.value) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(row.value);
    const unit = ['rr', 'pct', 'usd'].includes(parsed.displayUnit)
      ? parsed.displayUnit
      : 'rr';
    const accountSize =
      Number.isFinite(Number(parsed.accountSize)) && Number(parsed.accountSize) > 0
        ? Number(parsed.accountSize)
        : DEFAULT_SETTINGS.accountSize;
    const defaultRiskPercent =
      Number.isFinite(Number(parsed.defaultRiskPercent)) &&
      Number(parsed.defaultRiskPercent) > 0
        ? Number(parsed.defaultRiskPercent)
        : DEFAULT_SETTINGS.defaultRiskPercent;
    const activeAccountId =
      typeof parsed.activeAccountId === 'string' ? parsed.activeAccountId : '';
    const brandName =
      typeof parsed.brandName === 'string' && parsed.brandName.trim()
        ? parsed.brandName.trim().slice(0, 32)
        : DEFAULT_SETTINGS.brandName;
    return {
      accountSize,
      defaultRiskPercent,
      displayUnit: unit,
      activeAccountId,
      brandName,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveAccountSettings(patch = {}) {
  const current = getAccountSettings();
  const next = {
    accountSize:
      patch.accountSize !== undefined &&
      Number.isFinite(Number(patch.accountSize)) &&
      Number(patch.accountSize) > 0
        ? Number(patch.accountSize)
        : current.accountSize,
    defaultRiskPercent:
      patch.defaultRiskPercent !== undefined &&
      Number.isFinite(Number(patch.defaultRiskPercent)) &&
      Number(patch.defaultRiskPercent) > 0
        ? Number(patch.defaultRiskPercent)
        : current.defaultRiskPercent,
    displayUnit: ['rr', 'pct', 'usd'].includes(patch.displayUnit)
      ? patch.displayUnit
      : current.displayUnit,
    activeAccountId:
      typeof patch.activeAccountId === 'string'
        ? patch.activeAccountId
        : current.activeAccountId,
    brandName:
      typeof patch.brandName === 'string' && patch.brandName.trim()
        ? patch.brandName.trim().slice(0, 32)
        : current.brandName,
  };
  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('account_settings', ?)").run(
    JSON.stringify(next)
  );
  return next;
}

function rowToAccount(row) {
  return {
    id: row.id,
    name: row.name,
    type: row.type || 'Personal',
    accountSize: Number(row.account_size || 10000),
    defaultRiskPercent: Number(row.default_risk_percent || 1),
    color: row.color || '#5BB2C9',
    accountNumber: row.account_number ?? '',
    brokerName: row.broker_name ?? '',
    brokerBalance:
      row.broker_balance !== null && row.broker_balance !== undefined
        ? Number(row.broker_balance)
        : null,
    brokerBalanceUpdatedAt: row.broker_balance_updated_at ?? '',
    autoSized: Boolean(row.auto_sized),
    createdAt: row.created_at,
  };
}

function getAllAccounts() {
  return db
    .prepare('SELECT * FROM accounts ORDER BY created_at ASC')
    .all()
    .map(rowToAccount);
}

// Ensure at least one default account exists and attach any unassigned trades to it
function ensureDefaultAccount() {
  let accounts = getAllAccounts();
  if (accounts.length === 0) {
    const legacy = getAccountSettings();
    const defaultId = 'acct-main';
    db.prepare(
      `INSERT INTO accounts (id, name, type, account_size, default_risk_percent, color, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      defaultId,
      'Main Account',
      'Personal',
      legacy.accountSize,
      legacy.defaultRiskPercent,
      '#5BB2C9',
      new Date().toISOString()
    );
    accounts = getAllAccounts();
    saveAccountSettings({ activeAccountId: defaultId });
  }
  const primaryId = accounts[0].id;
  db.prepare(
    "UPDATE trades SET account_id = ? WHERE account_id IS NULL OR TRIM(account_id) = ''"
  ).run(primaryId);
  return accounts;
}

ensureDefaultAccount();

function rowToTrade(row) {
  let screenshots = [];
  try {
    screenshots = JSON.parse(row.screenshots_json || '[]');
  } catch {
    screenshots = [];
  }
  return {
    id: row.id,
    accountId: row.account_id ?? 'acct-main',
    asset: row.asset ?? '',
    dateStart: row.date_start ?? '',
    dateEnd: row.date_end ?? null,
    result: row.result ?? '',
    position: row.position ?? '',
    targetRR: row.target_rr !== null && row.target_rr !== undefined ? Number(row.target_rr) : null,
    rrAchieved: row.rr_achieved !== null && row.rr_achieved !== undefined ? Number(row.rr_achieved) : null,
    riskPercent: row.risk_percent !== null && row.risk_percent !== undefined ? Number(row.risk_percent) : null,
    pnlPercent: row.pnl_percent !== null && row.pnl_percent !== undefined ? Number(row.pnl_percent) : null,
    pnlDollars: row.pnl_dollars !== null && row.pnl_dollars !== undefined ? Number(row.pnl_dollars) : null,
    brokerTicketId: row.broker_ticket_id ?? '',
    entryPrice: row.entry_price !== null && row.entry_price !== undefined ? Number(row.entry_price) : null,
    exitPrice: row.exit_price !== null && row.exit_price !== undefined ? Number(row.exit_price) : null,
    slPrice: row.sl_price !== null && row.sl_price !== undefined ? Number(row.sl_price) : null,
    tpPrice: row.tp_price !== null && row.tp_price !== undefined ? Number(row.tp_price) : null,
    volume: row.volume !== null && row.volume !== undefined ? Number(row.volume) : null,
    commission: row.commission !== null && row.commission !== undefined ? Number(row.commission) : null,
    swap: row.swap !== null && row.swap !== undefined ? Number(row.swap) : null,
    needsReview: Boolean(row.needs_review),
    openTime: row.open_time ?? '',
    closeTime: row.close_time ?? '',
    narrative: row.narrative ?? '',
    session: row.session ?? '',
    sessionProfile: row.session_profile ?? '',
    entryModel: row.entry_model ?? '',
    tradeType: row.trade_type ?? '',
    news: row.news ?? '',
    weeklyProfile: row.weekly_profile ?? '',
    emotions: row.emotions ?? '',
    screenshots,
    remarks: row.remarks ?? '',
    location: row.location ?? '',
    keyTakeAway: row.key_take_away ?? '',
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseNullableFloat(val) {
  if (val === '' || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

const upsertTradeStmt = db.prepare(`
  INSERT INTO trades (
    id, account_id, asset, date_start, date_end, result, position, target_rr, rr_achieved,
    risk_percent, pnl_percent, pnl_dollars,
    broker_ticket_id, entry_price, exit_price, sl_price, tp_price, volume, commission, swap, needs_review,
    open_time, close_time,
    narrative, session, session_profile, entry_model, trade_type, news,
    weekly_profile, emotions, screenshots_json, remarks, location, key_take_away,
    notes, created_at, updated_at
  ) VALUES (
    ?, ?, ?, ?, ?, ?, ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?, ?, ?, ?, ?, ?, ?,
    ?, ?,
    ?, ?, ?, ?, ?, ?,
    ?, ?, ?, ?, ?, ?,
    ?, ?, ?
  )
  ON CONFLICT(id) DO UPDATE SET
    account_id = excluded.account_id,
    asset = excluded.asset,
    date_start = excluded.date_start,
    date_end = excluded.date_end,
    result = excluded.result,
    position = excluded.position,
    target_rr = excluded.target_rr,
    rr_achieved = excluded.rr_achieved,
    risk_percent = excluded.risk_percent,
    pnl_percent = excluded.pnl_percent,
    pnl_dollars = excluded.pnl_dollars,
    broker_ticket_id = excluded.broker_ticket_id,
    entry_price = excluded.entry_price,
    exit_price = excluded.exit_price,
    sl_price = excluded.sl_price,
    tp_price = excluded.tp_price,
    volume = excluded.volume,
    commission = excluded.commission,
    swap = excluded.swap,
    needs_review = excluded.needs_review,
    open_time = excluded.open_time,
    close_time = excluded.close_time,
    narrative = excluded.narrative,
    session = excluded.session,
    session_profile = excluded.session_profile,
    entry_model = excluded.entry_model,
    trade_type = excluded.trade_type,
    news = excluded.news,
    weekly_profile = excluded.weekly_profile,
    emotions = excluded.emotions,
    screenshots_json = excluded.screenshots_json,
    remarks = excluded.remarks,
    location = excluded.location,
    key_take_away = excluded.key_take_away,
    notes = excluded.notes,
    updated_at = excluded.updated_at
`);

function getAllTrades() {
  const rows = db
    .prepare('SELECT * FROM trades ORDER BY date_start DESC, created_at DESC')
    .all();
  return rows.map(rowToTrade);
}

function getMergedSelectOptions() {
  const customRows = db.prepare('SELECT field, name, color FROM custom_options').all();
  const merged = structuredClone(SELECT_OPTIONS);
  for (const row of customRows) {
    if (!merged[row.field]) merged[row.field] = [];
    if (!merged[row.field].some((o) => o.name === row.name)) {
      merged[row.field].push({ name: row.name, color: row.color || 'purple', custom: true });
    }
  }
  return merged;
}

function writeJsonMirror() {
  try {
    const payload = {
      journal: JOURNAL_META.title,
      exportedAt: new Date().toISOString(),
      tradesCount: db.prepare('SELECT COUNT(*) as c FROM trades').get().c,
      trades: getAllTrades(),
      customOptions: db.prepare('SELECT field, name, color FROM custom_options').all(),
    };
    fs.writeFileSync(JSON_MIRROR_PATH, JSON.stringify(payload, null, 2), 'utf8');
  } catch (err) {
    console.error('Failed to write JSON mirror:', err.message);
  }
}

function saveTrade(input, existingId = null) {
  const now = new Date().toISOString();
  const id = existingId || input.id || crypto.randomUUID();
  const existing = db
    .prepare('SELECT created_at, screenshots_json, account_id FROM trades WHERE id = ?')
    .get(id);
  const createdAt = existing?.created_at || input.createdAt || now;
  const fallbackAcctId = getAllAccounts()[0]?.id || 'acct-main';
  const accountId =
    String(input.accountId ?? existing?.account_id ?? '').trim() || fallbackAcctId;

  let screenshots = Array.isArray(input.screenshots) ? input.screenshots : undefined;
  if (screenshots === undefined && existing?.screenshots_json) {
    try {
      screenshots = JSON.parse(existing.screenshots_json);
    } catch {
      screenshots = [];
    }
  }
  if (!Array.isArray(screenshots)) screenshots = [];

  upsertTradeStmt.run(
    id,
    accountId,
    String(input.asset ?? '').trim() || 'UNTITLED',
    String(input.dateStart ?? '').trim() || now.slice(0, 10),
    input.dateEnd ? String(input.dateEnd).trim() : null,
    String(input.result ?? '').trim(),
    String(input.position ?? '').trim(),
    parseNullableFloat(input.targetRR),
    parseNullableFloat(input.rrAchieved),
    parseNullableFloat(input.riskPercent),
    parseNullableFloat(input.pnlPercent),
    parseNullableFloat(input.pnlDollars),
    String(input.brokerTicketId ?? '').trim(),
    parseNullableFloat(input.entryPrice),
    parseNullableFloat(input.exitPrice),
    parseNullableFloat(input.slPrice),
    parseNullableFloat(input.tpPrice),
    parseNullableFloat(input.volume),
    parseNullableFloat(input.commission),
    parseNullableFloat(input.swap),
    input.needsReview ? 1 : 0,
    String(input.openTime ?? '').trim(),
    String(input.closeTime ?? '').trim(),
    String(input.narrative ?? '').trim(),
    String(input.session ?? '').trim(),
    String(input.sessionProfile ?? '').trim(),
    String(input.entryModel ?? '').trim(),
    String(input.tradeType ?? '').trim(),
    String(input.news ?? '').trim(),
    String(input.weeklyProfile ?? '').trim(),
    String(input.emotions ?? ''),
    JSON.stringify(screenshots),
    String(input.remarks ?? ''),
    String(input.location ?? '').trim(),
    String(input.keyTakeAway ?? ''),
    String(input.notes ?? ''),
    createdAt,
    now
  );

  writeJsonMirror();
  const savedRow = db.prepare('SELECT * FROM trades WHERE id = ?').get(id);
  return rowToTrade(savedRow);
}

// Seed initial Notion trade on first initialization
const seeded = db.prepare("SELECT value FROM meta WHERE key = 'seeded_notion_v1'").get();
if (!seeded) {
  for (const t of INITIAL_NOTION_TRADES) {
    upsertTradeStmt.run(
      t.id,
      'acct-main',
      t.asset,
      t.dateStart,
      t.dateEnd,
      t.result,
      t.position,
      t.targetRR,
      t.rrAchieved,
      t.riskPercent ?? null,
      t.pnlPercent ?? null,
      t.pnlDollars ?? null,
      '',
      null,
      null,
      null,
      null,
      null,
      null,
      null,
      0,
      '',
      '',
      t.narrative,
      t.session,
      t.sessionProfile,
      t.entryModel,
      t.tradeType,
      t.news,
      t.weeklyProfile,
      t.emotions,
      JSON.stringify(t.screenshots || []),
      t.remarks,
      t.location,
      t.keyTakeAway,
      t.notes,
      t.createdAt,
      t.updatedAt
    );
  }
  db.prepare("INSERT INTO meta (key, value) VALUES ('seeded_notion_v1', ?)").run(
    new Date().toISOString()
  );
  writeJsonMirror();
}

// Configure file uploads for screenshots
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, SCREENSHOTS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg'].includes(ext)
      ? ext
      : '.png';
    cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
});

const audioStorage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, AUDIO_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.mp3').toLowerCase() || '.mp3';
    const safeExt = ['.mp3', '.wav', '.ogg', '.m4a', '.webm', '.flac'].includes(ext)
      ? ext
      : '.mp3';
    cb(null, `aladin-ambient-${Date.now()}${safeExt}`);
  },
});

const uploadAudio = multer({
  storage: audioStorage,
  limits: { fileSize: 35 * 1024 * 1024 },
});

const app = express();
app.use(express.json({ limit: '30mb' }));
app.use('/uploads', express.static(SCREENSHOTS_DIR));
app.use('/audio', express.static(AUDIO_DIR));

// Health & Schema
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    dbPath: DB_PATH,
    jsonMirrorPath: JSON_MIRROR_PATH,
    screenshotsDir: SCREENSHOTS_DIR,
    tradesCount: db.prepare('SELECT COUNT(*) as c FROM trades').get().c,
  });
});

app.get('/api/schema', (_req, res) => {
  res.json({
    meta: JOURNAL_META,
    columns: DISPLAY_COLUMN_ORDER,
    selectOptions: getMergedSelectOptions(),
    views: JOURNAL_VIEWS,
    settings: getAccountSettings(),
    accounts: getAllAccounts(),
    storage: {
      dbPath: DB_PATH,
      jsonMirrorPath: JSON_MIRROR_PATH,
      screenshotsDir: SCREENSHOTS_DIR,
    },
  });
});

app.get('/api/settings', (_req, res) => {
  res.json({ settings: getAccountSettings() });
});

app.put('/api/settings', (req, res) => {
  try {
    const settings = saveAccountSettings(req.body || {});
    res.json({ settings });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Accounts CRUD
app.get('/api/accounts', (_req, res) => {
  res.json({ accounts: getAllAccounts() });
});

app.post('/api/accounts', (req, res) => {
  try {
    const {
      name,
      type = 'Personal',
      accountSize = 10000,
      defaultRiskPercent = 1,
      color = '#5BB2C9',
      accountNumber = '',
      brokerName = '',
    } = req.body || {};
    const cleanName = String(name || '').trim();
    if (!cleanName) return res.status(400).json({ error: 'Account name is required' });
    const size = Number(accountSize);
    const risk = Number(defaultRiskPercent);
    if (!Number.isFinite(size) || size <= 0) {
      return res.status(400).json({ error: 'Account size must be greater than 0' });
    }
    if (!Number.isFinite(risk) || risk <= 0) {
      return res.status(400).json({ error: 'Default risk % must be greater than 0' });
    }
    const id = `acct-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO accounts (id, name, type, account_size, default_risk_percent, color, account_number, broker_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      cleanName,
      String(type).trim() || 'Personal',
      size,
      risk,
      String(color),
      String(accountNumber || '').trim(),
      String(brokerName || '').trim(),
      now
    );
    const account = rowToAccount(
      db.prepare('SELECT * FROM accounts WHERE id = ?').get(id)
    );
    writeJsonMirror();
    res.status(201).json({ account, accounts: getAllAccounts() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/accounts/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM accounts WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Account not found' });
    const {
      name,
      type,
      accountSize,
      defaultRiskPercent,
      color,
      accountNumber,
      brokerName,
    } = req.body || {};
    const nextName =
      name !== undefined && String(name).trim() ? String(name).trim() : existing.name;
    const nextType =
      type !== undefined && String(type).trim() ? String(type).trim() : existing.type;
    const nextSize =
      accountSize !== undefined && Number(accountSize) > 0
        ? Number(accountSize)
        : existing.account_size;
    const nextRisk =
      defaultRiskPercent !== undefined && Number(defaultRiskPercent) > 0
        ? Number(defaultRiskPercent)
        : existing.default_risk_percent;
    const nextColor =
      color !== undefined && String(color).trim() ? String(color).trim() : existing.color;
    const nextAcctNum =
      accountNumber !== undefined
        ? String(accountNumber || '').trim()
        : existing.account_number ?? '';
    const nextBroker =
      brokerName !== undefined
        ? String(brokerName || '').trim()
        : existing.broker_name ?? '';

    const nextAutoSized =
      accountSize !== undefined && Number(accountSize) > 0
        ? 0
        : Number(existing.auto_sized || 0);

    db.prepare(
      `UPDATE accounts SET name = ?, type = ?, account_size = ?, default_risk_percent = ?, color = ?, account_number = ?, broker_name = ?, auto_sized = ?
       WHERE id = ?`
    ).run(
      nextName,
      nextType,
      nextSize,
      nextRisk,
      nextColor,
      nextAcctNum,
      nextBroker,
      nextAutoSized,
      req.params.id
    );

    const account = rowToAccount(
      db.prepare('SELECT * FROM accounts WHERE id = ?').get(req.params.id)
    );
    writeJsonMirror();
    res.json({ account, accounts: getAllAccounts() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/accounts/:id', (req, res) => {
  try {
    const accounts = getAllAccounts();
    const target = accounts.find((a) => a.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'Account not found' });

    const mode = req.query.mode === 'delete-trades' ? 'delete-trades' : 'reassign';

    if (accounts.length <= 1) {
      // Deleting the last remaining portfolio clears its trades and resets cleanly to a fresh account
      db.prepare('DELETE FROM trades WHERE account_id = ?').run(req.params.id);
      db.prepare('DELETE FROM accounts WHERE id = ?').run(req.params.id);
      const fresh = ensureDefaultAccount();
      saveAccountSettings({ activeAccountId: fresh[0].id });
      writeJsonMirror();
      return res.json({
        ok: true,
        resetLast: true,
        accounts: getAllAccounts(),
        trades: getAllTrades(),
        settings: getAccountSettings(),
      });
    }

    const fallback = accounts.find((a) => a.id !== req.params.id);
    if (mode === 'delete-trades') {
      db.prepare('DELETE FROM trades WHERE account_id = ?').run(req.params.id);
    } else {
      db.prepare('UPDATE trades SET account_id = ? WHERE account_id = ?').run(
        fallback.id,
        req.params.id
      );
    }
    db.prepare('DELETE FROM accounts WHERE id = ?').run(req.params.id);

    const currentSettings = getAccountSettings();
    if (currentSettings.activeAccountId === req.params.id) {
      saveAccountSettings({ activeAccountId: fallback.id });
    }
    writeJsonMirror();
    res.json({
      ok: true,
      accounts: getAllAccounts(),
      trades: getAllTrades(),
      settings: getAccountSettings(),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add or delete custom select options
app.post('/api/options', (req, res) => {
  const { field, name, color = 'blue' } = req.body || {};
  if (!field || !name || !String(name).trim()) {
    return res.status(400).json({ error: 'field and name are required' });
  }
  db.prepare(
    'INSERT OR REPLACE INTO custom_options (field, name, color) VALUES (?, ?, ?)'
  ).run(String(field).trim(), String(name).trim(), String(color).trim());
  writeJsonMirror();
  res.json({ selectOptions: getMergedSelectOptions() });
});

app.delete('/api/options', (req, res) => {
  const { field, name } = req.body || {};
  if (!field || !name) {
    return res.status(400).json({ error: 'field and name are required' });
  }
  db.prepare('DELETE FROM custom_options WHERE field = ? AND name = ?').run(
    String(field).trim(),
    String(name).trim()
  );
  writeJsonMirror();
  res.json({ selectOptions: getMergedSelectOptions() });
});

// Trades CRUD
app.get('/api/trades', (_req, res) => {
  res.json({ trades: getAllTrades() });
});

app.post('/api/trades', (req, res) => {
  try {
    const trade = saveTrade(req.body || {});
    res.status(201).json({ trade });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put('/api/trades/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT id FROM trades WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Trade not found' });
    const trade = saveTrade(req.body || {}, req.params.id);
    res.json({ trade });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/trades/:id/duplicate', (req, res) => {
  try {
    const row = db.prepare('SELECT * FROM trades WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Trade not found' });
    const source = rowToTrade(row);
    const copy = saveTrade({
      ...source,
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
    });
    res.status(201).json({ trade: copy });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/trades/:id', (req, res) => {
  db.prepare('DELETE FROM trades WHERE id = ?').run(req.params.id);
  writeJsonMirror();
  res.json({ ok: true });
});

// Multipart screenshot upload
app.post('/api/screenshots', upload.array('files', 10), (req, res) => {
  const uploaded = (req.files || []).map((f) => ({
    id: crypto.randomUUID(),
    filename: f.filename,
    name: f.originalname || f.filename,
    url: `/uploads/${f.filename}`,
    createdAt: new Date().toISOString(),
  }));
  res.status(201).json({ screenshots: uploaded });
});

// Clipboard paste base64 screenshot upload
app.post('/api/screenshots/base64', (req, res) => {
  try {
    const { dataUrl, name = 'clipboard-chart.png' } = req.body || {};
    const match = /^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl || '');
    if (!match) {
      return res.status(400).json({ error: 'Invalid image dataUrl' });
    }
    const rawExt = match[1].toLowerCase().replace('jpeg', 'jpg');
    const safeExt = ['png', 'jpg', 'webp', 'gif'].includes(rawExt) ? `.${rawExt}` : '.png';
    const filename = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`;
    const buffer = Buffer.from(match[2], 'base64');
    fs.writeFileSync(path.join(SCREENSHOTS_DIR, filename), buffer);

    const item = {
      id: crypto.randomUUID(),
      filename,
      name,
      url: `/uploads/${filename}`,
      createdAt: new Date().toISOString(),
    };
    res.status(201).json({ screenshot: item });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Export JSON Backup
app.get('/api/export/json', (_req, res) => {
  const payload = {
    journal: JOURNAL_META.title,
    exportedAt: new Date().toISOString(),
    trades: getAllTrades(),
    customOptions: db.prepare('SELECT field, name, color FROM custom_options').all(),
  };
  const dateStamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="medhi_jaff_journal_${dateStamp}.json"`
  );
  res.send(JSON.stringify(payload, null, 2));
});

function escapeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Export CSV matching exact 18 Notion columns (+ Account, Risk %, P&L %, Profit $, Commission, Swap, Notes)
app.get('/api/export/csv', (_req, res) => {
  const headers = [
    'Account',
    ...DISPLAY_COLUMN_ORDER,
    'Risk %',
    'P&L %',
    'Profit $',
    'Commission',
    'Swap',
    'Notes',
  ];
  const accountsById = new Map(getAllAccounts().map((a) => [a.id, a.name]));
  const trades = getAllTrades();
  const lines = [headers.map(escapeCsvCell).join(',')];

  for (const t of trades) {
    const row = [
      accountsById.get(t.accountId) || 'Main Account',
      t.dateEnd ? `${t.dateStart} -> ${t.dateEnd}` : t.dateStart,
      t.asset,
      t.result,
      t.position,
      t.targetRR ?? '',
      t.rrAchieved ?? '',
      t.narrative,
      t.session,
      t.sessionProfile,
      t.entryModel,
      t.tradeType,
      t.news,
      t.weeklyProfile,
      t.emotions,
      (t.screenshots || []).map((s) => s.url).join('; '),
      t.remarks,
      t.location,
      t.keyTakeAway,
      t.riskPercent ?? '',
      t.pnlPercent ?? '',
      t.pnlDollars ?? '',
      t.commission ?? '',
      t.swap ?? '',
      t.notes,
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  const dateStamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="medhi_jaff_journal_${dateStamp}.csv"`
  );
  res.send('\uFEFF' + lines.join('\r\n'));
});

// Simple RFC-4180 CSV parser for importing Notion CSV exports or backups
function parseCsvText(csvText) {
  const clean = csvText.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function normalizeNotionDate(raw) {
  if (!raw) return new Date().toISOString().slice(0, 10);
  const str = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

// Import JSON or CSV backup
app.post('/api/import', (req, res) => {
  try {
    const { format, content } = req.body || {};
    let importedCount = 0;

    if (format === 'json') {
      const parsed = typeof content === 'string' ? JSON.parse(content) : content;
      const list = Array.isArray(parsed) ? parsed : parsed?.trades || [];
      if (Array.isArray(parsed?.customOptions)) {
        const stmt = db.prepare(
          'INSERT OR REPLACE INTO custom_options (field, name, color) VALUES (?, ?, ?)'
        );
        for (const opt of parsed.customOptions) {
          if (opt.field && opt.name) stmt.run(opt.field, opt.name, opt.color || 'purple');
        }
      }
      for (const item of list) {
        saveTrade(item, item.id || crypto.randomUUID());
        importedCount++;
      }
    } else if (format === 'csv') {
      const rows = parseCsvText(String(content || ''));
      if (rows.length < 2) {
        return res.status(400).json({ error: 'CSV contains no data rows' });
      }
      const headers = rows[0].map((h) => h.trim().toLowerCase());
      const idx = (name) => headers.indexOf(name.toLowerCase());

      for (let r = 1; r < rows.length; r++) {
        const cols = rows[r];
        const get = (colName) => {
          const i = idx(colName);
          return i >= 0 ? (cols[i] ?? '').trim() : '';
        };
        const rawDate = get('Date');
        const dateParts = rawDate.split(/\s*(?:->|→)\s*/);
        saveTrade({
          asset: get('Asset') || 'UNTITLED',
          dateStart: normalizeNotionDate(dateParts[0]),
          dateEnd: dateParts[1] ? normalizeNotionDate(dateParts[1]) : null,
          result: get('Result'),
          position: get('Position'),
          targetRR: parseNullableFloat(get('Target RR')),
          rrAchieved: parseNullableFloat(get('RR Achieved')),
          riskPercent: parseNullableFloat(get('Risk %')),
          pnlPercent: parseNullableFloat(get('P&L %')),
          pnlDollars: parseNullableFloat(get('Profit $')),
          commission: parseNullableFloat(get('Commission')),
          swap: parseNullableFloat(get('Swap')),
          narrative: get('Narrative'),
          session: get('Session'),
          sessionProfile: get('Session Profile'),
          entryModel: get('Entry Model'),
          tradeType: get('Trade Type'),
          news: get('News'),
          weeklyProfile: get('Weekly Profile'),
          emotions: get('Emotions'),
          remarks: get('Remarks'),
          location: get('Location'),
          keyTakeAway: get('Key Take-Away'),
          notes: get('Notes'),
        });
        importedCount++;
      }
    } else {
      return res.status(400).json({ error: 'Unsupported format. Use json or csv.' });
    }

    res.json({ ok: true, importedCount, trades: getAllTrades() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ============================================================================
// BROKER AUTO-SYNC (MT5 EA, cTrader cBot & Exness / Statement Importer)
// 100% Local, Free, Zero-Duplicate via broker_ticket_id
// ============================================================================
function detectICTSessionFromUtc(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  try {
    const nyTimeStr = dt.toLocaleTimeString('en-US', {
      timeZone: 'America/New_York',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    });
    const [h, m] = nyTimeStr.split(':').map(Number);
    const mins = h * 60 + m;
    if (mins >= 20 * 60 || mins < 2 * 60) return 'Asia';
    if (mins >= 2 * 60 && mins < 5 * 60) return 'London';
    if (mins >= 5 * 60 && mins < 8 * 60 + 30) return 'London Lunch';
    if (mins >= 8 * 60 + 30 && mins < 12 * 60) return 'New York AM';
    if (mins >= 12 * 60 && mins < 17 * 60) return 'New York PM';
    return 'Asia';
  } catch {
    return '';
  }
}

function normalizeAssetSymbol(raw) {
  let sym = String(raw || '').trim().toUpperCase();
  // Strip common broker suffixes like XAUUSDm, XAUUSD.pro, EURUSDc, XAUUSD.raw
  sym = sym.replace(/(\.PRO|\.RAW|\.ECN|\.STD|\.MICRO)$/i, '');
  if (/^[A-Z]{6}[MC]$/.test(sym)) sym = sym.slice(0, 6);
  return sym || 'UNTITLED';
}

function ingestSyncedTrade(raw, targetAccount) {
  const ticketId = String(raw.ticketId || raw.ticket || '').trim();
  const accountId = targetAccount.id;

  const existingRow = ticketId
    ? db
        .prepare('SELECT * FROM trades WHERE account_id = ? AND broker_ticket_id = ?')
        .get(accountId, ticketId)
    : null;
  const existingTrade = existingRow ? rowToTrade(existingRow) : null;

  const asset = normalizeAssetSymbol(raw.asset || raw.symbol);
  const openIso = raw.openTime ? String(raw.openTime).trim() : '';
  const closeIso = raw.closeTime ? String(raw.closeTime).trim() : '';
  const dateStart = normalizeNotionDate(openIso || closeIso);
  const dateEnd = closeIso ? normalizeNotionDate(closeIso) : null;

  const rawSide = String(raw.position || raw.side || raw.type || '').toLowerCase();
  const position =
    rawSide.includes('buy') || rawSide.includes('long')
      ? 'Long'
      : rawSide.includes('sell') || rawSide.includes('short')
      ? 'Short'
      : '';

  const entryPrice = parseNullableFloat(raw.entryPrice);
  const exitPrice = parseNullableFloat(raw.exitPrice);
  const initialSl = parseNullableFloat(raw.initialSl);
  const slPrice =
    initialSl !== null && initialSl > 0
      ? initialSl
      : parseNullableFloat(raw.slPrice) ?? existingTrade?.slPrice ?? null;
  const tpPrice = parseNullableFloat(raw.tpPrice) ?? existingTrade?.tpPrice ?? null;
  const volume = parseNullableFloat(raw.volume);
  const profit = parseNullableFloat(raw.profit) ?? 0;
  const commission = parseNullableFloat(raw.commission) ?? 0;
  const swap = parseNullableFloat(raw.swap) ?? 0;
  const netDollars =
    parseNullableFloat(raw.netProfit) !== null
      ? parseNullableFloat(raw.netProfit)
      : Number((profit + commission + swap).toFixed(2));

  // If ticket already exists and financial/volume totals haven't changed, skip cleanly
  if (existingTrade) {
    const sameDollars =
      Math.abs(Number(existingTrade.pnlDollars ?? 0) - netDollars) < 0.01;
    const sameVol =
      Math.abs(Number(existingTrade.volume ?? 0) - Number(volume ?? 0)) < 0.001;
    const sameClose = (existingTrade.closeTime || '') === closeIso;
    if (sameDollars && sameVol && sameClose) {
      return { status: 'skipped', id: existingTrade.id };
    }
  }

  const balance =
    parseNullableFloat(raw.accountBalance) && parseNullableFloat(raw.accountBalance) > 0
      ? parseNullableFloat(raw.accountBalance)
      : targetAccount.accountSize;
  const pnlPercent =
    balance > 0 ? Number(((netDollars / balance) * 100).toFixed(2)) : null;

  // Auto-calculate RR Achieved using initial SL (survives BE/trail moves) or fallback to risk %
  let rrAchieved = parseNullableFloat(raw.rrAchieved);
  let targetRR = parseNullableFloat(raw.targetRR);
  if (
    rrAchieved === null &&
    entryPrice !== null &&
    exitPrice !== null &&
    slPrice !== null &&
    slPrice > 0 &&
    Math.abs(entryPrice - slPrice) > 0
  ) {
    const riskDist = Math.abs(entryPrice - slPrice);
    const rewardDist =
      position === 'Short' ? entryPrice - exitPrice : exitPrice - entryPrice;
    rrAchieved = Number((rewardDist / riskDist).toFixed(2));
    if (targetRR === null && tpPrice !== null && tpPrice > 0) {
      const plannedDist =
        position === 'Short' ? entryPrice - tpPrice : tpPrice - entryPrice;
      if (plannedDist > 0) targetRR = Number((plannedDist / riskDist).toFixed(2));
    }
  }
  if (rrAchieved === null && pnlPercent !== null && targetAccount.defaultRiskPercent > 0) {
    rrAchieved = Number((pnlPercent / targetAccount.defaultRiskPercent).toFixed(2));
  }

  const beThreshold = Math.max(1, balance * 0.0003);
  const result =
    netDollars > beThreshold
      ? 'W'
      : netDollars < -beThreshold
      ? 'L'
      : 'BE';

  const session = existingTrade?.session || raw.session || detectICTSessionFromUtc(openIso);

  // Preserve all manual ICT notes/screenshots when updating a partial close!
  const saved = saveTrade(
    {
      ...(existingTrade || {}),
      accountId,
      asset,
      dateStart,
      dateEnd: dateEnd && dateEnd !== dateStart ? dateEnd : null,
      openTime: openIso || existingTrade?.openTime || '',
      closeTime: closeIso || existingTrade?.closeTime || '',
      result,
      position: position || existingTrade?.position || '',
      targetRR: targetRR ?? existingTrade?.targetRR ?? null,
      rrAchieved,
      pnlPercent,
      pnlDollars: netDollars,
      brokerTicketId: ticketId,
      entryPrice: entryPrice ?? existingTrade?.entryPrice ?? null,
      exitPrice: exitPrice ?? existingTrade?.exitPrice ?? null,
      slPrice,
      tpPrice,
      volume: volume ?? existingTrade?.volume ?? null,
      commission,
      swap,
      session,
      needsReview: existingTrade ? existingTrade.needsReview : true,
    },
    existingTrade?.id || null
  );

  return { status: existingTrade ? 'updated' : 'imported', trade: saved };
}

const AUTO_ACCT_COLORS = [
  '#5BB2C9',
  '#12B67F',
  '#EC9B20',
  '#9897F3',
  '#E86D69',
  '#E5E5E5',
];

function cleanBrokerDisplayName(rawBroker, platform) {
  let s = String(rawBroker || '').trim();
  if (!s) return platform === 'ctrader' ? 'cTrader' : 'MT5';
  s = s
    .replace(
      /\b(technologies|markets|trading|financial|services|group|capital|limited|ltd\.?|llc\.?|inc\.?|corp\.?|global|international|pty|plc|s\.r\.o\.?)\b/gi,
      ''
    )
    .replace(/[.,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s ? s.split(' ').slice(0, 2).join(' ') : platform === 'ctrader' ? 'cTrader' : 'MT5';
}

function resolveOrCreateSyncAccount(body) {
  const accounts = getAllAccounts();
  const reqAcctId = String(body.accountId || '').trim();
  const login = String(body.accountLogin || body.accountNumber || '').trim();
  const broker = String(body.brokerName || '').trim();
  const liveBal = parseNullableFloat(body.accountBalance);
  const isDemo = Boolean(body.isDemo);

  // 1. Always match existing account by account_number first (renaming never breaks sync!)
  if (login) {
    const byNum = accounts.find((a) => a.accountNumber && a.accountNumber === login);
    if (byNum) return { account: byNum, autoCreated: false };
  }

  // 2. Explicit pinned accountId (not 'auto')
  if (reqAcctId && reqAcctId.toLowerCase() !== 'auto') {
    const byId = accounts.find((a) => a.id === reqAcctId);
    if (byId) {
      // Backfill account_number & broker_name if empty
      if ((login && !byId.accountNumber) || (broker && !byId.brokerName)) {
        db.prepare(
          'UPDATE accounts SET account_number = ?, broker_name = ? WHERE id = ?'
        ).run(login || byId.accountNumber || '', broker || byId.brokerName || '', byId.id);
        return {
          account: rowToAccount(
            db.prepare('SELECT * FROM accounts WHERE id = ?').get(byId.id)
          ),
          autoCreated: false,
        };
      }
      return { account: byId, autoCreated: false };
    }
  }

  // 3. Auto-create a brand new account for this broker login!
  if (login) {
    const shortBroker = cleanBrokerDisplayName(broker, body.platform);
    const autoName = `${shortBroker} #${login}`;
    const size = liveBal && liveBal > 0 ? Number(liveBal.toFixed(2)) : 10000;
    const color = AUTO_ACCT_COLORS[accounts.length % AUTO_ACCT_COLORS.length];
    const id = `acct-${crypto.randomBytes(4).toString('hex')}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO accounts (id, name, type, account_size, default_risk_percent, color, account_number, broker_name, broker_balance, broker_balance_updated_at, auto_sized, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      autoName,
      isDemo ? 'Demo' : 'Personal',
      size,
      1,
      color,
      login,
      broker,
      liveBal && liveBal > 0 ? Number(liveBal.toFixed(2)) : null,
      liveBal && liveBal > 0 ? now : null,
      1,
      now
    );

    const created = rowToAccount(
      db.prepare('SELECT * FROM accounts WHERE id = ?').get(id)
    );
    writeJsonMirror();
    return { account: created, autoCreated: true };
  }

  return { account: accounts[0] || null, autoCreated: false };
}

app.post('/api/sync/webhook', (req, res) => {
  try {
    const body = req.body || {};
    const { account: targetAccount, autoCreated } = resolveOrCreateSyncAccount(body);
    if (!targetAccount) {
      return res.status(400).json({ error: 'No target account configured' });
    }

    const incoming = Array.isArray(body.trades)
      ? body.trades
      : body.asset || body.symbol
      ? [body]
      : [];

    let imported = 0;
    let updated = 0;
    let skipped = 0;
    for (const item of incoming) {
      const out = ingestSyncedTrade(item, targetAccount);
      if (out.status === 'imported') imported++;
      else if (out.status === 'updated') updated++;
      else skipped++;
    }

    // Persist latest live broker balance & back-calculate starting balance for auto-created accounts
    const liveBal = parseNullableFloat(
      body.accountBalance ?? incoming[incoming.length - 1]?.accountBalance
    );
    if (liveBal !== null && liveBal > 0) {
      const nowIso = new Date().toISOString();
      const roundedBal = Number(liveBal.toFixed(2));
      db.prepare(
        'UPDATE accounts SET broker_balance = ?, broker_balance_updated_at = ? WHERE id = ?'
      ).run(roundedBal, nowIso, targetAccount.id);

      // If account_size was auto-initialized from a handshake (never manually edited),
      // back-calculate starting balance = liveBalance - sum(synced trades) so history isn't double-counted.
      if (targetAccount.autoSized && (imported > 0 || updated > 0)) {
        const pnlRow = db
          .prepare('SELECT COALESCE(SUM(pnl_dollars), 0) AS total_pnl FROM trades WHERE account_id = ?')
          .get(targetAccount.id);
        const totalPnl = Number(pnlRow?.total_pnl || 0);
        const inferredStart = Number((roundedBal - totalPnl).toFixed(2));
        if (inferredStart > 0) {
          db.prepare('UPDATE accounts SET account_size = ? WHERE id = ?').run(
            inferredStart,
            targetAccount.id
          );
        }
      }
      writeJsonMirror();
    }

    db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('last_sync_at', ?)").run(
      JSON.stringify({
        at: new Date().toISOString(),
        platform: body.platform || 'webhook',
        accountId: targetAccount.id,
        accountName: targetAccount.name,
        autoCreated,
        imported,
        updated,
        skipped,
      })
    );

    res.json({
      ok: true,
      accountId: targetAccount.id,
      accountName: targetAccount.name,
      autoCreated,
      imported,
      updated,
      skipped,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Universal Statement Importer (Exness CSV, cTrader CSV, MT5/MT4 CSV/HTML)
app.post('/api/sync/statement', (req, res) => {
  try {
    const { accountId, content, filename = '' } = req.body || {};
    const accounts = getAllAccounts();
    const targetAccount =
      accounts.find((a) => a.id === accountId) || accounts[0];
    if (!targetAccount) {
      return res.status(400).json({ error: 'Target account not found' });
    }
    const text = String(content || '').trim();
    if (!text) return res.status(400).json({ error: 'Statement file is empty' });

    const parsedTrades = [];
    const isHtml =
      /\.html?$/i.test(filename) || text.slice(0, 400).toLowerCase().includes('<table');

    if (isHtml) {
      // Parse MT4/MT5 HTML trade history table rows
      const trMatches = text.match(/<tr[\s\S]*?<\/tr>/gi) || [];
      let headerIdx = null;
      for (const tr of trMatches) {
        const cells = (tr.match(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi) || []).map((c) =>
          c
            .replace(/<[^>]+>/g, ' ')
            .replace(/&nbsp;/gi, ' ')
            .replace(/\s+/g, ' ')
            .trim()
        );
        if (cells.length < 6) continue;
        const lower = cells.map((c) => c.toLowerCase());
        if (
          !headerIdx &&
          lower.some((c) => c.includes('symbol')) &&
          lower.some((c) => c.includes('profit'))
        ) {
          headerIdx = {
            ticket: lower.findIndex((c) => c.includes('ticket') || c.includes('position') || c.includes('order')),
            openTime: lower.findIndex((c) => c.includes('time')),
            type: lower.findIndex((c) => c === 'type' || c.includes('side')),
            volume: lower.findIndex((c) => c.includes('volume') || c.includes('size') || c.includes('lots')),
            symbol: lower.findIndex((c) => c.includes('symbol') || c.includes('item')),
            price: lower.findIndex((c) => c === 'price'),
            sl: lower.findIndex((c) => c.includes('s / l') || c === 's/l' || c === 'sl'),
            tp: lower.findIndex((c) => c.includes('t / p') || c === 't/p' || c === 'tp'),
            commission: lower.findIndex((c) => c.includes('commission')),
            swap: lower.findIndex((c) => c.includes('swap')),
            profit: lower.lastIndexOf('profit') >= 0
              ? lower.lastIndexOf('profit')
              : lower.findIndex((c) => c.includes('profit')),
          };
          continue;
        }
        if (headerIdx && headerIdx.symbol >= 0 && headerIdx.profit >= 0) {
          const typeVal = (cells[headerIdx.type] || '').toLowerCase();
          if (!typeVal.includes('buy') && !typeVal.includes('sell')) continue;
          const profitNum = parseNullableFloat(
            (cells[headerIdx.profit] || '').replace(/\s+/g, '')
          );
          if (profitNum === null) continue;
          parsedTrades.push({
            ticketId: headerIdx.ticket >= 0 ? `STMT-${cells[headerIdx.ticket]}` : '',
            asset: cells[headerIdx.symbol],
            position: typeVal,
            openTime: headerIdx.openTime >= 0 ? cells[headerIdx.openTime].replace(/\./g, '-') : '',
            volume: headerIdx.volume >= 0 ? cells[headerIdx.volume] : null,
            entryPrice: headerIdx.price >= 0 ? cells[headerIdx.price] : null,
            slPrice: headerIdx.sl >= 0 ? cells[headerIdx.sl] : null,
            tpPrice: headerIdx.tp >= 0 ? cells[headerIdx.tp] : null,
            commission: headerIdx.commission >= 0 ? cells[headerIdx.commission] : 0,
            swap: headerIdx.swap >= 0 ? cells[headerIdx.swap] : 0,
            profit: profitNum,
          });
        }
      }
    } else {
      // Parse CSV (Exness, cTrader, MT5, Generic)
      const rows = parseCsvText(text);
      if (rows.length < 2) {
        return res.status(400).json({ error: 'CSV statement contains no trade rows' });
      }
      const headers = rows[0].map((h) => h.trim().toLowerCase());
      const findCol = (patterns) =>
        headers.findIndex((h) => patterns.some((p) => h === p || h.includes(p)));

      const colTicket = findCol(['ticket', 'position id', 'deal id', 'order id', 'id']);
      const colSymbol = findCol(['symbol', 'instrument', 'asset', 'pair', 'item']);
      const colSide = findCol(['type', 'opening direction', 'direction', 'side', 'action']);
      const colOpen = findCol(['opening time', 'open time', 'entry time', 'time', 'date']);
      const colClose = findCol(['closing time', 'close time', 'exit time']);
      const colEntry = findCol(['entry price', 'open price', 'opening price']);
      const colExit = findCol(['closing price', 'close price', 'exit price']);
      const colSl = findCol(['stop loss', 's/l', 'sl']);
      const colTp = findCol(['take profit', 't/p', 'tp']);
      const colVol = findCol(['volume', 'closing quantity', 'quantity', 'lots', 'size']);
      const colComm = findCol(['commission', 'commissions', 'fee']);
      const colSwap = findCol(['swap']);
      const colNet = findCol(['net usd', 'net profit', 'net p&l', 'net pnl', 'realized p&l']);
      const colProfit = findCol(['profit', 'gross profit', 'p&l', 'pnl']);

      if (colSymbol < 0 || (colNet < 0 && colProfit < 0)) {
        return res.status(400).json({
          error:
            'Could not detect Symbol and Profit columns. Export Trade History CSV from Exness, cTrader, or MT5.',
        });
      }

      for (let r = 1; r < rows.length; r++) {
        const c = rows[r];
        const sym = (c[colSymbol] || '').trim();
        if (!sym) continue;
        const sideStr = colSide >= 0 ? (c[colSide] || '').trim().toLowerCase() : '';
        if (
          sideStr &&
          !sideStr.includes('buy') &&
          !sideStr.includes('sell') &&
          !sideStr.includes('long') &&
          !sideStr.includes('short')
        ) {
          continue; // skip balance/deposit/credit rows
        }
        const netVal =
          colNet >= 0 ? parseNullableFloat((c[colNet] || '').replace(/[$,\s]/g, '')) : null;
        const profVal =
          colProfit >= 0
            ? parseNullableFloat((c[colProfit] || '').replace(/[$,\s]/g, ''))
            : null;
        if (netVal === null && profVal === null) continue;

        parsedTrades.push({
          ticketId: colTicket >= 0 && c[colTicket] ? `CSV-${c[colTicket].trim()}` : '',
          asset: sym,
          position: sideStr,
          openTime: colOpen >= 0 ? (c[colOpen] || '').replace(/\./g, '-') : '',
          closeTime: colClose >= 0 ? (c[colClose] || '').replace(/\./g, '-') : '',
          entryPrice: colEntry >= 0 ? c[colEntry] : null,
          exitPrice: colExit >= 0 ? c[colExit] : null,
          slPrice: colSl >= 0 ? c[colSl] : null,
          tpPrice: colTp >= 0 ? c[colTp] : null,
          volume: colVol >= 0 ? c[colVol] : null,
          commission: colComm >= 0 ? (c[colComm] || '').replace(/[$,\s]/g, '') : 0,
          swap: colSwap >= 0 ? (c[colSwap] || '').replace(/[$,\s]/g, '') : 0,
          profit: profVal ?? netVal ?? 0,
          netProfit: netVal,
        });
      }
    }

    let imported = 0;
    let skipped = 0;
    for (const item of parsedTrades) {
      const out = ingestSyncedTrade(item, targetAccount);
      if (out.status === 'imported') imported++;
      else skipped++;
    }

    res.json({
      ok: true,
      imported,
      skipped,
      totalParsed: parsedTrades.length,
      trades: getAllTrades(),
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Download pre-configured MT5 EA (.mq5) or cTrader cBot (.cs) with Account ID or "auto" baked in
app.get('/api/sync/download/:platform', (req, res) => {
  const platform = String(req.params.platform || '').toLowerCase();
  const accounts = getAllAccounts();
  const requested = String(req.query.accountId || 'auto').trim();
  const acctId =
    requested.toLowerCase() === 'auto'
      ? 'auto'
      : accounts.find((a) => a.id === requested)?.id || 'auto';

  const fileMap = {
    mt5: {
      src: path.join(ROOT_DIR, 'integrations', 'mt5', 'TradeJournalSync.mq5'),
      filename: 'TradeJournalSync.mq5',
    },
    ctrader: {
      src: path.join(ROOT_DIR, 'integrations', 'ctrader', 'TradeJournalSync.cs'),
      filename: 'TradeJournalSync.cs',
    },
  };

  const entry = fileMap[platform];
  if (!entry || !fs.existsSync(entry.src)) {
    return res.status(404).json({ error: 'Integration template not found' });
  }

  const template = fs.readFileSync(entry.src, 'utf8');
  const configured = template.replace(/__ACCOUNT_ID__/g, acctId);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
  res.send(configured);
});

// =========================================================================
// ALADIN AI — Edge Score, Settings, Local Audio, Presets, Rules & SSE Chat
// =========================================================================

function getAiSettingsRaw() {
  const row = db.prepare("SELECT value FROM meta WHERE key = 'ai_settings'").get();
  if (!row?.value) return { ...DEFAULT_AI_SETTINGS };
  try {
    return { ...DEFAULT_AI_SETTINGS, ...JSON.parse(row.value) };
  } catch {
    return { ...DEFAULT_AI_SETTINGS };
  }
}

function saveAiSettingsRaw(patch = {}) {
  const current = getAiSettingsRaw();
  const next = { ...current };
  if (['gemini', 'ollama', 'openai_compat', 'quant'].includes(patch.provider)) {
    next.provider = patch.provider;
  }
  if (typeof patch.geminiApiKey === 'string') {
    next.geminiApiKey = patch.geminiApiKey.trim();
  }
  if (typeof patch.geminiModel === 'string' && patch.geminiModel.trim()) {
    next.geminiModel = patch.geminiModel.trim();
  }
  if (typeof patch.ollamaUrl === 'string' && patch.ollamaUrl.trim()) {
    next.ollamaUrl = patch.ollamaUrl.trim();
  }
  if (typeof patch.ollamaModel === 'string' && patch.ollamaModel.trim()) {
    next.ollamaModel = patch.ollamaModel.trim();
  }
  if (typeof patch.compatBaseUrl === 'string' && patch.compatBaseUrl.trim()) {
    next.compatBaseUrl = patch.compatBaseUrl.trim();
  }
  if (typeof patch.compatApiKey === 'string') {
    next.compatApiKey = patch.compatApiKey.trim();
  }
  if (typeof patch.compatModel === 'string' && patch.compatModel.trim()) {
    next.compatModel = patch.compatModel.trim();
  }
  if (typeof patch.enableVision === 'boolean') {
    next.enableVision = patch.enableVision;
  }
  if (typeof patch.soundEnabled === 'boolean') {
    next.soundEnabled = patch.soundEnabled;
  }
  if (typeof patch.soundTrack === 'string' && patch.soundTrack.trim()) {
    next.soundTrack = patch.soundTrack.trim();
  }
  if (patch.soundVolume !== undefined && Number.isFinite(Number(patch.soundVolume))) {
    next.soundVolume = Math.max(0, Math.min(1, Number(patch.soundVolume)));
  }
  if (typeof patch.customAudioFile === 'string') {
    next.customAudioFile = patch.customAudioFile;
  }
  if (typeof patch.customAudioName === 'string') {
    next.customAudioName = patch.customAudioName;
  }
  db.prepare("INSERT OR REPLACE INTO meta (key, value) VALUES ('ai_settings', ?)").run(
    JSON.stringify(next)
  );
  return next;
}

function getAllPresets() {
  return db
    .prepare('SELECT * FROM ai_presets ORDER BY is_default DESC, created_at ASC')
    .all()
    .map((r) => ({
      id: r.id,
      title: r.title,
      category: r.category || 'strategy',
      description: r.description || '',
      topicTag: r.topic_tag || 'all',
      promptTemplate: r.prompt_template,
      isDefault: Boolean(r.is_default),
      createdAt: r.created_at,
    }));
}

function getAllRules() {
  return db
    .prepare('SELECT * FROM ai_rules ORDER BY created_at DESC')
    .all()
    .map((r) => ({
      id: r.id,
      text: r.text,
      category: r.category || 'Rule',
      sourceThreadId: r.source_thread_id || null,
      createdAt: r.created_at,
    }));
}

function getAllThreads() {
  return db
    .prepare(
      `SELECT t.*, (SELECT COUNT(*) FROM ai_messages m WHERE m.thread_id = t.id) as msg_count
       FROM ai_threads t
       ORDER BY t.updated_at DESC
       LIMIT 60`
    )
    .all()
    .map((r) => ({
      id: r.id,
      title: r.title,
      accountId: r.account_id || 'all',
      persona: r.persona || 'mentor',
      messageCount: Number(r.msg_count || 0),
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));
}

function getThreadMessages(threadId) {
  return db
    .prepare('SELECT * FROM ai_messages WHERE thread_id = ? ORDER BY created_at ASC')
    .all(threadId)
    .map((r) => {
      let topicTags = [];
      let attachedScreenshots = [];
      try {
        topicTags = JSON.parse(r.topic_tags_json || '[]');
      } catch {
        topicTags = [];
      }
      try {
        attachedScreenshots = JSON.parse(r.attached_screenshots_json || '[]');
      } catch {
        attachedScreenshots = [];
      }
      return {
        id: r.id,
        threadId: r.thread_id,
        role: r.role,
        content: r.content,
        topicTags,
        attachedTradeId: r.attached_trade_id || null,
        attachedScreenshots: Array.isArray(attachedScreenshots) ? attachedScreenshots : [],
        modelUsed: r.model_used || '',
        createdAt: r.created_at,
      };
    });
}

// Instant 0-100 Edge Score & Style Profile (100% local & offline)
app.get('/api/ai/score', (req, res) => {
  try {
    const accountId = String(req.query.accountId || 'all');
    const unit = ['rr', 'pct', 'usd'].includes(req.query.unit) ? req.query.unit : 'rr';
    const score = computeAladinScore(
      getAllTrades(),
      getAllAccounts(),
      accountId,
      unit,
      getAccountSettings()
    );
    res.json({ ok: true, score });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// AI Settings (API keys stay masked on GET)
app.get('/api/ai/settings', (_req, res) => {
  res.json({ settings: maskAiSettingsForClient(getAiSettingsRaw()) });
});

app.put('/api/ai/settings', (req, res) => {
  try {
    const saved = saveAiSettingsRaw(req.body || {});
    res.json({ ok: true, settings: maskAiSettingsForClient(saved) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.get('/api/ai/ollama-models', async (req, res) => {
  const raw = getAiSettingsRaw();
  const url = String(req.query.url || raw.ollamaUrl || 'http://127.0.0.1:11434');
  const out = await listOllamaModels(url);
  res.json(out);
});

app.post('/api/ai/test', async (req, res) => {
  try {
    const current = getAiSettingsRaw();
    const override = req.body || {};
    const effective = {
      ...current,
      ...override,
      geminiApiKey:
        typeof override.geminiApiKey === 'string' && override.geminiApiKey.trim()
          ? override.geminiApiKey.trim()
          : current.geminiApiKey,
      compatApiKey:
        typeof override.compatApiKey === 'string' && override.compatApiKey.trim()
          ? override.compatApiKey.trim()
          : current.compatApiKey,
    };
    const result = await testAiProvider(effective);
    res.json(result);
  } catch (err) {
    res.status(400).json({ ok: false, message: err.message });
  }
});

// Upload personal calming ambient song (.mp3 / .wav / .ogg / .m4a)
app.post('/api/ai/audio', uploadAudio.single('audio'), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No audio file provided.' });
    // Remove previous custom audio file to keep data/audio clean
    const prev = getAiSettingsRaw().customAudioFile;
    if (prev && prev.startsWith('/audio/')) {
      const oldPath = path.join(AUDIO_DIR, path.basename(prev));
      if (fs.existsSync(oldPath)) {
        try {
          fs.unlinkSync(oldPath);
        } catch {
          // ignore
        }
      }
    }
    const audioUrl = `/audio/${req.file.filename}`;
    const saved = saveAiSettingsRaw({
      customAudioFile: audioUrl,
      customAudioName: req.file.originalname || 'Custom Calming Track',
      soundTrack: 'custom',
      soundEnabled: true,
    });
    res.json({ ok: true, audioUrl, settings: maskAiSettingsForClient(saved) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/ai/audio', (_req, res) => {
  const prev = getAiSettingsRaw().customAudioFile;
  if (prev && prev.startsWith('/audio/')) {
    const oldPath = path.join(AUDIO_DIR, path.basename(prev));
    if (fs.existsSync(oldPath)) {
      try {
        fs.unlinkSync(oldPath);
      } catch {
        // ignore
      }
    }
  }
  const saved = saveAiSettingsRaw({
    customAudioFile: '',
    customAudioName: '',
    soundTrack: 'midnight-piano',
  });
  res.json({ ok: true, settings: maskAiSettingsForClient(saved) });
});

// Custom Analysis Presets CRUD
app.get('/api/ai/presets', (_req, res) => {
  res.json({ presets: getAllPresets() });
});

app.post('/api/ai/presets', (req, res) => {
  const { title, category = 'strategy', description = '', topicTag = 'all', promptTemplate } =
    req.body || {};
  if (!String(title || '').trim() || !String(promptTemplate || '').trim()) {
    return res.status(400).json({ error: 'Preset title and prompt are required.' });
  }
  const id = `preset-custom-${crypto.randomUUID().slice(0, 8)}`;
  db.prepare(
    `INSERT INTO ai_presets (id, title, category, description, topic_tag, prompt_template, is_default, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    id,
    String(title).trim().slice(0, 60),
    category === 'psychology' ? 'psychology' : 'strategy',
    String(description || '').trim().slice(0, 140),
    String(topicTag || 'all').trim(),
    String(promptTemplate).trim().slice(0, 2000),
    new Date().toISOString()
  );
  res.status(201).json({ presets: getAllPresets() });
});

app.delete('/api/ai/presets/:id', (req, res) => {
  db.prepare('DELETE FROM ai_presets WHERE id = ? AND is_default = 0').run(req.params.id);
  res.json({ presets: getAllPresets() });
});

// Pinned Trading Rules CRUD
app.get('/api/ai/rules', (_req, res) => {
  res.json({ rules: getAllRules() });
});

app.post('/api/ai/rules', (req, res) => {
  const { text, category = 'Edge', sourceThreadId = null } = req.body || {};
  const clean = String(text || '').trim();
  if (!clean) return res.status(400).json({ error: 'Rule text is required.' });
  db.prepare(
    `INSERT INTO ai_rules (id, text, category, source_thread_id, created_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    `rule-${crypto.randomUUID().slice(0, 8)}`,
    clean.slice(0, 400),
    String(category || 'Edge').slice(0, 30),
    sourceThreadId,
    new Date().toISOString()
  );
  res.status(201).json({ rules: getAllRules() });
});

app.delete('/api/ai/rules/:id', (req, res) => {
  db.prepare('DELETE FROM ai_rules WHERE id = ?').run(req.params.id);
  res.json({ rules: getAllRules() });
});

// Chat Threads CRUD
app.get('/api/ai/threads', (_req, res) => {
  res.json({ threads: getAllThreads() });
});

app.post('/api/ai/threads', (req, res) => {
  const { title = 'New Sanctuary Session', accountId = 'all', persona = 'mentor' } = req.body || {};
  const id = `thread-${crypto.randomUUID().slice(0, 10)}`;
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO ai_threads (id, title, account_id, persona, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, String(title).slice(0, 80), String(accountId), String(persona), now, now);
  res.status(201).json({ thread: getAllThreads().find((t) => t.id === id), threads: getAllThreads() });
});

app.delete('/api/ai/threads/:id', (req, res) => {
  db.prepare('DELETE FROM ai_messages WHERE thread_id = ?').run(req.params.id);
  db.prepare('DELETE FROM ai_threads WHERE id = ?').run(req.params.id);
  res.json({ threads: getAllThreads() });
});

app.get('/api/ai/threads/:id/messages', (req, res) => {
  res.json({ messages: getThreadMessages(req.params.id) });
});

// Streaming ALADIN AI Chat Endpoint (SSE)
app.post('/api/ai/chat', async (req, res) => {
  const {
    threadId: incomingThreadId = '',
    message = '',
    displayLabel = '',
    accountId = 'all',
    unit = 'rr',
    scope = 'all',
    persona = 'mentor',
    topicTags = [],
    mood = '',
    attachedTradeId = null,
    attachedScreenshots = undefined,
  } = req.body || {};

  const cleanMessage = String(message || '').trim();
  if (!cleanMessage) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }

  // Ensure or create thread
  const now = new Date().toISOString();
  let threadId = String(incomingThreadId || '').trim();
  const existingThread = threadId
    ? db.prepare('SELECT * FROM ai_threads WHERE id = ?').get(threadId)
    : null;

  if (!existingThread) {
    threadId = `thread-${crypto.randomUUID().slice(0, 10)}`;
    const autoTitle = (String(displayLabel || cleanMessage).replace(/\s+/g, ' ').trim()).slice(0, 52);
    db.prepare(
      `INSERT INTO ai_threads (id, title, account_id, persona, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(threadId, autoTitle || 'Sanctuary Chat', String(accountId), String(persona), now, now);
  } else if (existingThread.title === 'New Sanctuary Session') {
    const autoTitle = (String(displayLabel || cleanMessage).replace(/\s+/g, ' ').trim()).slice(0, 52);
    db.prepare('UPDATE ai_threads SET title = ?, updated_at = ? WHERE id = ?').run(
      autoTitle || existingThread.title,
      now,
      threadId
    );
  } else {
    db.prepare('UPDATE ai_threads SET updated_at = ?, persona = ? WHERE id = ?').run(
      now,
      String(persona),
      threadId
    );
  }

  const priorMessages = getThreadMessages(threadId);
  const allTrades = getAllTrades();
  const allAccounts = getAllAccounts();
  const appSettings = getAccountSettings();
  const aiSettings = getAiSettingsRaw();

  const attachedTrade = attachedTradeId
    ? allTrades.find((t) => t.id === attachedTradeId) || null
    : null;

  // Resolve screenshots: explicit list from composer OR auto-inherited from attached trade
  const rawShots = Array.isArray(attachedScreenshots)
    ? attachedScreenshots
    : Array.isArray(attachedTrade?.screenshots)
    ? attachedTrade.screenshots
    : [];

  const normalizedShots = rawShots
    .slice(0, 4)
    .map((s) => {
      if (typeof s === 'string') {
        const fname = path.basename(s);
        return fname ? { filename: fname, name: fname, url: `/uploads/${fname}` } : null;
      }
      const fname = path.basename(String(s?.filename || s?.url || '').trim());
      if (!fname) return null;
      return {
        id: s.id || fname,
        filename: fname,
        name: s.name || fname,
        url: `/uploads/${fname}`,
        asset: s.asset || attachedTrade?.asset || '',
        dateStart: s.dateStart || attachedTrade?.dateStart || '',
      };
    })
    .filter(Boolean);

  // Persist user message immediately (with attached screenshot thumbnails)
  const userMsgId = `msg-${crypto.randomUUID().slice(0, 10)}`;
  db.prepare(
    `INSERT INTO ai_messages (id, thread_id, role, content, topic_tags_json, attached_trade_id, attached_screenshots_json, model_used, created_at)
     VALUES (?, ?, 'user', ?, ?, ?, ?, '', ?)`
  ).run(
    userMsgId,
    threadId,
    String(displayLabel || cleanMessage),
    JSON.stringify(Array.isArray(topicTags) ? topicTags : []),
    attachedTrade?.id || null,
    JSON.stringify(normalizedShots),
    now
  );

  // Set up SSE headers
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const sendEvent = (event, payload) => {
    if (res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
  };

  const controller = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });

  try {
    sendEvent('meta', { threadId, userMsgId });

    const includeScreenshotUrls =
      /\b(screenshot|screenshots|screen\s*shot|chart|charts|image|images|pic|pics|picture|pictures|photo|photos|ss)\b/i.test(
        cleanMessage
      ) && normalizedShots.length === 0;

    const dossier = buildTradingDossier({
      trades: allTrades,
      accounts: allAccounts,
      activeAccountId: accountId,
      unit,
      scope,
      attachedTrade,
      fallbackSettings: appSettings,
      includeScreenshotUrls,
    });

    const systemPrompt = buildSystemPrompt({
      persona,
      topicTags,
      mood,
      unit,
      brandName: appSettings.brandName || 'Trader',
      accountName: dossier.accountName,
      includeScreenshotUrls,
    });

    const attachedImages =
      aiSettings.enableVision && normalizedShots.length > 0
        ? loadAttachedImagesBase64(normalizedShots, SCREENSHOTS_DIR)
        : [];

    const result = await streamAladinReply({
      settings: aiSettings,
      systemPrompt,
      dossier,
      history: priorMessages,
      userMessage: cleanMessage,
      topicTags,
      mood,
      attachedImages,
      onChunk: (delta) => sendEvent('chunk', { delta }),
      signal: controller.signal,
    });

    const assistantMsgId = `msg-${crypto.randomUUID().slice(0, 10)}`;
    const finishTs = new Date().toISOString();
    const finalContent = result.fullText || 'I could not generate a response for that prompt.';
    const modelLabel =
      attachedImages.length > 0 && result.modelUsed
        ? `${result.modelUsed} · Vision (${attachedImages.length})`
        : result.modelUsed || '';

    db.prepare(
      `INSERT INTO ai_messages (id, thread_id, role, content, topic_tags_json, attached_trade_id, attached_screenshots_json, model_used, created_at)
       VALUES (?, ?, 'assistant', ?, ?, ?, '[]', ?, ?)`
    ).run(
      assistantMsgId,
      threadId,
      finalContent,
      JSON.stringify(Array.isArray(topicTags) ? topicTags : []),
      attachedTrade?.id || null,
      modelLabel,
      finishTs
    );
    db.prepare('UPDATE ai_threads SET updated_at = ? WHERE id = ?').run(finishTs, threadId);

    sendEvent('done', {
      threadId,
      assistantMsgId,
      modelUsed: modelLabel,
      visionCount: attachedImages.length,
      usedFallback: Boolean(result.usedFallback),
      threads: getAllThreads(),
    });
    res.end();
  } catch (err) {
    if (controller.signal.aborted) {
      res.end();
      return;
    }
    sendEvent('error', { error: err.message || 'ALADIN AI request failed.' });
    res.end();
  }
});

// Serve compiled frontend if built
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/uploads') ||
      req.path.startsWith('/audio')
    ) {
      return next();
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT) || 3456;
app.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`  medhi_jaff Journal // Local Trading Terminal`);
  console.log(`  URL:          http://localhost:${PORT}`);
  console.log(`  SQLite DB:    ${DB_PATH}`);
  console.log(`  JSON Mirror:  ${JSON_MIRROR_PATH}`);
  console.log(`  Screenshots:  ${SCREENSHOTS_DIR}`);
  console.log(`======================================================\n`);
});
