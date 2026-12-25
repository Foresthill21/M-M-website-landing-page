#!/usr/bin/env node
/* Makes the public version of one weekly news digest page.

     node tools/public_digest.js <digest.html> "<REB News Digest|ALL News Digest>" "<Mon D>" > out.html

   The digests are written for private portfolios. The public page therefore
   never lists the holdings: no ticker list, price tape, per-company sections,
   company table, ticker chips or coverage notes. Items are sorted into two
   groups only, company-specific news and sector pass-through (items the
   source page marks g:"s"). Headlines, summaries and links are kept as
   written, except that a holding's ticker is replaced by the company's name.
   Reads the source page's data block (between the DATA / END DATA markers) and
   fills tools/digest_template.html. Prints the page; exits 1 with a message
   if the source is not a digest page. */
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const die = m => { process.stderr.write(m + "\n"); process.exit(1); };
const [src, name, monDay] = process.argv.slice(2);
if (!src || !name || !monDay) die("usage: public_digest.js <digest.html> <name> <Mon D>");
const h = fs.readFileSync(src, "utf8");
const a = h.indexOf("/* ===== DATA ===== */"), b = h.indexOf("/* ===== END DATA ===== */");
if (a < 0 || b < a) die("no DATA block in the page");
let d;
try {
  d = vm.runInNewContext(h.slice(a, b) + "\n;JSON.stringify({SECTORS,LABEL,UPDATES,I,AHEAD})", Object.create(null), {timeout: 5000});
  d = JSON.parse(d);
} catch (e) { die("the DATA block could not be read: " + e.message); }
if (!Array.isArray(d.I) || !Array.isArray(d.UPDATES) || !d.UPDATES.length) die("the DATA block has no items or update log");

/* The holdings' tickers, read from the page itself (LABEL is "Name · TICK · theme"). */
const ticks = [...new Set((d.SECTORS || []).map(s => (((d.LABEL || {})[s] || "").split(" · ")[1] || "").split(" ")[0]).filter(t => /^[A-Z][A-Z.]{0,5}$/.test(t)))];
const T = ticks.map(t => t.replace(/\./g, "\\.")).join("|");
/* Drops the "(TICK, TICK)" tags that say which holding an entry is for. */
function untag(s) {
  s = String(s == null ? "" : s);
  if (!T) return s;
  const filler = "(?:read-throughs?|all|and|both|&|[,/·;])";
  return s.replace(new RegExp("\\s*\\((?:\\s*(?:" + T + "|" + filler + ")\\s*)*(?:" + T + ")(?:\\s*(?:" + T + "|" + filler + ")\\s*)*\\)", "g"), "");
}
/* News text sometimes calls a holding by its ticker ("XYZ falls 5%"). The public
   page uses the company's name instead. Tickers of three or more letters are
   swapped wherever they stand alone; two-letter ones and ones that are also
   ordinary words or abbreviations, only where the next words show a share is meant. A ticker
   that is also the start of the company's name is left as it is. */
const NAME = {};
(d.SECTORS || []).forEach(s => { const t = (((d.LABEL || {})[s] || "").split(" · ")[1] || "").split(" ")[0]; if (ticks.includes(t) && s !== t && !s.startsWith(t + " ")) NAME[t] = s; });
const COMMON = new Set(["LEU", "FTC", "SEC", "FDA", "DOE", "DOD", "EPA", "FCC", "FAA", "NRC", "CEO", "CFO", "COO", "CTO", "IPO", "ETF", "GDP", "CPI", "PCE", "EPS", "USA", "ARR", "API", "APP", "ICE", "CAT", "KEY", "NET", "GAS", "OIL", "CAR", "AIR", "SUN", "SKY", "SEA", "BIG", "FUN", "FOR", "ARE", "HAS", "CAN", "OUT", "RUN", "TEN", "DAY", "PAY", "NEW", "OLD", "TOP", "LOW", "MAN", "WAR", "LAW", "TAX", "PATH", "ALL", "OPEN", "REAL", "FAST", "COST", "LOVE", "PLAY", "WELL", "CASH", "GOLD", "SAFE", "TRUE", "NICE", "LIFE", "FORM", "POST", "EVER", "ANY", "NOW", "ONE", "TWO"]);
const SHARE = "(?=['’]s?(?![A-Za-z])|\\s+(?:shares?|stock|quote|closes?|closed|traded|trades|trading|fell|falls|rises|rose|jumps?|jumped|slips?|slipped|slides?|slid|edges?|edged|dips?|dipped|drops?|dropped|tumbles?|tumbled|fades?|faded|rebounds?|rebounded|gains?|gained|ends?|ended|opens?|opened|eases?|eased|drifts?|drifted|sat|sank|sinks?|surges?|surged|rall(?:y|ies|ied)|bounces?|bounced|lags?|lagged|lagging|heads|holds|held|extended|extends|down|up|flat|off|target|rating|at\\s+(?:about\\s+|around\\s+|roughly\\s+|~)?[$\u00a3\u20ac]?\\d|near\\s+\\$|was\\s+(?:\\$|about|around|roughly|up|down|flat|quoted|last)|is\\s+(?:up|down|about|roughly|flat|off|now)|(?:about|around|roughly)\\s+[+−-]?\\d)(?![A-Za-z-])|\\s*~?[+−]\\s*\\d|,\\s+(?:up|down|off)\\b)";
function names(s) {
  s = untag(s);
  for (const t of Object.keys(NAME)) {
    const n = NAME[t], q = t.replace(/\./g, "\\."), one = t.length === 1, loose = one || (t.length >= 3 && !COMMON.has(t));
    const re = new RegExp("(?<![A-Za-z0-9$&.'’/_=-])" + (one ? "(?<!\\b(?:Class|Series|Model|Plan|Type|Grade|Galaxy|Form|Schedule|Section|Regulation|Reg|Rule|Phase|Part|Tier|Vitamin|Level|Appendix|Exhibit|Category|Group|Round)\\s)" : loose ? "" : "(?<!\\b(?:the|The|a|an|of)\\s)") + q + "(?![A-Za-z0-9&_/=-]|\\.[A-Za-z])" + (loose ? "" : SHARE) + "(['’]s(?![A-Za-z]))?", "g");
    s = s.replace(re, (m, pos) => n + (pos ? (/s$/.test(n) ? pos[0] : pos) : ""));
  }
  return s;
}
const str = v => typeof v === "string" ? v : "";
const I = d.I.filter(i => i && str(i.h) && str(i.u)).map(i => {
  const o = {h: names(i.h), u: i.u, src: str(i.src), t: str(i.t), m: Math.min(5, Math.max(1, +i.m || 1)), c: str(i.c) || "news", sum: names(str(i.sum))};
  if (i.g === "s") o.g = "s";
  if (i.add) o.add = String(i.add);
  if (i.also) o.also = names(i.also);
  for (const k of ["ty"]) if (i[k]) o[k] = String(i[k]);
  for (const k of ["r", "pw", "up", "top"]) if (i[k]) o[k] = 1;
  return o;
});
/* Drops update-log sentences that are about the list of holdings itself. */
const LISTY = /watchlist|\bNo (?:company news|release|filing)[^.]*\b(?:for|from)\b|\ball (?:\w+) names\b/i;
const unlist = s => names(s).split(/(?<=\.)\s+/).filter(x => !LISTY.test(x)).join(" ");
const UPDATES = d.UPDATES.map(u => [String(u[0]), String(u[1] || ""), unlist(u[2])]);
const AHEAD = (d.AHEAD || []).filter(x => Array.isArray(x)).map(x => [String(x[0] || ""), names(x[1]), String(x[2] || ""), String(x[3] || "")]);

const esc = s => String(s).replace(/[&<>"]/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]));
const text = s => String(s || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const head = h.slice(0, a);
const h1 = names(text((head.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]));
const eb = (head.match(/<div class="eyebrow">([\s\S]*?)<\/div>/) || [])[1] || "";
let sub = text((eb.match(/<span>([\s\S]*?)<\/span>/) || [])[1]).replace(/\s*\([^)]*\)/g, "");
if (!/^Week of /.test(sub)) sub = "Week of " + monDay + (sub ? " · updated " + sub : "");
const metaBox = (head.match(/<div class="meta">([\s\S]*?)<\/div>/) || [])[1] || "";
const meta = ["Coverage", "Generated"].map(k => {
  const m = metaBox.match(new RegExp("<span>" + k + "\\s*<span class=\"mono\">([\\s\\S]*?)</span>"));
  return m ? `<span>${k} <span class="mono">${esc(text(m[1]))}</span></span>` : "";
}).filter(Boolean).join("\n      ");
const js = v => JSON.stringify(v).replace(/</g, "\\u003c").replace(/[\u2028\u2029]/g, c => "\\u" + c.charCodeAt(0).toString(16));
const data = "const UPDATES=" + js(UPDATES) + ";\nconst I=" + js(I) + ";\nconst AHEAD=" + js(AHEAD) + ";";
const fill = {TITLE: esc(name + " " + monDay), NAME: esc(name), SUB: esc(sub), H1: esc(h1), META: meta, DATA: data,
  DESC: esc("Weekly news digest, sorted into company-specific news and sector pass-through, week of " + monDay + ".")};
const tpl = fs.readFileSync(path.join(__dirname, "digest_template.html"), "utf8");
process.stdout.write(tpl.replace(/\{\{([A-Z0-9]+)\}\}/g, (m, k) => k in fill ? fill[k] : m));
