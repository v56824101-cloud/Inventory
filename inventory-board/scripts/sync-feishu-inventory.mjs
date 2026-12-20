#!/usr/bin/env node
// ============================================================
// GitHub Actions 专用：飞书电子表格 -> data/inventory.csv
// 零第三方依赖，Node 18+ 内置 fetch。
//
// 必需 GitHub Repository Secrets：
//   FEISHU_APP_ID
//   FEISHU_APP_SECRET
//   FEISHU_SPREADSHEET_TOKEN
//
// 可选 Secrets / Variables：
//   FEISHU_SHEET_ID       固定工作表 ID；留空时自动选择“库存”表
//   FEISHU_RANGE          默认 A1:K3000；可写完整 sheetId!A1:K3000
//   FEISHU_OUTPUT_PATH     默认 data/inventory.csv
//   FEISHU_TOKEN_TTL_SEC   tenant token 提前刷新缓冲，默认 300
//
// 安全说明：只在 GitHub Actions 服务端使用密钥；不要写入前端、仓库或日志。
// ============================================================

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, '..');

const TOKEN_URL = 'https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal';
const SHEETS_QUERY_URL = (sheetToken) =>
  `https://open.feishu.cn/open-apis/sheets/v3/spreadsheets/${encodeURIComponent(sheetToken)}/sheets/query`;
const VALUES_URL = (sheetToken, range) =>
  `https://open.feishu.cn/open-apis/sheets/v2/spreadsheets/${encodeURIComponent(sheetToken)}/values_batch_get` +
  `?ranges=${encodeURIComponent(range)}&valueRenderOption=FormattedValue`;

const CSV_HEADER = ['sku', 'name', 'category', 'warehouse', 'color', 'size', 'stock', 'threshold', 'status', 'updated_at', 'note'];

const FIELD_KEYS = {
  sku: ['sku', '商品编码', '商品编号', '货号', '编码', '款号', '编号'],
  name: ['name', '商品名称', '品名', '名称', '产品名称', '货品名称'],
  category: ['category', '品类', '分类', '类别', '商品分类', '类目'],
  warehouse: ['warehouse', '仓库', '库房', '发货仓', '仓'],
  color: ['color', '颜色', '色彩'],
  size: ['size', '规格/尺码', '规格尺码', '尺码', '尺寸', '号型'],
  stock: ['stock', '库存数量', '库存', '现货', '可用库存', '数量', '库存数'],
  threshold: ['threshold', '预警线', '默认预警线', '预警阈值', '低库存阈值', '阈值', '安全库存', '最低库存'],
  status: ['status', '状态', '库存状态', '商品状态'],
  updated_at: ['updated_at', '更新时间', '最后更新时间', '最后更新', '数据更新时间', '更新日期'],
  note: ['note', '备注', '说明', '注释', '备注信息']
};

function fail(message, code = 'sync_failed') {
  const error = new Error(message);
  error.code = code;
  throw error;
}

function readConfig() {
  const appId = process.env.FEISHU_APP_ID;
  const appSecret = process.env.FEISHU_APP_SECRET;
  const spreadsheetToken = process.env.FEISHU_SPREADSHEET_TOKEN;
  const missing = [];
  if (!appId) missing.push('FEISHU_APP_ID');
  if (!appSecret) missing.push('FEISHU_APP_SECRET');
  if (!spreadsheetToken) missing.push('FEISHU_SPREADSHEET_TOKEN');
  if (missing.length) fail(`缺少 GitHub Secret：${missing.join('、')}`, 'config_missing');

  const tokenTtl = Number(process.env.FEISHU_TOKEN_TTL_SEC);
  return {
    appId,
    appSecret,
    spreadsheetToken,
    sheetId: (process.env.FEISHU_SHEET_ID || '').trim(),
    range: (process.env.FEISHU_RANGE || 'A1:K3000').trim(),
    outputPath: isAbsolute(process.env.FEISHU_OUTPUT_PATH || 'data/inventory.csv')
      ? resolve(process.env.FEISHU_OUTPUT_PATH || 'data/inventory.csv')
      : resolve(PROJECT_ROOT, process.env.FEISHU_OUTPUT_PATH || 'data/inventory.csv'),
    tokenBufferSec: Number.isFinite(tokenTtl) && tokenTtl >= 0 ? tokenTtl : 300
  };
}

function normHeader(h) {
  return String(h ?? '')
    .trim()
    .toLowerCase()
    .replace(/[\s_\-\/\\（）()【】\[\]{}:：，,。.、]/g, '');
}

function buildColumnIndex(headers) {
  const norm = headers.map(normHeader);
  const idx = {};
  for (const field of CSV_HEADER) {
    const keys = FIELD_KEYS[field] || [];
    let found = -1;

    for (const key of keys) {
      const k = normHeader(key);
      const p = norm.findIndex((h) => h === k);
      if (p >= 0) {
        found = p;
        break;
      }
    }

    if (found < 0) {
      for (const key of keys) {
        const k = normHeader(key);
        const p = norm.findIndex((h) => h && h.includes(k));
        if (p >= 0) {
          found = p;
          break;
        }
      }
    }
    idx[field] = found;
  }
  return idx;
}

function csvEscape(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function matrixToCsv(matrix) {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    fail('飞书表格没有返回任何数据行；请确认库存表第一行是表头且表内有数据。', 'empty_sheet');
  }

  const headers = matrix[0].map((h) => String(h ?? ''));
  const idx = buildColumnIndex(headers);
  const lines = [CSV_HEADER.join(',')];
  let dataRowCount = 0;

  for (let r = 1; r < matrix.length; r += 1) {
    const row = Array.isArray(matrix[r]) ? matrix[r] : [];
    const rec = {};
    let any = false;

    for (const field of CSV_HEADER) {
      const col = idx[field];
      const v = col >= 0 ? String(row[col] ?? '').trim() : '';
      rec[field] = v;
      if (v) any = true;
    }

    if (!any) continue;
    dataRowCount += 1;
    lines.push(CSV_HEADER.map((field) => csvEscape(rec[field])).join(','));
  }

  if (dataRowCount === 0) {
    fail('飞书表格只有表头，没有有效库存数据行。', 'empty_data');
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

async function getTenantToken(cfg, force = false, cache = { token: '', expireAt: 0 }) {
  const now = Date.now();
  if (!force && cache.token && now < cache.expireAt) return cache.token;

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ app_id: cfg.appId, app_secret: cfg.appSecret })
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok || data.code !== 0 || !data.tenant_access_token) {
    console.error(`[sync] token failed: HTTP ${res.status}, code=${data.code}, msg=${data.msg || ''}`);
    fail('获取飞书 tenant_access_token 失败，请检查 App ID / App Secret 和应用状态。', 'token_failed');
  }

  const expireSec = Number(data.expire) || 7200;
  cache.token = data.tenant_access_token;
  cache.expireAt = now + Math.max(60, expireSec - cfg.tokenBufferSec) * 1000;
  return cache.token;
}

async function resolveSheetId(cfg, token) {
  if (cfg.sheetId) return cfg.sheetId;

  const res = await fetch(SHEETS_QUERY_URL(cfg.spreadsheetToken), {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await res.json().catch(() => ({}));

  if (!res.ok || data.code !== 0) {
    console.error(`[sync] sheets query failed: HTTP ${res.status}, code=${data.code}, msg=${data.msg || ''}`);
    fail('无法读取工作表列表；请检查电子表格 token、应用 sheets 权限和表格协作者授权。', 'sheet_resolve_failed');
  }

  const sheets = data?.data?.sheets || [];
  if (!sheets.length) fail('电子表格中没有工作表。', 'sheet_resolve_failed');

  const preferred = sheets.find((sheet) => {
    const title = String(sheet?.title || '');
    return title.includes('库存') && !title.includes('商品库') && !title.includes('使用说明');
  });
  const chosen = preferred || sheets[0];
  if (!chosen?.sheet_id) fail('工作表列表缺少 sheet_id。', 'sheet_resolve_failed');
  return chosen.sheet_id;
}

function buildRange(cfg, resolvedSheetId) {
  const raw = cfg.range;
  if (raw.includes('!')) return raw;
  return `${resolvedSheetId}!${raw}`;
}

async function fetchValues(cfg, token, sheetId) {
  const range = buildRange(cfg, sheetId);
  const res = await fetch(VALUES_URL(cfg.spreadsheetToken, range), {
    headers: { Authorization: `Bearer ${token}` }
  });
  const data = await res.json().catch(() => ({}));
  return { res, data, range };
}

function isAuthFailure(res, data) {
  return res.status === 401 || [99991663, 99991661, 99991664].includes(data?.code);
}

async function main() {
  const cfg = readConfig();
  const tokenCache = { token: '', expireAt: 0 };
  let token = await getTenantToken(cfg, false, tokenCache);
  let sheetId = await resolveSheetId(cfg, token);

  let result = await fetchValues(cfg, token, sheetId);
  if (isAuthFailure(result.res, result.data)) {
    token = await getTenantToken(cfg, true, tokenCache);
    sheetId = await resolveSheetId(cfg, token);
    result = await fetchValues(cfg, token, sheetId);
  }

  if (!result.res.ok || result.data.code !== 0) {
    console.error(`[sync] values failed: HTTP ${result.res.status}, code=${result.data.code}, msg=${result.data.msg || ''}, range=${result.range}`);
    fail('读取飞书库存数据失败：请检查 sheet_id、应用权限、表格共享设置和读取范围。', 'values_failed');
  }

  const values = result.data?.data?.valueRanges?.[0]?.values || [];
  const csv = matrixToCsv(values);

  mkdirSync(dirname(cfg.outputPath), { recursive: true });
  writeFileSync(cfg.outputPath, csv, 'utf8');
  const rows = csv.split(/\r?\n/).filter(Boolean).length - 1;
  console.log(`[sync] OK: ${rows} rows -> ${cfg.outputPath}`);
}

const mainPromise = main();

// 直接执行（GitHub Actions / CLI）时保持失败退出码；被测试或其他模块导入时导出 Promise。
if (import.meta.url === `file://${process.argv[1]}`) {
  mainPromise.catch((error) => {
    console.error(`[sync] ${error.code || 'error'}: ${error.message}`);
    process.exit(1);
  });
}

export { main as syncFeishuInventory, mainPromise };
