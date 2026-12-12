const SISREG_BASE_URL = "https://sisregiii.saude.gov.br";
const SISREG_LOGIN_URL = SISREG_BASE_URL + "/cgi-bin/index";
const SISREG_CADWEB_URL = SISREG_BASE_URL + "/cgi-bin/cadweb50?standalone=1";
const SESSION_IDLE_MS = 15 * 60 * 1000;
const SESSION_REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 20000;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";

 // Cache efêmero por isolate: reduz leituras repetidas do cookie criptografado
 // durante pesquisas consecutivas do mesmo usuário. O banco continua sendo a
 // fonte persistente e o fallback para qualquer isolate sem cache.
const SESSION_MEMORY_CACHE_TTL_MS = 30 * 1000;
const SESSION_MEMORY_CACHE_MAX = 100;
type CachedSisregSession = { cookie: string; lastActivityAt: number; cachedAt: number };
const sessionMemoryCache = new Map<string, CachedSisregSession>();

function cacheSession(userId: string, session: { cookie: string; lastActivityAt: number }) {
  sessionMemoryCache.delete(userId);
  sessionMemoryCache.set(userId, { ...session, cachedAt: Date.now() });
  while (sessionMemoryCache.size > SESSION_MEMORY_CACHE_MAX) {
    const oldestUserId = sessionMemoryCache.keys().next().value;
    if (!oldestUserId) break;
    sessionMemoryCache.delete(oldestUserId);
  }
}
function clearCachedSession(userId: string) {
  sessionMemoryCache.delete(userId);
}

const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";
const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

function isAllowedOrigin(origin: string) {
  return origin === "https://cirurgiascpam.vercel.app" ||
    /^https:\/\/cirurgiascpam-[a-z0-9-]+-arturprojetoscpam-dot\.vercel\.app$/i.test(origin);
}
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("Origin") || "";
  const headers: Record<string, string> = {
    "Vary": "Origin",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  // Nunca anuncia um domínio permitido em uma resposta enviada a outra origem.
  if (origin && isAllowedOrigin(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders(req) });
}
async function dbRequest(path: string, init: RequestInit = {}) {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) throw new Error("Configuração administrativa do Supabase ausente.");
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    ...init,
    headers: { "apikey": SUPABASE_SERVICE_KEY, "Authorization": "Bearer " + SUPABASE_SERVICE_KEY, "Content-Type": "application/json", ...(init.headers || {}) },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Falha ao acessar o armazenamento seguro da integração (" + response.status + ").");
  if (response.status === 204) return null;
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
async function authenticate(req: Request) {
  // O gateway Supabase valida assinatura, emissor, audiência e expiração
  // antes de executar esta função (verify_jwt=true). Aqui apenas extraímos
  // o subject do JWT já validado e mantemos a checagem de usuário ativo no CPAM.
  const token = (req.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !SUPABASE_URL) return null;
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;
  let claims: Record<string, unknown>;
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    claims = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, "=")));
  } catch {
    return null;
  }
  const userId = String(claims.sub || "");
  const expiresAt = Number(claims.exp || 0);
  if (!userId || !Number.isFinite(expiresAt) || expiresAt <= Math.floor(Date.now() / 1000)) return null;
  const profiles = await dbRequest("user_profiles?user_id=eq." + encodeURIComponent(userId) + "&select=active&limit=1");
  if (!Array.isArray(profiles) || profiles[0]?.active !== true) return null;
  return { userId };
}
let cachedCryptoKey: { fingerprint: string; key: CryptoKey } | null = null;
async function getCryptoKey() {
  const hex = Deno.env.get("SISREG_ENCRYPTION_KEY") || "";
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error("A chave de criptografia SISREG ainda não foi configurada no Supabase.");
  // A impressão digital permite atualizar o cache automaticamente após rotação da chave.
  if (cachedCryptoKey?.fingerprint === hex.toLowerCase()) return cachedCryptoKey.key;
  const bytes = new Uint8Array(hex.match(/.{2}/g)!.map((v) => parseInt(v, 16)));
  const key = await crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
  cachedCryptoKey = { fingerprint: hex.toLowerCase(), key };
  return key;
}
function toBase64(bytes: Uint8Array) {
  let binary = ""; for (const byte of bytes) binary += String.fromCharCode(byte); return btoa(binary);
}
function fromBase64(value: string) { return Uint8Array.from(atob(value), (c) => c.charCodeAt(0)); }
async function encrypt(value: unknown) {
  const key = await getCryptoKey();
  const nonce = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, new TextEncoder().encode(JSON.stringify(value)));
  return { nonce: toBase64(nonce), ciphertext: toBase64(new Uint8Array(ciphertext)) };
}
async function decrypt(nonce: string, ciphertext: string) {
  const key = await getCryptoKey();
  const clear = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(nonce) }, key, fromBase64(ciphertext));
  return JSON.parse(new TextDecoder().decode(clear));
}
function setCookies(headers: Headers): string[] {
  const h = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof h.getSetCookie === "function") return h.getSetCookie();
  const combined = headers.get("set-cookie") || "";
  return combined ? combined.split(/,(?=\s*[^;,=\s]+=)/g) : [];
}
function mergeCookies(...groups: string[][]) {
  const map = new Map<string, string>();
  for (const item of groups.flat()) {
    const first = String(item || "").split(";")[0], index = first.indexOf("=");
    if (index <= 0) continue;
    const name = first.slice(0, index).trim(), value = first.slice(index + 1).trim();
    if (name && value) map.set(name, value);
  }
  return Array.from(map, ([name, value]) => name + "=" + value).join("; ");
}
async function sisregFetch(url: string, options: RequestInit = {}, timeoutMs = FETCH_TIMEOUT_MS) {
  return fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
}
function decode(buffer: ArrayBuffer) {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buffer); }
  catch { return new TextDecoder("iso-8859-1").decode(buffer); }
}
async function sha256Upper(value: string) {
  const bytes = new TextEncoder().encode(value.toLocaleUpperCase("pt-BR"));
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join("");
}
function loginFormVisible(html: string) {
  return /name=["']usuario["']/i.test(html) && /name=["']senha(?:_256)?["']/i.test(html);
}
async function loginSisreg(usuario: string, senha: string) {
  const headers = { "User-Agent": USER_AGENT, "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" };
  const warmup = await sisregFetch(SISREG_LOGIN_URL, { method: "GET", headers });
  let cookies = setCookies(warmup.headers);
  const body = new URLSearchParams();
  body.set("usuario", usuario.trim());
  body.set("senha_256", await sha256Upper(senha));
  body.set("etapa", "ACESSO");
  body.set("logout", "");
  const response = await sisregFetch(SISREG_LOGIN_URL, {
    method: "POST", redirect: "manual",
    headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded", "Origin": SISREG_BASE_URL, "Referer": SISREG_LOGIN_URL, "Cookie": mergeCookies(cookies) },
    body,
  });
  cookies = [ ...cookies, ...setCookies(response.headers) ];
  let responseText = decode(await response.arrayBuffer());
  let location = response.headers.get("location") || "";
  if (response.status >= 300 && response.status < 400 && location) {
    if (location.startsWith("http://")) location = location.replace(/^http:/i, "https:");
    else location = new URL(location, SISREG_BASE_URL).toString();
    const landing = await sisregFetch(location, { headers: { ...headers, "Cookie": mergeCookies(cookies), "Referer": SISREG_LOGIN_URL } });
    cookies = [ ...cookies, ...setCookies(landing.headers) ];
    responseText = decode(await landing.arrayBuffer());
  }
  const cookie = mergeCookies(cookies);
  if (!response.ok && !(response.status >= 300 && response.status < 400)) throw new Error("O SISREG respondeu com erro HTTP " + response.status + " durante o login.");
  if (!cookie) throw new Error("O SISREG não retornou os cookies necessários para manter a sessão.");
  if (loginFormVisible(responseText) || /usu[aá]rio.{0,30}(inv[aá]lido|incorreto)|senha.{0,30}(inv[aá]lida|incorreta)/i.test(responseText)) {
    throw new Error("O SISREG não confirmou o login. Confira usuário e senha.");
  }
  return cookie;
}
async function readCredentials(userId: string) {
  const rows = await dbRequest("sisreg_credentials?user_id=eq." + encodeURIComponent(userId) + "&select=nonce,encrypted_payload&limit=1");
  if (!Array.isArray(rows) || !rows[0]) return null;
  return await decrypt(rows[0].nonce, rows[0].encrypted_payload) as { usuario: string; senha: string };
}
async function saveSession(userId: string, cookie: string) {
  const encrypted = await encrypt({ cookie });
  const now = new Date(), expiresAt = new Date(now.getTime() + SESSION_IDLE_MS);
  await dbRequest("sisreg_sessions?on_conflict=user_id", {
    method: "POST", headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: userId, nonce: encrypted.nonce, encrypted_payload: encrypted.ciphertext, expires_at: expiresAt.toISOString(), last_activity_at: now.toISOString(), updated_at: now.toISOString() }),
  });
  cacheSession(userId, { cookie, lastActivityAt: now.getTime() });
}
async function getSession(userId: string, route: string) {
  const now = Date.now();
  const cached = sessionMemoryCache.get(userId);
  if (cached && now - cached.cachedAt <= SESSION_MEMORY_CACHE_TTL_MS &&
      now - cached.lastActivityAt <= SESSION_IDLE_MS) {
    // Atualiza a ordem LRU sem estender artificialmente a atividade no SISREG.
    cacheSession(userId, { cookie: cached.cookie, lastActivityAt: cached.lastActivityAt });
    console.info("sisreg-direct: SESSION_READ", JSON.stringify({ route, found: true, source: "memory_cache", reason: "reused" }));
    return { cookie: cached.cookie, lastActivityAt: cached.lastActivityAt };
  }
  if (cached) clearCachedSession(userId);

  const rows = await dbRequest("sisreg_sessions?user_id=eq." + encodeURIComponent(userId) + "&select=nonce,encrypted_payload,expires_at,last_activity_at&limit=1");
  if (!Array.isArray(rows) || !rows[0]) {
    console.info("sisreg-direct: SESSION_READ", JSON.stringify({ route, found: false, source: "database", reason: "row_not_found" }));
    return null;
  }
  const row = rows[0], expiry = Date.parse(row.expires_at), lastActivity = Date.parse(row.last_activity_at);
  const expiryValid = Number.isFinite(expiry) && expiry > now;
  const idleValid = Number.isFinite(lastActivity) && now - lastActivity <= SESSION_IDLE_MS;
  if (!expiryValid || !idleValid) {
    console.info("sisreg-direct: SESSION_READ", JSON.stringify({ route, found: true, source: "database", expiryValid, idleValid, reason: !expiryValid ? "expired" : "idle_timeout" }));
    return null;
  }
  let value: { cookie: string };
  try {
    value = await decrypt(row.nonce, row.encrypted_payload) as { cookie: string };
  } catch (error) {
    console.warn("sisreg-direct: SESSION_READ", JSON.stringify({ route, found: true, source: "database", expiryValid, idleValid, decrypted: false, reason: "decrypt_failed" }));
    throw error;
  }
  const hasCookie = Boolean(value.cookie);
  if (hasCookie) cacheSession(userId, { cookie: value.cookie, lastActivityAt: lastActivity });
  console.info("sisreg-direct: SESSION_READ", JSON.stringify({ route, found: true, source: "database", expiryValid, idleValid, decrypted: true, hasCookie, reason: hasCookie ? "recovered" : "empty_cookie" }));
  return hasCookie ? { cookie: value.cookie, lastActivityAt: lastActivity } : null;
}
async function persistSessionAfterSearch(userId: string, cookie: string, previous: { cookie: string; lastActivityAt: number } | null) {
  const started = performance.now();
  const now = new Date(), expiresAt = new Date(now.getTime() + SESSION_IDLE_MS);
  if (previous && previous.cookie === cookie) {
    if (now.getTime() - previous.lastActivityAt < SESSION_REFRESH_INTERVAL_MS) {
      cacheSession(userId, { cookie, lastActivityAt: previous.lastActivityAt });
      return { totalMs: Math.round(performance.now() - started), encryptionMs: 0, databaseMs: 0, persisted: false, reason: "sessao_inalterada" };
    }
    const databaseStarted = performance.now();
    await dbRequest("sisreg_sessions?user_id=eq." + encodeURIComponent(userId), {
      method: "PATCH", headers: { "Prefer": "return=minimal" },
      body: JSON.stringify({ expires_at: expiresAt.toISOString(), last_activity_at: now.toISOString(), updated_at: now.toISOString() }),
    });
    cacheSession(userId, { cookie, lastActivityAt: now.getTime() });
    return { totalMs: Math.round(performance.now() - started), encryptionMs: 0, databaseMs: Math.round(performance.now() - databaseStarted), persisted: true, reason: "renovacao_periodica" };
  }
  const encryptionStarted = performance.now();
  const encrypted = await encrypt({ cookie });
  const encryptionMs = Math.round(performance.now() - encryptionStarted);
  const databaseStarted = performance.now();
  await dbRequest("sisreg_sessions?on_conflict=user_id", {
    method: "POST", headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ user_id: userId, nonce: encrypted.nonce, encrypted_payload: encrypted.ciphertext, expires_at: expiresAt.toISOString(), last_activity_at: now.toISOString(), updated_at: now.toISOString() }),
  });
  cacheSession(userId, { cookie, lastActivityAt: now.getTime() });
  return { totalMs: Math.round(performance.now() - started), encryptionMs, databaseMs: Math.round(performance.now() - databaseStarted), persisted: true, reason: previous ? "cookie_alterado" : "nova_sessao" };
}
function decodeEntities(value: string) {
  const named: Record<string, string> = {
    amp: "&", quot: '"', apos: "'", nbsp: " ", lt: "<", gt: ">",
    aacute: "á", acirc: "â", atilde: "ã", agrave: "à", auml: "ä",
    eacute: "é", ecirc: "ê", egrave: "è", euml: "ë",
    iacute: "í", icirc: "î", igrave: "ì", iuml: "ï",
    oacute: "ó", ocirc: "ô", otilde: "õ", ograve: "ò", ouml: "ö",
    uacute: "ú", ucirc: "û", ugrave: "ù", uuml: "ü",
    ccedil: "ç", yacute: "ý", ordm: "º", ordf: "ª",
    ndash: "–", mdash: "—", bull: "•", hellip: "…",
  };
  let decoded = value;
  for (let pass = 0; pass < 3; pass++) {
    const next = decoded.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (entity, code) => {
      if (code[0] === "#") {
        const hex = code[1]?.toLowerCase() === "x";
        const point = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
        try { return Number.isFinite(point) && point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity; }
        catch { return entity; }
      }
      return named[code.toLowerCase()] ?? entity;
    });
    if (next === decoded) break;
    decoded = next;
  }
  return decoded;
}
function stripHtml(value: string) {
  return decodeEntities(value.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
}
function normalizeLabel(value: string) {
  return decodeEntities(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]+/g, " ").trim();
}
function htmlAttributes(source: string) {
  const attrs: Record<string, string> = {};
  const re = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) attrs[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
  return attrs;
}
// Replica a captura estruturada do content.js: campos, tabelas e texto da tela CADWEB.
function extractCadwebJson(html: string) {
  const campos: Array<{ campo: string; valor: string }> = [];
  const labelsByFor = new Map<string, string>();
  const labelRe = /<label\b([^>]*)>([\s\S]*?)<\/label>/gi;
  let labelMatch: RegExpExecArray | null;
  while ((labelMatch = labelRe.exec(html)) !== null) {
    const attrs = htmlAttributes(labelMatch[1]);
    const label = stripHtml(labelMatch[2]);
    if (attrs.for && label) labelsByFor.set(attrs.for, label);
  }
  const inputRe = /<(input|select|textarea)\b([^>]*)>(?:([\s\S]*?)<\/\1\s*>)?/gi;
  let inputMatch: RegExpExecArray | null;
  while ((inputMatch = inputRe.exec(html)) !== null) {
    const tag = inputMatch[1].toLowerCase(), attrs = htmlAttributes(inputMatch[2]);
    const type = (attrs.type || "text").toLowerCase();
    if (type === "password" || type === "hidden") continue;
    let rotulo = (attrs.id && labelsByFor.get(attrs.id)) || attrs.name || attrs.id || attrs["aria-label"] || "";
    let valor = attrs.value || "";
    if (tag === "textarea") valor = stripHtml(inputMatch[3] || "");
    if (tag === "select") {
      const optionsHtml = inputMatch[3] || "";
      const options = [...optionsHtml.matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option\s*>/gi)];
      const selected = options.find((option) => /\bselected(?:\s|=|>)/i.test(option[1]));
      const firstEnabled = options.find((option) => !/\bdisabled(?:\s|=|>)/i.test(option[1]));
      const chosen = selected || firstEnabled;
      if (chosen) valor = stripHtml(chosen[2]);
    }
    if (rotulo || valor) campos.push({ campo: rotulo, valor: decodeEntities(valor).trim() });
  }
  const tabelas: string[][][] = [];
  const tableRe = /<table\b[^>]*>([\s\S]*?)<\/table\s*>/gi;
  let tableMatch: RegExpExecArray | null;
  while ((tableMatch = tableRe.exec(html)) !== null) {
    const linhas: string[][] = [];
    const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRe.exec(tableMatch[1])) !== null) {
      const celulas: string[] = [];
      const cellRe = /<(?:th|td)\b[^>]*>([\s\S]*?)<\/(?:th|td)\s*>/gi;
      let cellMatch: RegExpExecArray | null;
      while ((cellMatch = cellRe.exec(rowMatch[1])) !== null) celulas.push(stripHtml(cellMatch[1]));
      if (celulas.some(Boolean)) linhas.push(celulas);
    }
    if (linhas.length) tabelas.push(linhas);
  }
  const titulo = stripHtml((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [,""])[1]);
  const texto = decodeEntities(html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<br\s*\/?\s*>/gi, "\n")
    .replace(/<\/(?:tr|p|div|li|h[1-6])\s*>/gi, "\n")
    .replace(/<[^>]+>/g, " "))
    .split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
  return { titulo, campos, tabelas, texto };
}
function safeCadwebDiagnostics(html: string, url: string, status: number | null = null, contentType = "") {
  const title = stripHtml((html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i) || [,""])[1]).slice(0, 120);
  const inputNames: string[] = [];
  const inputRe = /<(input|select|textarea)\b([^>]*)>/gi;
  let m: RegExpExecArray | null;
  while ((m = inputRe.exec(html)) !== null) {
    const a = htmlAttributes(m[2]);
    if (a.name) inputNames.push(a.name.slice(0, 80));
  }
  const labels: string[] = [];
  const labelRe = /<label\b[^>]*>([\s\S]*?)<\/label>/gi;
  while ((m = labelRe.exec(html)) !== null) {
    const label = stripHtml(m[1]).slice(0, 80);
    if (label) labels.push(label);
  }
  const forms: string[] = [];
  const formRe = /<form\b([^>]*)>/gi;
  while ((m = formRe.exec(html)) !== null) {
    const a = htmlAttributes(m[1]);
    forms.push((a.method || "get").toUpperCase() + " " + (a.action || "(mesma página)").slice(0, 120));
  }
  const frames: string[] = [];
  const frameRe = /<(?:iframe|frame)\b([^>]*)>/gi;
  while ((m = frameRe.exec(html)) !== null) {
    const src = htmlAttributes(m[1]).src;
    if (src) { try { frames.push(new URL(src, url).pathname); } catch {} }
  }
  let path = "";
  try { path = new URL(url).pathname; } catch {}
  return {
    path, status, contentType, htmlLength: html.length, title,
    inputNames: [...new Set(inputNames)].slice(0, 40),
    labels: [...new Set(labels)].slice(0, 40),
    forms: forms.slice(0, 15), frames: frames.slice(0, 20),
    hasCadwebTitle: /CONSULTA AO CADASTRO DE PACIENTES SUS/i.test(title),
    hasCnsInput: /name=["']nu_cns["']/i.test(html),
    hasNameWord: /\bnome\b/i.test(stripHtml(html)),
    hasPatientTable: /<table\b/i.test(html),
  };
}
function extractPatient(html: string, requested: string) {
  const dados = extractCadwebJson(html);
  const pares: Array<{ label: string; value: string }> = [];
  for (const item of dados.campos) {
    if (item.campo && item.valor) pares.push({ label: normalizeLabel(item.campo), value: item.valor });
  }
  const rotulosConhecidos = new Set([
    "nome", "nome completo", "nome do paciente", "nome social", "apelido",
    "nome da mae", "nome do pai", "mae", "pai", "filiacao materna",
    "data de nascimento", "nascimento", "dt nascimento", "sexo", "raca",
    "cpf", "numero cpf", "cns", "cartao sus", "cartao nacional de saude",
    "numero cns", "tipo sanguineo", "nacionalidade", "municipio de nascimento",
    "tipo logradouro", "logradouro", "complemento", "numero", "bairro", "cep",
    "pais de residencia", "municipio de residencia", "email", "e mail",
    "ddd", "telefone", "tipo telefone", "celular", "telefone celular", "logradouro", "endereco", "complemento", "municipio", "municipio de residencia", "numero",
  ]);
  for (const tabela of dados.tabelas) {
    for (let r = 0; r < tabela.length; r++) {
      const linha = tabela[r];
      const proxima = tabela[r + 1] || [];
      for (let c = 0; c < linha.length; c++) {
        const rotulo = normalizeLabel(linha[c]).replace(/:$/, "").trim();
        // No CADWEB, rótulos e valores ficam em linhas alternadas. Quando
        // reconhecemos um rótulo, a célula correspondente da próxima linha
        // tem prioridade. Não associar o rótulo à próxima coluna da mesma linha:
        // em campos lado a lado isso confundia "Nome" com "Nome Social" e
        // "Data de Nascimento" com "Tipo Sanguíneo".
        if (rotulosConhecidos.has(rotulo) && proxima[c]) {
          const valor = proxima[c].trim();
          if (valor && !rotulosConhecidos.has(normalizeLabel(valor).replace(/:$/, ""))) {
            pares.push({ label: rotulo, value: valor });
          }
          continue;
        }
        if (c + 1 < linha.length && linha[c + 1]) {
          pares.push({ label: rotulo, value: linha[c + 1] });
        }
      }
    }
  }
  const aliases: Record<string, string[]> = {
    nome: ["nome", "nome completo", "nome do paciente", "paciente"],
    nascimento: ["data de nascimento", "nascimento", "dt nascimento"],
    cpf: ["cpf", "numero cpf"],
    cns: ["cns", "cartao sus", "cartao nacional de saude", "numero cns"],
    mae: ["nome da mae", "mae", "filiacao materna"],
    telefone: ["telefone", "telefone celular", "celular"],
    ddd: ["ddd"],
    endereco: ["logradouro", "endereco", "tipo logradouro"],
    complemento: ["complemento"],
    numero: ["numero"],
    bairro: ["bairro"],
    municipio: ["municipio de residencia", "municipio"],
    cep: ["cep"],
  };
  const pick = (key: string) => {
    const names = aliases[key];
    for (const alias of names) {
      const found = pares.find((p) => p.label === alias ||
        (key !== "nome" && p.label.startsWith(alias + " ")));
      if (found?.value) return found.value.trim();
    }
    const lines = dados.texto.split(/\n+/).map((v) => v.trim()).filter(Boolean);
    for (let i = 0; i < lines.length; i++) {
      const line = normalizeLabel(lines[i]).replace(/:$/, "");
      const matches = names.some((alias) => line === alias ||
        (key !== "nome" && line.startsWith(alias + " ")));
      if (matches) {
        const inline = lines[i].split(/[:：]/).slice(1).join(":").trim();
        if (inline) return inline;
        if (lines[i + 1]) return lines[i + 1].trim();
      }
    }
    return "";
  };
  const nome = pick("nome");
  const textNorm = normalizeLabel(dados.texto);
  if (!nome) {
    if (/nenhum registro|nao encontrado|sem resultado/.test(textNorm)) throw new Error("Nenhum cadastro foi localizado no SISREG para o identificador informado.");
    throw new Error("O SISREG respondeu, mas a captura estruturada da tela CADWEB não encontrou o campo Nome. A resposta foi preservada para diagnóstico sem expor dados do paciente.");
  }
  const digitos = (value: string) => value.replace(/\D/g, "");
  const pickAll = (key: string) => {
    const names = aliases[key];
    const values = pares.filter((p) => names.some((alias) =>
      p.label === alias || (key !== "nome" && p.label.startsWith(alias + " "))
    )).map((p) => p.value.trim()).filter(Boolean);
    return values;
  };
  // A listagem de telefones do CADWEB usa três colunas: Tipo Telefone,
  // DDD e Número. Capturamos a linha mais recente (última linha válida),
  // sem confundir o número telefônico com o número do endereço.
  let telefoneTabela = "";
  for (const tabela of dados.tabelas) {
    for (let r = 0; r < tabela.length; r++) {
      const cabecalho = tabela[r].map((cell) => normalizeLabel(cell));
      const idxTipo = cabecalho.findIndex((v) => v === "tipo telefone" || v === "tipo de telefone");
      const idxDdd = cabecalho.findIndex((v) => v === "ddd");
      const idxNumero = cabecalho.findIndex((v) => v === "numero" || v === "numero telefone");
      if (idxTipo < 0 || idxDdd < 0 || idxNumero < 0) continue;
      for (let row = r + 1; row < tabela.length; row++) {
        const dddLinha = digitos(tabela[row][idxDdd] || "");
        const numeroLinha = digitos(tabela[row][idxNumero] || "");
        if (!numeroLinha) continue;
        const dddFinal = dddLinha || (numeroLinha.length >= 10 ? numeroLinha.slice(0, 2) : "");
        const numeroLocal = dddLinha && numeroLinha.startsWith(dddLinha)
          ? numeroLinha.slice(dddLinha.length)
          : numeroLinha;
        let numeroFormatado = numeroLocal;
        if (numeroLocal.length === 9) numeroFormatado = numeroLocal.slice(0, 5) + "-" + numeroLocal.slice(5);
        else if (numeroLocal.length === 8) numeroFormatado = numeroLocal.slice(0, 4) + "-" + numeroLocal.slice(4);
        telefoneTabela = dddFinal ? "(" + dddFinal + ") " + numeroFormatado : numeroFormatado;
      }
    }
  }
  // Mantém compatibilidade com páginas CADWEB que exibem telefone fora da tabela.
  const telefones = pickAll("telefone");
  const ddds = pickAll("ddd");
  const ultimoTelefone = telefones.length ? telefones[telefones.length - 1] : "";
  const ultimoDdd = ddds.length ? ddds[ddds.length - 1] : "";
  const telefoneFinal = digitos(ultimoTelefone);
  const telefoneAlternativo = telefoneFinal
    ? (ultimoDdd && !telefoneFinal.startsWith(digitos(ultimoDdd)) ? digitos(ultimoDdd) + telefoneFinal : telefoneFinal)
    : "";
  const telefone = telefoneTabela || telefoneAlternativo;
  const logradouro = pick("endereco");
  const complemento = pick("complemento");
  const enderecoCompleto = logradouro
    ? (complemento && !normalizeLabel(logradouro).includes(normalizeLabel(complemento))
      ? logradouro.trim() + " (" + complemento.trim() + ")"
      : logradouro.trim())
    : "";
  // Evita que um telefone capturado por engano como "Número" seja gravado
  // no número residencial. Número de imóvel não deve ser um telefone longo.
  const numeroBruto = pick("numero");
  const numeroEndereco = digitos(numeroBruto).length > 6 ? "" : numeroBruto;
  return {
    nome,
    nascimento: pick("nascimento"),
    cpf: digitos(pick("cpf")).match(/\d{11}/)?.[0] || (requested.length === 11 ? requested : ""),
    cns: digitos(pick("cns")).match(/\d{15}/)?.[0] || (requested.length === 15 ? requested : ""),
    mae: pick("mae"),
    telefone,
    endereco: enderecoCompleto,
    numero: numeroEndereco,
    bairro: pick("bairro"),
    municipio: pick("municipio"),
    cep: digitos(pick("cep")),
    campos: pares.reduce((acc, item) => { if (item.label && item.value) acc[item.label] = item.value; return acc; }, {} as Record<string, string>),
    identificadorConsultado: requested,
  };
}
type SisregPage = { url: string; html: string };

function extractPageReferences(html: string, baseUrl: string) {
  const refs: Array<{ url: string; priority: number }> = [];
  const add = (raw: string, priority: number) => {
    if (!raw || /^(javascript:|#|mailto:)/i.test(raw.trim())) return;
    try {
      const url = new URL(decodeEntities(raw.trim()), baseUrl);
      if (url.hostname !== new URL(SISREG_BASE_URL).hostname) return;
      refs.push({ url: url.toString(), priority });
    } catch {}
  };
  const frameRe = /<(?:iframe|frame)\b([^>]*)>/gi;
  let match: RegExpExecArray | null;
  while ((match = frameRe.exec(html)) !== null) {
    const src = htmlAttributes(match[1]).src;
    if (src) add(src, 0);
  }
  const linkRe = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
  while ((match = linkRe.exec(html)) !== null) {
    const attrs = htmlAttributes(match[1]);
    const label = normalizeLabel(stripHtml(match[2]) + " " + (attrs.title || "") + " " + (attrs.alt || "") + " " + (attrs.onclick || ""));
    if (/\bcns\b/.test(label) || /cns/i.test(attrs.href || "")) add(attrs.href || "", 1);
  }
  return refs.sort((a, b) => a.priority - b.priority);
}

async function findCadwebPage(startUrl: string, cookie: string, headers: Record<string, string>) {
  const queue = [startUrl];
  const visited = new Set<string>();
  const pages: SisregPage[] = [];
  while (queue.length && visited.size < 30) {
    const url = queue.shift()!;
    if (visited.has(url)) continue;
    visited.add(url);
    let response: Response;
    // A URL inicial é a rota principal; páginas descobertas durante a varredura
    // recebem timeout menor para impedir que um frame secundário trave a consulta.
    try {
      response = await sisregFetch(url, { headers: { ...headers, "Cookie": cookie } },
        visited.size === 1 ? FETCH_TIMEOUT_MS : 8000);
    } catch { continue; }
    let html: string;
    try { html = decode(await response.arrayBuffer()); }
    catch { continue; }
    if (loginFormVisible(html) || response.status === 401 || response.status === 403) {
      throw new Error("SESSION_EXPIRED");
    }
    if (!response.ok) continue;
    pages.push({ url: response.url || url, html });
    if (/<input\b[^>]*\bname\s*=\s*["']nu_cns["']/i.test(html)) {
      return { page: pages[pages.length - 1], pages, cookies: setCookies(response.headers) };
    }
    for (const ref of extractPageReferences(html, response.url || url)) {
      if (!visited.has(ref.url) && !queue.includes(ref.url)) queue.push(ref.url);
    }
  }
  return { page: null as SisregPage | null, pages, cookies: [] as string[] };
}

async function searchSisreg(identifier: string, cookie: string) {
  const started = performance.now();
  const headers = {
    "User-Agent": USER_AGENT,
    "Accept": "text/html,application/xhtml+xml,*/*",
    "Cookie": cookie,
    "Referer": SISREG_LOGIN_URL,
  };

  // Primeiro reproduzimos diretamente o clique no link CNS da tela inicial:
  // GET /cgi-bin/cadweb50?standalone=1, mantendo os cookies da sessão.
  // Se o SISREG depender da navegação pelo menu/frame, usamos a página inicial como fallback.
  const etapasMs: Record<string, number> = {};
  let etapaInicio = performance.now();
  let navigation = await findCadwebPage(SISREG_CADWEB_URL, cookie, {
    ...headers,
    "Referer": SISREG_LOGIN_URL,
  });
  etapasMs.abrirCadwebMs = Math.round(performance.now() - etapaInicio);
  if (!navigation.page) {
    etapaInicio = performance.now();
    const fromIndex = await findCadwebPage(SISREG_LOGIN_URL, cookie, headers);
    etapasMs.fallbackMenuMs = Math.round(performance.now() - etapaInicio);
    navigation = {
      page: fromIndex.page,
      pages: [...navigation.pages, ...fromIndex.pages],
      cookies: [...navigation.cookies, ...fromIndex.cookies],
    };
  }
  if (!navigation.page) {
    const hasCadwebTitle = navigation.pages.some((p) => /CONSULTA AO CADASTRO DE PACIENTES SUS/i.test(stripHtml(p.html)));
    throw new Error(hasCadwebTitle
      ? "O SISREG abriu a área CADWEB, mas o campo de pesquisa não foi localizado nas páginas e frames consultados."
      : "O SISREG autenticou, mas a opção CNS e o formulário de pesquisa não foram encontrados nas páginas e frames disponíveis.");
  }

  const page = navigation.page;
  const formMatch = page.html.match(/<form\b([^>]*)>([\s\S]*?)<\/form>/i);
  if (!formMatch) throw new Error("A página do SISREG contém o campo CNS, mas não apresentou o formulário correspondente.");
  const attrs = htmlAttributes(formMatch[1]), formInner = formMatch[2];
  let action = attrs.action ? new URL(attrs.action, page.url).toString() : page.url;
  if (action.startsWith("http://")) action = action.replace(/^http:/i, "https:");

  // pesquisarPaciente() define etapa=DETALHAR e chama frm.submit().
  // Como o botão é type=button, ele não integra os parâmetros enviados.
  // Reproduzimos os controles bem-sucedidos do formulário, como o navegador.
  const params = new URLSearchParams();
  const addControl = (name: string, value: string) => {
    if (name) params.append(name, value);
  };
  const inputRegex = /<input\b([^>]*)>/gi;
  let input: RegExpExecArray | null;
  while ((input = inputRegex.exec(formInner)) !== null) {
    const a = htmlAttributes(input[1]);
    if (!a.name || a.disabled) continue;
    const type = (a.type || "text").toLowerCase();
    if (["button", "submit", "reset", "file", "image"].includes(type)) continue;
    if ((type === "checkbox" || type === "radio") && !/\bchecked\b/i.test(input[1])) continue;
    addControl(a.name, a.value || "");
  }
  const textareaRegex = /<textarea\b([^>]*)>([\s\S]*?)<\/textarea\s*>/gi;
  let textarea: RegExpExecArray | null;
  while ((textarea = textareaRegex.exec(formInner)) !== null) {
    const a = htmlAttributes(textarea[1]);
    if (a.name && !a.disabled) addControl(a.name, decodeEntities(textarea[2].replace(/<[^>]*>/g, "")));
  }
  const selectRegex = /<select\b([^>]*)>([\s\S]*?)<\/select\s*>/gi;
  let select: RegExpExecArray | null;
  while ((select = selectRegex.exec(formInner)) !== null) {
    const a = htmlAttributes(select[1]);
    if (!a.name || a.disabled) continue;
    const options = [...select[2].matchAll(/<option\b([^>]*)>([\s\S]*?)<\/option\s*>/gi)];
    const chosen = options.filter((o) => /\bselected\b/i.test(o[1]));
    const values = chosen.length ? chosen : options.slice(0, 1);
    for (const option of values) {
      const oa = htmlAttributes(option[1]);
      addControl(a.name, oa.value ?? stripHtml(option[2]));
    }
  }
  params.set("nu_cns", identifier);
  params.set("etapa", "DETALHAR");

  etapaInicio = performance.now();
  const result = await sisregFetch(action, {
    method: "POST",
    headers: {
      ...headers,
      "Content-Type": "application/x-www-form-urlencoded",
      "Origin": SISREG_BASE_URL,
      "Referer": page.url,
    },
    body: params,
  });
  const resultHtml = decode(await result.arrayBuffer());
  etapasMs.pesquisaHttpMs = Math.round(performance.now() - etapaInicio);
  if (loginFormVisible(resultHtml) || result.status === 401 || result.status === 403) throw new Error("SESSION_EXPIRED");
  if (!result.ok) throw new Error("A pesquisa SISREG respondeu com erro HTTP " + result.status + ".");

  // A resposta do POST costuma conter o cadastro completo. Tentamos extrair
  // diretamente e só percorremos frames quando ela não contém os dados.
  const paginaResposta = { url: result.url || action, html: resultHtml };
  let paciente: Record<string, unknown> | null = null;
  let resultTree: Awaited<ReturnType<typeof findCadwebPage>> | null = null;
  let candidatePages: SisregPage[] = [paginaResposta];
  let erroExtracaoDireta: unknown = null;
  etapaInicio = performance.now();
  try {
    paciente = extractPatient(resultHtml, identifier);
  } catch (error) {
    erroExtracaoDireta = error;
  }
  etapasMs.extracaoRespostaDiretaMs = Math.round(performance.now() - etapaInicio);

  if (!paciente) {
    etapaInicio = performance.now();
    resultTree = await findCadwebPage(result.url || action, mergeCookies([cookie], setCookies(result.headers)), headers);
    etapasMs.buscaFramesMs = Math.round(performance.now() - etapaInicio);
    candidatePages = [paginaResposta, ...resultTree.pages];
    const errorPage = candidatePages.find((p) => {
      try { return new URL(p.url).pathname.toLowerCase().endsWith("/sisreg_erro"); }
      catch { return false; }
    });
    if (errorPage) {
      console.error("sisreg-direct: SISREG_ERROR_PAGE_DIAGNOSTICS", JSON.stringify({
        resultStatus: result.status,
        resultContentType: result.headers.get("content-type") || "",
        resultUrlPath: (() => { try { return new URL(result.url || action).pathname; } catch { return ""; } })(),
        candidates: candidatePages.map((p) => safeCadwebDiagnostics(p.html, p.url)).slice(0, 8),
      }));
      throw new Error("SISREG_NAVIGATION_ERROR");
    }
    const resultPage = candidatePages.find((p) => /CONSULTA AO CADASTRO DE PACIENTES SUS/i.test(stripHtml(p.html))) ||
      candidatePages.find((p) => /nome\s*(?:do\s*)?paciente|data de nascimento|cart[aã]o nacional de sa[uú]de/i.test(stripHtml(p.html))) ||
      candidatePages[0];

    etapaInicio = performance.now();
    try {
      paciente = extractPatient(resultPage.html, identifier);
    } catch (error) {
      // Diagnóstico estrutural sem registrar HTML ou dados pessoais.
      const diagnostics = candidatePages.map((p) => safeCadwebDiagnostics(p.html, p.url));
      console.error("sisreg-direct: CADWEB_STRUCTURE_DIAGNOSTICS", JSON.stringify({
        resultStatus: result.status,
        resultContentType: result.headers.get("content-type") || "",
        resultUrlPath: (() => { try { return new URL(result.url || action).pathname; } catch { return ""; } })(),
        candidateCount: candidatePages.length,
        candidates: diagnostics.slice(0, 12),
        error: error instanceof Error ? error.message : (erroExtracaoDireta instanceof Error ? erroExtracaoDireta.message : "Falha de extração"),
      }));
      throw error;
    }
    etapasMs.extracaoFrameMs = Math.round(performance.now() - etapaInicio);
  }

  const elapsedMs = Math.round(performance.now() - started);
  console.info("sisreg-direct: SEARCH_TIMINGS", JSON.stringify({
    ...etapasMs,
    paginasNavegacaoInicial: navigation.pages.length,
    paginasFramesResultado: resultTree?.pages.length || 0,
    extracaoDireta: !resultTree,
    totalMs: elapsedMs,
  }));
  return {
    paciente,
    cookie: mergeCookies([cookie], navigation.cookies, setCookies(result.headers), resultTree?.cookies || []),
    elapsedMs,
    etapasMs,
    paginasFramesResultado: resultTree?.pages.length || 0,
  };
}
async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = await req.json();
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return value as Record<string, unknown>;
  } catch {
    return null;
  }
}

async function handle(req: Request) {
  const headers = corsHeaders(req);
  const origin = req.headers.get("Origin") || "";
  if (origin && !isAllowedOrigin(origin)) return json(req, { error: "Origem não autorizada." }, 403);
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json(req, { error: "Método não permitido." }, 405);
  const auth = await authenticate(req);
  if (!auth) return json(req, { error: "Sessão CPAM inválida ou usuário inativo." }, 401);
  const userId = auth.userId, action = new URL(req.url).pathname.split("/").filter(Boolean).at(-1) || "";
  try {
    if (action === "status") {
      const statusStarted = performance.now();
      const statusBody = await readJsonObject(req) || {};
      const verifyRemote = statusBody.verificarRemoto === true;
      const [credentialRead, sessionRead] = await Promise.all([
        readCredentials(userId),
        getSession(userId, "status"),
      ]);
      const credentials = credentialRead;
      const storedSession = sessionRead;
      if (!credentials) return json(req, { configured: false, connected: false });

      // Na abertura da tela, prioriza uma verificação rápida da sessão armazenada.
      // A validade remota será confirmada pela própria pesquisa CADWEB, evitando
      // navegar duas vezes no mesmo serviço e disputar a sessão em paralelo.
      if (!verifyRemote && storedSession?.cookie) {
        console.info("sisreg-direct: STATUS_SESSION_READY", JSON.stringify({
          sessionAvailable: true,
          remoteValidationDeferred: true,
          totalMs: Math.round(performance.now() - statusStarted),
        }));
        return json(req, {
          configured: true,
          connected: true,
          sessionReused: true,
          remoteValidationDeferred: true,
        });
      }

      // Se ainda não há sessão salva, faz o login uma vez e guarda o cookie.
      // A pesquisa seguinte reaproveita essa sessão e valida o CADWEB.
      if (!verifyRemote && !storedSession?.cookie) {
        const loginStarted = performance.now();
        const cookie = await loginSisreg(credentials.usuario, credentials.senha);
        const loginMs = Math.round(performance.now() - loginStarted);
        const saveStarted = performance.now();
        await saveSession(userId, cookie);
        console.info("sisreg-direct: STATUS_SESSION_READY", JSON.stringify({
          sessionAvailable: true,
          remoteValidationDeferred: true,
          loginMs,
          saveMs: Math.round(performance.now() - saveStarted),
          totalMs: Math.round(performance.now() - statusStarted),
        }));
        return json(req, {
          configured: true,
          connected: true,
          sessionReused: false,
          reconnected: true,
          remoteValidationDeferred: true,
        });
      }

      // Verificação remota explícita (botão manual): mantém a validação completa.
      const headers = {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,*/*",
        "Referer": SISREG_LOGIN_URL,
      };
      const validarCookie = async (candidate: string) => {
        let navigation = await findCadwebPage(SISREG_CADWEB_URL, candidate, headers);
        if (!navigation.page) {
          const fromIndex = await findCadwebPage(SISREG_LOGIN_URL, candidate, headers);
          navigation = {
            page: fromIndex.page,
            pages: [...navigation.pages, ...fromIndex.pages],
            cookies: [...navigation.cookies, ...fromIndex.cookies],
          };
        }
        return navigation.page
          ? mergeCookies([candidate], navigation.cookies)
          : null;
      };

      let cookie = storedSession?.cookie || null;
      if (cookie) {
        try {
          const validCookie = await validarCookie(cookie);
          if (validCookie) {
            await persistSessionAfterSearch(userId, validCookie, storedSession);
            console.info("sisreg-direct: STATUS_REMOTE_VALID", JSON.stringify({
              sessionReused: true,
              totalMs: Math.round(performance.now() - statusStarted),
            }));
            return json(req, { configured: true, connected: true, sessionReused: true, remoteValidated: true });
          }
        } catch (error) {
          if (!(error instanceof Error) || error.message !== "SESSION_EXPIRED") throw error;
        }
      }

      cookie = await loginSisreg(credentials.usuario, credentials.senha);
      const validCookie = await validarCookie(cookie);
      if (!validCookie) {
        throw new Error("O login foi aceito, mas não foi possível validar o acesso à consulta CADWEB do SISREG.");
      }
      await saveSession(userId, validCookie);
      console.info("sisreg-direct: STATUS_REMOTE_RECONNECTED", JSON.stringify({
        totalMs: Math.round(performance.now() - statusStarted),
      }));
      return json(req, { configured: true, connected: true, sessionReused: false, reconnected: true, remoteValidated: true });
    }
    if (action === "configure") {
      const body = await readJsonObject(req);
      if (!body) return json(req, { error: "JSON inválido no corpo da requisição." }, 400);
      const usuario = String(body.usuario || "").trim(), senha = String(body.senha || "");
      if (!usuario || !senha || usuario.length > 200 || senha.length > 500) return json(req, { error: "Informe usuário e senha SISREG válidos." }, 400);
      const cookie = await loginSisreg(usuario, senha);
      const encrypted = await encrypt({ usuario, senha }), now = new Date().toISOString();
      await dbRequest("sisreg_credentials?on_conflict=user_id", {
        method: "POST", headers: { "Prefer": "resolution=merge-duplicates,return=minimal" },
        body: JSON.stringify({ user_id: userId, nonce: encrypted.nonce, encrypted_payload: encrypted.ciphertext, updated_at: now, last_validated_at: now, last_validation_ok: true }),
      });
      await saveSession(userId, cookie);
      return json(req, { ok: true, configured: true, connected: true });
    }
    if (action === "search") {
      const requestStarted = performance.now();
      const etapasAcessoMs: Record<string, number> = {};
      const body = await readJsonObject(req);
      if (!body) return json(req, { error: "JSON inválido no corpo da requisição." }, 400);
      const identifier = String(body.identificador || "").replace(/\D/g, "");
      const tipo = String(body.tipo || "");
      if ((tipo === "cns" && identifier.length !== 15) || (tipo === "cpf" && identifier.length !== 11) || !["cns", "cpf"].includes(tipo)) {
        return json(req, { error: tipo === "cns" ? "Informe um CNS com 15 números." : "Informe um CPF com 11 números." }, 400);
      }
      const sessionStarted = performance.now();
      let storedSession = await getSession(userId, "search");
      etapasAcessoMs.recuperarSessaoMs = Math.round(performance.now() - sessionStarted);

      // Credenciais são consultadas sob demanda: quando a sessão armazenada
      // funciona, evitamos uma leitura/descriptografia adicional no banco.
      let credentials: { usuario: string; senha: string } | null = null;
      let credentialReadMs = 0;
      let credentialsLoaded = false;
      const loadCredentials = async () => {
        if (!credentialsLoaded) {
          const started = performance.now();
          credentials = await readCredentials(userId);
          credentialReadMs = Math.round(performance.now() - started);
          credentialsLoaded = true;
          etapasAcessoMs.carregarCredenciaisMs = credentialReadMs;
        }
        return credentials;
      };

      let cookie = storedSession?.cookie || null, reused = Boolean(cookie);
      console.info("sisreg-direct: SEARCH_SESSION_DECISION", JSON.stringify({ hasStoredSession: Boolean(storedSession), hasCookie: Boolean(cookie), reused }));
      let etapaAcessoInicio = 0;
      let tempoLoginMs = 0;
      if (!cookie) {
        const loaded = await loadCredentials();
        if (!loaded) return json(req, { error: "Configure seu acesso SISREG antes de consultar pacientes." }, 409);
        etapaAcessoInicio = performance.now();
        cookie = await loginSisreg(loaded.usuario, loaded.senha);
        tempoLoginMs += Math.round(performance.now() - etapaAcessoInicio);
      }
      let result;
      try {
        result = await searchSisreg(identifier, cookie);
      } catch (error) {
        const recoverable = error instanceof Error &&
          (error.message === "SESSION_EXPIRED" || error.message === "SISREG_NAVIGATION_ERROR");
        if (!recoverable) throw error;
        console.warn("sisreg-direct: SEARCH_SESSION_RETRY", JSON.stringify({ reason: error.message, reusedBeforeRetry: reused }));
        clearCachedSession(userId);
        // Se o SISREG devolveu a página interna de erro, renova a autenticação
        // e repete a consulta uma única vez. Não tenta interpretar essa página como paciente.
        const loaded = await loadCredentials();
        if (!loaded) return json(req, { error: "Configure seu acesso SISREG antes de consultar pacientes." }, 409);
        etapaAcessoInicio = performance.now();
        cookie = await loginSisreg(loaded.usuario, loaded.senha);
        tempoLoginMs += Math.round(performance.now() - etapaAcessoInicio);
        reused = false;
        storedSession = null;
        try {
          result = await searchSisreg(identifier, cookie);
        } catch (retryError) {
          if (retryError instanceof Error && retryError.message === "SISREG_NAVIGATION_ERROR") {
            throw new Error("O SISREG apresentou uma falha interna ao abrir o CADWEB. A sessão foi renovada e a consulta foi repetida uma vez, mas o próprio SISREG continuou retornando a página de erro. Tente novamente em instantes.");
          }
          throw retryError;
        }
      }
      console.info("sisreg-direct: SEARCH_SESSION_RESULT", JSON.stringify({ reused, loginMs: tempoLoginMs, cadwebMs: result.elapsedMs }));
      etapasAcessoMs.loginSISREGMs = tempoLoginMs;
      etapaAcessoInicio = performance.now();
      const persistenciaSessao = await persistSessionAfterSearch(userId, result.cookie, reused ? storedSession : null);
      etapasAcessoMs.salvarSessaoMs = persistenciaSessao.totalMs;
      etapasAcessoMs.criptografarSessaoMs = persistenciaSessao.encryptionMs;
      etapasAcessoMs.gravarSessaoMs = persistenciaSessao.databaseMs;
      etapasAcessoMs.pesquisaCADWEBTotalMs = result.elapsedMs;
      etapasAcessoMs.totalBackendMs = Math.round(performance.now() - requestStarted);
      console.info("sisreg-direct: ACCESS_TIMINGS", JSON.stringify({
        ...etapasAcessoMs,
        sessaoReutilizada: reused,
        sessaoPersistida: persistenciaSessao.persisted,
        motivoPersistenciaSessao: persistenciaSessao.reason,
        paginasFramesResultado: result.paginasFramesResultado,
      }));
      return json(req, { paciente: result.paciente, sessaoReutilizada: reused, tempoConsultaMs: result.elapsedMs, tempoTotalBackendMs: etapasAcessoMs.totalBackendMs, etapasMs: { ...etapasAcessoMs, ...result.etapasMs }, paginasFramesResultado: result.paginasFramesResultado });
    }
    return json(req, { error: "Rota não encontrada." }, 404);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Falha interna na integração SISREG.";
    console.error("sisreg-direct:", message);
    return json(req, { error: message }, /não encontrado|não foi localizado/i.test(message) ? 404 : 502);
  }
}
Deno.serve(handle);