// Google sign-in (full-page redirect, so an installed app never opens a second window) and the Sheets / Drive calls.
import { GOOGLE_CLIENT_ID, SCOPES, SHEET_TITLE, SHEET_TAG } from './config.js';
import { TABS } from './sheet.js';

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const TOKEN = 'rf_token', STATE = 'rf_oauth_state';

const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const token = () => { const t = read(TOKEN); return t && t.expires_at > Date.now() + 60_000 ? t.access_token : null; };
export const redirectUri = () => location.origin + location.pathname.replace(/index\.html$/, '');

export function signIn({ silent = false, email } = {}) {
  const state = crypto.getRandomValues(new Uint32Array(4)).join('-');
  sessionStorage.setItem(STATE, state);
  const p = new URLSearchParams({ client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'token', scope: SCOPES, include_granted_scopes: 'true', state });
  if (email) p.set('login_hint', email);
  p.set('prompt', silent ? 'none' : email ? '' : 'select_account');
  if (!p.get('prompt')) p.delete('prompt');
  location.assign('https://accounts.google.com/o/oauth2/v2/auth?' + p);
}

/** Run once before the app draws: picks up the token when Google sends you back. */
export function handleRedirect() {
  if (!/^#(.*&)?(access_token|error)=/.test(location.hash)) return null;
  const p = new URLSearchParams(location.hash.slice(1));
  const expected = sessionStorage.getItem(STATE);
  sessionStorage.removeItem(STATE);
  history.replaceState(null, '', location.pathname + '#/today');
  if (!expected || p.get('state') !== expected) return { error: 'Sign-in could not be verified. Please try again.' };
  if (p.get('error')) return { error: p.get('error') === 'access_denied' ? 'Sign-in was cancelled, or this account is not on the test user list.' : 'Please sign in again.' };
  if (!(p.get('scope') || '').includes('drive.file')) return { error: 'RepForge needs the Google Drive permission to save your sheet. Sign in again and tick that box.' };
  localStorage.setItem(TOKEN, JSON.stringify({ access_token: p.get('access_token'), expires_at: Date.now() + Number(p.get('expires_in') || 3600) * 1000 }));
  return { ok: true };
}

export function forget() {
  const t = token();
  if (t) fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(t), { method: 'POST', keepalive: true }).catch(() => {});
  localStorage.removeItem(TOKEN);
}

export class AuthError extends Error { constructor() { super('Your Google session ended.'); this.auth = true; } }

async function api(url, opts = {}, attempt = 0) {
  const t = token();
  if (!t) throw new AuthError();
  const res = await fetch(url, { ...opts, cache: 'no-store', headers: { Authorization: `Bearer ${t}`, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (res.status === 401) { localStorage.removeItem(TOKEN); throw new AuthError(); }
  if ((res.status === 429 || res.status >= 500) && attempt < 4) { await new Promise(r => setTimeout(r, 1200 * 2 ** attempt)); return api(url, opts, attempt + 1); }
  if (!res.ok) {
    let msg = res.statusText;
    try { msg = (await res.json()).error.message; } catch {}
    throw Object.assign(new Error(`Google ${res.status}: ${msg}`), { status: res.status });
  }
  return res.json();
}

export const userInfo = () => api('https://www.googleapis.com/oauth2/v3/userinfo').then(u => ({ email: u.email, name: u.name }));
export const sheetUrl = id => `https://docs.google.com/spreadsheets/d/${id}/edit`;

/** Your RepForge sheet: the saved one if it still exists, else the one found in Drive, else a new one. */
export async function openSheet(saved) {
  if (saved) {
    try { if (!(await api(`${DRIVE}/${saved}?fields=trashed`)).trashed) return saved; }
    catch (e) { if (e.status !== 404) throw e; }
  }
  const q = `appProperties has { key='${SHEET_TAG.key}' and value='${SHEET_TAG.value}' } and trashed=false and 'me' in owners`;
  const found = (await api(`${DRIVE}?q=${encodeURIComponent(q)}&fields=files(id)&orderBy=createdTime`)).files?.[0];
  if (found) return found.id;
  const ss = await api(SHEETS, { method: 'POST', body: JSON.stringify({ properties: { title: SHEET_TITLE },
    sheets: Object.keys(TABS).map(title => ({ properties: { title, gridProperties: { frozenRowCount: 1 } } })) }) });
  await api(`${DRIVE}/${ss.spreadsheetId}`, { method: 'PATCH', body: JSON.stringify({ appProperties: { [SHEET_TAG.key]: SHEET_TAG.value } }) });
  return ss.spreadsheetId;
}

/** Every tab as rows. A tab that was deleted comes back as null. */
export async function readSheet(id) {
  const meta = await api(`${SHEETS}/${id}?fields=sheets.properties(sheetId,title)`);
  const ids = Object.fromEntries(meta.sheets.map(s => [s.properties.title, s.properties.sheetId]));
  const names = Object.keys(TABS).filter(t => t in ids);
  const q = names.map(t => 'ranges=' + encodeURIComponent(`'${t}'`)).join('&');
  const r = names.length ? await api(`${SHEETS}/${id}/values:batchGet?${q}&valueRenderOption=UNFORMATTED_VALUE`) : { valueRanges: [] };
  const rows = Object.fromEntries(Object.keys(TABS).map(t => [t, null]));
  names.forEach((t, i) => { rows[t] = r.valueRanges[i].values || []; });
  return { ids, rows };
}

/** Replace the given tabs in one request: either everything is written or nothing is. */
export async function writeSheet(id, ids, tabs) {
  const requests = [];
  let next = Math.max(0, ...Object.values(ids)) + 1;
  for (const [title, rows] of Object.entries(tabs)) {
    let sheetId = ids[title];
    if (sheetId === undefined) { sheetId = next++; requests.push({ addSheet: { properties: { sheetId, title } } }); }
    requests.push({ updateSheetProperties: { properties: { sheetId, gridProperties: { frozenRowCount: 1, rowCount: rows.length + 100, columnCount: Math.max(26, ...rows.map(r => r.length)) } },
      fields: 'gridProperties(frozenRowCount,rowCount,columnCount)' } });
    // Cells in the range that get no value are cleared.
    requests.push({ updateCells: { range: { sheetId }, fields: 'userEnteredValue', rows: rows.map(r => ({ values: r.map(v =>
      v === '' || v == null ? {} : { userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: String(v) } }) })) } });
  }
  if (requests.length) await api(`${SHEETS}/${id}:batchUpdate`, { method: 'POST', body: JSON.stringify({ requests }) });
}
