// Small SMTP sender with hand-built, RFC 5322 / RFC 2047 compliant headers (18 Dec 2026).
// Replaces denomailer, which folded a long Hindi subject badly and Gmail rejected the mail ("From header is missing").
// Port 465 = TLS from the start; any other port = plain connect + STARTTLS.

export type Conn = { read(p: Uint8Array): Promise<number | null>; write(p: Uint8Array): Promise<number>; close(): void };
export type Mail = { host: string; port: number; user: string; pass: string; fromName: string; to: string; subject: string; text: string; html: string; headers?: Record<string, string>; domain?: string };

const te = new TextEncoder(), td = new TextDecoder();

function b64(bytes: Uint8Array) { let s = ""; for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s); }
const isAscii = (s: string) => /^[\x20-\x7e]*$/.test(s);

// RFC 2047 encoded-words, each <= 75 chars, split on whole characters, folded with CRLF + space
export function encWords(s: string): string {
  if (isAscii(s)) return s;
  const parts: string[] = []; let cur = "";
  for (const ch of Array.from(s)) {
    const next = cur + ch;
    if (b64(te.encode(next)).length > 60 && cur) { parts.push(cur); cur = ch; } else cur = next;
  }
  if (cur) parts.push(cur);
  return parts.map((p) => `=?UTF-8?B?${b64(te.encode(p))}?=`).join("\r\n ");
}

function addr(a: string) { if (!/^[^\s<>@",]+@[^\s<>@",]+\.[^\s<>@",]+$/.test(a)) throw new Error("bad address"); return a; }
function nameAddr(name: string, a: string) {
  const n = (name || "").replace(/[\r\n"\\]/g, "").trim();
  if (!n) return `<${addr(a)}>`;
  return `${isAscii(n) ? `"${n}"` : encWords(n)} <${addr(a)}>`;
}
function wrap76(s: string) { return s.replace(/.{1,76}/g, "$&\r\n"); }
function rfcDate(d = new Date()) {
  const D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p = (n: number) => String(n).padStart(2, "0");
  return `${D[d.getUTCDay()]}, ${p(d.getUTCDate())} ${M[d.getUTCMonth()]} ${d.getUTCFullYear()} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())} +0000`;
}

export function buildMessage(m: Mail): string {
  const domain = m.domain || m.user.split("@")[1] || "localhost";
  const id = crypto.randomUUID();
  const bnd = "lc-" + id.replace(/-/g, "");
  const h: string[] = [
    `From: ${nameAddr(m.fromName, m.user)}`,
    `To: <${addr(m.to)}>`,
    `Subject: ${encWords(m.subject.replace(/[\r\n]+/g, " "))}`,
    `Date: ${rfcDate()}`,
    `Message-ID: <${id}@${domain}>`,
    `MIME-Version: 1.0`,
  ];
  for (const [k, v] of Object.entries(m.headers || {})) { if (/^[A-Za-z0-9-]+$/.test(k) && isAscii(v)) h.push(`${k}: ${v}`); }
  h.push(`Content-Type: multipart/alternative; boundary="${bnd}"`);
  const part = (type: string, body: string) => `--${bnd}\r\nContent-Type: ${type}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${wrap76(b64(te.encode(body)))}`;
  return h.join("\r\n") + "\r\n\r\n" + part("text/plain", m.text) + part("text/html", m.html) + `--${bnd}--\r\n`;
}

class Line {
  buf = "";
  c: Conn;
  constructor(c: Conn) { this.c = c; }
  async reply(): Promise<{ code: number; text: string }> {
    const lines: string[] = [];
    while (true) {
      let i: number;
      while ((i = this.buf.indexOf("\r\n")) < 0) {
        const p = new Uint8Array(4096); const n = await this.c.read(p);
        if (n === null) throw new Error("smtp: connection closed");
        this.buf += td.decode(p.subarray(0, n));
      }
      const l = this.buf.slice(0, i); this.buf = this.buf.slice(i + 2); lines.push(l);
      if (l.length < 4 || l[3] !== "-") return { code: parseInt(l.slice(0, 3)), text: lines.join(" | ") };
    }
  }
  async write(s: string) { const b = te.encode(s); let o = 0; while (o < b.length) o += await this.c.write(b.subarray(o)); }
  async cmd(s: string, ok: number[]) {
    await this.write(s + "\r\n");
    const r = await this.reply();
    if (!ok.includes(r.code)) throw new Error(`${r.code}: ${r.text.replace(/^\d{3}[ -]/, "")}`);
    return r;
  }
}

export async function sendMail(m: Mail, connect?: () => Promise<Conn>, startTls?: (c: Conn) => Promise<Conn>) {
  const data = buildMessage(m);
  const tls = m.port === 465;
  // deno-lint-ignore no-explicit-any
  const D = (globalThis as any).Deno;
  let c: Conn = connect ? await connect() : tls ? await D.connectTls({ hostname: m.host, port: m.port }) : await D.connect({ hostname: m.host, port: m.port });
  let L = new Line(c);
  try {
    const g = await L.reply(); if (g.code !== 220) throw new Error(`${g.code}: ${g.text}`);
    const ehlo = "EHLO " + (m.user.split("@")[1] || "localhost");
    await L.cmd(ehlo, [250]);
    if (!tls) {
      await L.cmd("STARTTLS", [220]);
      c = startTls ? await startTls(c) : await D.startTls(c, { hostname: m.host });
      L = new Line(c);
      await L.cmd(ehlo, [250]);
    }
    await L.cmd("AUTH LOGIN", [334]);
    await L.cmd(b64(te.encode(m.user)), [334]);
    await L.cmd(b64(te.encode(m.pass)), [235]);
    await L.cmd(`MAIL FROM:<${addr(m.user)}>`, [250]);
    await L.cmd(`RCPT TO:<${addr(m.to)}>`, [250, 251]);
    await L.cmd("DATA", [354]);
    const body = data.replace(/\r\n\./g, "\r\n..");
    await L.cmd(body + ".", [250]); // body already ends with CRLF
    try { await L.cmd("QUIT", [221]); } catch (_) { /* sent already */ }
  } finally { try { c.close(); } catch (_) { /* ignore */ } }
}
