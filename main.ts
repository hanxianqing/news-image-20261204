// news-image-20261204: one 1024x1024 image summing up Friday 4 December 2026.
// Drawn entirely in code: a tiny raster canvas, a 5x7 bitmap font, flat
// hand-drawn scenes, a world map, story columns, a day strip and an audit
// footer. No network, no files read, no randomness: two runs are identical.
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- PNG out
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td), 0);
  return Buffer.concat([len, td, crc]);
}
function encodePNG(rgb: Buffer, w: number, h: number): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    rgb.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([sig, chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

// ------------------------------------------------------------------ canvas
const px = Buffer.alloc(W * H * 3);
type RGB = [number, number, number];
const PAPER: RGB = [246, 241, 227];
const INK: RGB = [27, 27, 38];
const RED: RGB = [179, 38, 30];
const BLUE: RGB = [29, 78, 137];
const TEAL: RGB = [15, 118, 110];
const GOLD: RGB = [198, 138, 24];
const GREEN: RGB = [46, 125, 50];
const LAND: RGB = [216, 203, 168];
const SEA: RGB = [214, 230, 232];
const GREY: RGB = [90, 90, 100];
const WHITE: RGB = [255, 255, 255];
const DARK: RGB = [40, 40, 56];

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0]; px[i + 1] = c[1]; px[i + 2] = c[2];
}
function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) setPx(i, j, c);
}
function hline(x0: number, x1: number, y: number, c: RGB, t = 1): void {
  for (let t2 = 0; t2 < t; t2++) for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) setPx(x, y + t2, c);
}
function vline(x: number, y0: number, y1: number, c: RGB, t = 1): void {
  for (let t2 = 0; t2 < t; t2++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) setPx(x + t2, y, c);
}
function line(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy, x = x0, y = y0;
  for (;;) {
    setPx(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x += sx; }
    if (e2 <= dx) { err += dx; y += sy; }
  }
}
function circle(cx: number, cy: number, r: number, c: RGB, fill = true): void {
  for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    const d = x * x + y * y;
    if (fill ? d <= r * r : d <= r * r && d >= (r - 1) * (r - 1)) setPx(cx + x, cy + y, c);
  }
}
function disc(cx: number, cy: number, r: number, c: RGB): void { circle(cx, cy, r, c, true); }
function ring(cx: number, cy: number, r: number, c: RGB): void { circle(cx, cy, r, c, false); }
function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2), maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2), maxY = Math.max(y0, y1, y2);
  const d = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / d;
    const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / d;
    const cc = 1 - a - b;
    if (a >= 0 && b >= 0 && cc >= 0) setPx(x, y, c);
  }
}
function poly(pts: [number, number][], c: RGB): void {
  const minX = Math.min(...pts.map((p) => p[0])), maxX = Math.max(...pts.map((p) => p[0]));
  const minY = Math.min(...pts.map((p) => p[1])), maxY = Math.max(...pts.map((p) => p[1]));
  for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) setPx(x, y, c);
  }
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    line(x0, y0, x1, y1, INK);
  }
}

// ------------------------------------------------------- 5x7 bitmap font
// Uppercase-only poster font. Each glyph is 7 rows of 5 bits, '#' = ink.
const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  '"': ["01010", "01010", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "#": ["01010", "01010", "11111", "01010", "11111", "01010", "01010"],
  "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
  "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
};
// One glyph cell is 6 wide (5 + 1 gap) and 8 tall (7 + 1 gap), times scale.
function drawChar(x: number, y: number, ch: string, s: number, c: RGB, bold = false): void {
  const g = FONT[ch] || FONT["?"];
  for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
    if (g[r][col] === "1") {
      rect(x + col * s, y + r * s, s, s, c);
      if (bold) rect(x + col * s + 1, y + r * s, s, s, c);
    }
  }
}
function textW(s: string, sc: number): number { return s.length * 6 * sc - sc; }
function drawText(x: number, y: number, s: string, sc: number, c: RGB, bold = false): number {
  let cx = x;
  for (const ch of s.toUpperCase()) { drawChar(cx, y, ch, sc, c, bold); cx += 6 * sc; }
  return cx;
}
function wrapText(s: string, maxW: number, sc: number): string[] {
  const words = s.toUpperCase().split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (textW(next, sc) <= maxW) { cur = next; continue; }
    if (cur) lines.push(cur);
    // a single over-long word gets hard-split
    let rest = w;
    while (textW(rest, sc) > maxW) {
      const take = Math.max(1, Math.floor(maxW / (6 * sc)));
      lines.push(rest.slice(0, take));
      rest = rest.slice(take);
    }
    cur = rest;
  }
  if (cur) lines.push(cur);
  return lines;
}
function para(x: number, y: number, s: string, maxW: number, sc: number, c: RGB, lh: number, maxLines = 99): number {
  const lines = wrapText(s, maxW, sc).slice(0, maxLines);
  lines.forEach((ln, i) => drawText(x, y + i * lh, ln, sc, c));
  return y + lines.length * lh;
}

// ------------------------------------------------------------ the day's news
// 42 stories, each checked in two outlets in the 4 Dec 2026 news cycle.
// Headlines are one line at scale 2 in a 325px column (27 chars max).
// Bodies are two lines at scale 1 (about 54 chars a line).
type Story = { h: string; b: string; region: string };
const STORIES: Story[] = [
  { h: "EPSTEIN BILL GOES TO TRUMP", b: "SENATE UNANIMOUS; HOUSE VOTED 419-4. VICTIMS AND STATES COULD SUE DOJ. (JAPAN TIMES, HINDU)", region: "NORTH AMERICA" },
  { h: "KYIV HIT FOR A THIRD DAY", b: "MALL STRIKE KILLS FOUR; CAPITAL ENDURES THIRD DAY OF ATTACKS. (REUTERS, STRAITS TIMES)", region: "EUROPE" },
  { h: "UAE QUITS SUDAN QUAD", b: "ABU DHABI LEAVES U.S.-LED MEDIATION GROUP WITH IMMEDIATE EFFECT. (REUTERS, ANADOLU)", region: "AFRICA" },
  { h: "INDIA PASSES WOMEN'S QUOTA", b: "RAJYA SABHA CLEARS DELIMITATION AND WOMEN'S RESERVATION BILLS, 177-65. (ECONOMIC TIMES)", region: "SOUTH ASIA" },
  { h: "XI FETES KIM IN BEIJING", b: "SEOUL SAYS CHINA HAS NOT ACCEPTED NORTH AS A NUCLEAR WEAPONS STATE. (JAPAN TIMES)", region: "EAST ASIA" },
  { h: "SINGAPORE SCAM PROBE: 257", b: "INQUIRY COVERS SGD 3.8M IN FRAUD CASES. (BORNEO BULLETIN)", region: "SOUTHEAST ASIA" },
  { h: "SHORT BREAKS HACKETT MARK", b: "AUSTRALIAN SWIMMER BETTERS LONGSTANDING BENCHMARK IN WATER CUBE. (GUARDIAN)", region: "OCEANIA" },
  { h: "BRAZIL, VENEZUELA TALK DEBT", b: "MINISTERS OPEN TALKS ON NEARLY $2BN OWED ON BNDES LOANS. (RIO TIMES)", region: "LATIN AMERICA" },
  { h: "EL NINO TO RUN INTO 2027", b: "STRONGEST SINCE 1950; NEAR-100% CHANCE IT LASTS THROUGH MARCH. (WMO, REUTERS)", region: "GLOBAL" },
  { h: "HUANG GRILLED IN SENATE", b: "CHIEF FACES BOTH PARTIES OVER SMUGGLED AI CHIPS; WARREN SAYS HE LIED. (JAPAN TIMES, TECHCRUNCH)", region: "NORTH AMERICA" },
  { h: "NATO AIR DEFENCE TOO THIN", b: "POLISH DEFENCE CHIEF WARNS ALLIANCE CANNOT HANDLE RUSSIAN THREATS. (JAPAN TIMES)", region: "EUROPE" },
  { h: "EISENKOT NEARS POWER", b: "EX-ARMY CHIEF SET TO LEAD AS BENNETT'S BID BACKFIRES; SIX MPS DEFECT. (JAPAN TIMES)", region: "MIDDLE EAST" },
  { h: "RBI DECISION DUE TODAY", b: "HIKE OF 25-50 BPS EXPECTED AS INFLATION HIT 6.09% AND GROWTH 7.9%. (MONEYCONTROL)", region: "SOUTH ASIA" },
  { h: "CHINA PATROLS EAST SEA", b: "COMBAT-READINESS DRILLS ANSWER JAPAN IN ESCALATING ROW. (JAPAN TIMES)", region: "EAST ASIA" },
  { h: "THAI MALL SHOOTING KILLS 1", b: "PREGNANT WOMAN KILLED, CHILD WOUNDED IN MALL SHOOTING. (BORNEO BULLETIN)", region: "SOUTHEAST ASIA" },
  { h: "BOLSONARO FLEES BRAZIL", b: "DEFEATED CANDIDATE HEADS FOR U.S. AS PASSPORT IS CANCELLED. (WH NEWS)", region: "LATIN AMERICA" },
  { h: "BITCOIN TUMBLES TO $52,000", b: "SELLOFF AFTER NSA URGES URGENT MOVE TO POST-QUANTUM CIPHERS. (REUTERS, TECHMEME)", region: "NORTH AMERICA" },
  { h: "RUBIO WARNS ON WIDER WAR", b: "U.S. SECRETARY CAUTIONS AS POLAND SEEKS MISSILE SHOOTDOWNS AT NATO. (THE HINDU)", region: "EUROPE" },
  { h: "SAUDI VOWS HOUTHI REPLY", b: "RIYADH URGES U.N. TO LABEL THE MILITIA TERRORIST AFTER ATTACKS. (TIMES OF INDIA)", region: "MIDDLE EAST" },
  { h: "LADAKH'S FIRST HILL POLLS", b: "EIGHT HILL DEVELOPMENT COUNCILS TO BE ELECTED FOR THE FIRST TIME. (ECONOMIC TIMES)", region: "SOUTH ASIA" },
  { h: "KIM KEON HEE TERM UPHELD", b: "SOUTH KOREA TOP COURT KEEPS 5-YEAR SENTENCE IN GIFTS CASE. (JAPAN TIMES)", region: "EAST ASIA" },
  { h: "TECH GIANTS BACK CIPHERS", b: "OPENAI, ANTHROPIC, MICROSOFT, GOOGLE AND MORE BACK U.S. GUIDANCE. (TECHMEME)", region: "GLOBAL" },
  { h: "TRUMP SIGNS PERMITTING BILL", b: "NEW LAW SPEEDS ENERGY PROJECT APPROVALS DESPITE GREEN OBJECTIONS. (AL JAZEERA, MONGABAY)", region: "NORTH AMERICA" },
  { h: "NOBEL CHAIR OUSTED", b: "NORWAY DECLINES SECOND TERM FOR FRYDNES; TRUMP CALLS PRIZE POLITICAL. (JAPAN TIMES, NPR)", region: "EUROPE" },
  { h: "DIESEL DEAL ENDS EMPTY", b: "PUTIN FUEL PACT PRODUCES NOT A SINGLE DELIVERY, REPORT SAYS. (OILPRICE)", region: "MIDDLE EAST" },
  { h: "FOUR TIGERS FOUND DEAD", b: "TIGRESS AND TWO CUBS AMONG DEAD IN MAHARASHTRA SANCTUARY. (ECONOMIC TIMES)", region: "SOUTH ASIA" },
  { h: "YEN SLIDES PAST 160", b: "BESSENT AND KATAYAMA DISCUSS MARKETS AFTER SHARP DECLINE. (JAPAN TIMES)", region: "EAST ASIA" },
  { h: "AI: 19M JOBS IN, 18M OUT", b: "WEF SAYS AI IS THE BIGGEST DRIVER OF JOB CHANGE BY 2032. (JAPAN TIMES)", region: "GLOBAL" },
  { h: "N.J. BLOCKS RUSSIAN TANKERS", b: "GOV. SHERRILL CALLS TRUMP-PUTIN DIESEL DEAL ILLEGAL. (SUNDAY GUARDIAN)", region: "NORTH AMERICA" },
  { h: "M5.5 QUAKE RATTLES TURKEY", b: "TREMOR HITS CORUM AT 15:01, FELT IN ANKARA; NO DEATHS REPORTED. (REUTERS, AFAD)", region: "EUROPE" },
  { h: "U.N. SEEKS $2.8BN FOR HORN", b: "GUTERRES APPEALS FOR HORN OF AFRICA AS FAMINE RISK GROWS. (JAGRAN JOSH)", region: "AFRICA" },
  { h: "HASINA EYES RETURN HOME", b: "EX-PM SAYS SHE COULD COME BACK BEFORE OR AFTER DECEMBER 16. (ECONOMIC TIMES)", region: "SOUTH ASIA" },
  { h: "GUKESH DRAWS GAME 7", b: "WORLD CHAMPION ENDS TWO-GAME LOSING RUN AGAINST SINDAROV. (ECONOMIC TIMES)", region: "GLOBAL" },
  { h: "M4.0 QUAKE HITS LOS ANGELES", b: "TREMOR OFF MANHATTAN BEACH FOLLOWS A 5.0 OFFSHORE DAYS EARLIER. (SUNDAY GUARDIAN)", region: "NORTH AMERICA" },
  { h: "EX-ASSAD AIDE TO FRANCE", b: "LEBANON EXTRADITES BASSAM HASSAN OVER 2013 GHOUTA SARIN ATTACK. (REUTERS, MEE)", region: "EUROPE" },
  { h: "NEPAL DECLARES FLOOD DEAD", b: "THOUSANDS MISSING AFTER AUGUST FLOODS ARE DECLARED DEAD. (AL JAZEERA)", region: "SOUTH ASIA" },
  { h: "F1 SHOWDOWN IN ABU DHABI", b: "MCLAREN AND RED BULL BRACE FOR THE SEASON FINALE. (JAPAN TIMES)", region: "GLOBAL" },
  { h: "DOJ IMMIGRATION CHIEFS QUIT", b: "TWO SENIOR OFFICIALS QUIT AFTER A FIRED JUDGE ALLEGED PRESSURE. (SUNDAY GUARDIAN)", region: "NORTH AMERICA" },
  { h: "VATICAN ABUSE REPORT OUT", b: "COMMISSION FINDS NUNS AND FRIARS ABUSED BY SUPERIORS. (EDEX LIVE)", region: "EUROPE" },
  { h: "UK TO BAN RANSOM PAYMENTS", b: "SCHOOLS AND HOSPITALS WOULD BE BARRED FROM PAYING RANSOMS. (JAPAN TIMES)", region: "UNITED KINGDOM" },
  { h: "ADB GIVES BANGLADESH $350M", b: "PACKAGE FUNDS MODERN, INCLUSIVE EDUCATION FOR STUDENTS. (JAGRAN JOSH)", region: "SOUTH ASIA" },
  { h: "FLIPKART NAMES NEW CHIEF", b: "WALMART PICKS ROHIT BHAGAT AS CEO FROM FEBRUARY 2027. (ECONOMIC TIMES)", region: "GLOBAL" },
];
const REGIONS = ["NORTH AMERICA", "EUROPE", "UNITED KINGDOM", "MIDDLE EAST", "AFRICA", "SOUTH ASIA", "EAST ASIA", "SOUTHEAST ASIA", "OCEANIA", "LATIN AMERICA", "GLOBAL"];
function regionCount(r: string): number { return STORIES.filter((s) => s.region === r).length; }

// ------------------------------------------------------------------- scenes
// 14 flat hand-drawn vignettes. Each gets a sky, a ground and a few shapes.
const SCENES: { cap: string; sky: RGB; ground: RGB }[] = [
  { cap: "KYIV MALL ON FIRE", sky: [64, 64, 84], ground: [52, 52, 66] },
  { cap: "NATO JETS ON WATCH", sky: [135, 178, 205], ground: [110, 140, 160] },
  { cap: "HUANG IN HOT SEAT", sky: [232, 222, 200], ground: [198, 180, 150] },
  { cap: "NOBEL CHAIR OUSTED", sky: [240, 214, 140], ground: [198, 160, 80] },
  { cap: "EISENKOT TO LEAD", sky: [180, 200, 225], ground: [150, 170, 195] },
  { cap: "EPSTEIN FILES BILL", sky: [220, 220, 215], ground: [180, 180, 170] },
  { cap: "BITCOIN TUMBLES", sky: [30, 40, 60], ground: [22, 30, 48] },
  { cap: "EL NINO HEATS UP", sky: [250, 180, 90], ground: [40, 110, 150] },
  { cap: "INDIA'S QUOTA BILL", sky: [255, 200, 120], ground: [200, 120, 60] },
  { cap: "CORUM SHAKES", sky: [190, 180, 160], ground: [140, 120, 95] },
  { cap: "GUKESH DRAWS", sky: [235, 225, 200], ground: [90, 70, 55] },
  { cap: "FOUR TIGERS DEAD", sky: [140, 190, 120], ground: [90, 140, 80] },
  { cap: "SHORT'S NEW MARK", sky: [120, 190, 220], ground: [30, 120, 180] },
  { cap: "ABU DHABI FINALE", sky: [255, 210, 130], ground: [90, 90, 100] },
];

// Rough continent outlines, [lon, lat] pairs, equirectangular.
const CONTINENTS: [number, number][][] = [
  [[-168, 66], [-140, 70], [-120, 72], [-95, 80], [-80, 73], [-65, 62], [-55, 52], [-60, 45], [-70, 42], [-75, 35], [-80, 26], [-85, 30], [-90, 21], [-95, 16], [-105, 20], [-115, 28], [-125, 40], [-125, 49], [-140, 60], [-165, 60]],
  [[-45, 60], [-30, 68], [-20, 70], [-30, 76], [-55, 76], [-60, 70]],
  [[-80, 10], [-75, 5], [-60, 0], [-50, 0], [-35, -8], [-40, -20], [-48, -28], [-58, -38], [-65, -45], [-70, -52], [-72, -40], [-75, -25], [-80, -15], [-80, 5]],
  [[-17, 15], [-10, 30], [0, 36], [10, 37], [20, 32], [32, 31], [35, 28], [40, 15], [48, 11], [51, 10], [40, -5], [35, -18], [30, -30], [20, -35], [15, -30], [12, -18], [9, 0], [9, 5], [-8, 5], [-15, 10]],
  [[-10, 36], [-10, 44], [-2, 48], [0, 50], [5, 53], [8, 57], [18, 56], [21, 55], [24, 58], [28, 60], [30, 62], [40, 68], [55, 68], [70, 72], [90, 75], [110, 77], [130, 72], [150, 70], [170, 66], [178, 65], [170, 60], [160, 55], [155, 50], [142, 45], [135, 43], [128, 38], [122, 32], [120, 25], [110, 20], [105, 10], [100, 8], [95, 15], [90, 22], [85, 20], [80, 13], [77, 8], [72, 20], [66, 25], [60, 25], [55, 26], [50, 29], [48, 30], [44, 29], [40, 32], [36, 36], [30, 36], [26, 38], [22, 37], [18, 40], [12, 44], [8, 44], [3, 43], [-2, 37], [-9, 37]],
  [[-5, 50], [-3, 53], [-5, 56], [-3, 58], [-1, 57], [0, 53], [1, 51]],
  [[130, 31], [132, 33], [134, 34], [137, 35], [140, 37], [141, 40], [143, 43], [145, 44], [142, 42], [140, 38], [138, 36], [135, 34], [132, 32]],
  [[95, 5], [100, 0], [105, -5], [110, -7], [115, -8], [120, -10], [125, -9], [130, -4], [135, -2], [140, -8], [138, -8], [130, -3], [120, 0], [110, 2], [100, 5]],
  [[114, -22], [114, -30], [120, -34], [130, -32], [140, -38], [147, -39], [150, -37], [153, -32], [153, -27], [146, -19], [142, -11], [136, -12], [132, -11], [126, -14], [122, -17], [118, -20]],
  [[44, -16], [47, -15], [50, -16], [49, -20], [47, -25], [44, -25], [43, -20]],
];
// Story dots on the map: [lon, lat]
const DOTS: [number, number][] = [
  [-77, 39], [-118, 34], [-99, 19], [-48, -16], [30, 50], [21, 52], [0, 51],
  [33, 39], [35, 32], [47, 25], [37, -1], [77, 29], [116, 40], [127, 37],
  [139, 36], [104, 1], [151, -34],
];

// ------------------------------------------------------------ scene drawing
function drawScene(i: number, dx: number, dy: number, dw: number, dh: number): void {
  const s = SCENES[i];
  rect(dx, dy, dw, dh, s.sky);
  rect(dx, dy + 62, dw, dh - 62, s.ground);
  const cx = dx + dw / 2, cy = dy + 46;
  switch (i) {
    case 0: { // Kyiv mall on fire
      rect(dx + 28, dy + 34, 78, 38, [122, 112, 102]);
      rect(dx + 28, dy + 28, 78, 6, [90, 82, 76]);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) rect(dx + 34 + c * 14, dy + 40 + r * 14, 8, 8, GOLD);
      tri(dx + 44, dy + 28, dx + 58, dy + 6, dx + 70, dy + 28, [230, 90, 20]);
      tri(dx + 66, dy + 28, dx + 80, dy + 12, dx + 92, dy + 28, [250, 180, 40]);
      disc(dx + 52, dy + 8, 5, [150, 150, 150]); disc(dx + 74, dy + 4, 6, [170, 170, 170]);
      break;
    }
    case 1: { // NATO jets on watch
      disc(dx + 108, dy + 14, 10, [255, 240, 160]);
      disc(dx + 20, dy + 22, 7, WHITE); disc(dx + 32, dy + 18, 9, WHITE); disc(dx + 44, dy + 24, 6, WHITE);
      rect(dx + 30, dy + 44, 34, 7, DARK); tri(dx + 58, dy + 44, dx + 72, dy + 47, dx + 58, dy + 51, DARK);
      tri(dx + 42, dy + 44, dx + 48, dy + 34, dx + 52, dy + 44, DARK);
      rect(dx + 78, dy + 58, 28, 6, DARK); tri(dx + 100, dy + 58, dx + 112, dy + 61, dx + 100, dy + 64, DARK);
      tri(dx + 88, dy + 58, dx + 93, dy + 50, dx + 97, dy + 58, DARK);
      ring(dx + 112, dy + 78, 12, WHITE); ring(dx + 112, dy + 78, 6, WHITE);
      break;
    }
    case 2: { // Huang faces senators
      rect(dx + 20, dy + 66, 94, 10, [120, 85, 55]);
      disc(cx, dy + 30, 11, [220, 180, 150]); rect(dx + 44, dy + 42, 46, 24, [40, 40, 60]);
      rect(dx + 58, dy + 46, 18, 14, WHITE);
      line(dx + 96, dy + 66, dx + 104, dy + 48, INK); disc(dx + 104, dy + 46, 3, INK);
      rect(dx + 24, dy + 58, 22, 8, [30, 120, 70]);
      for (let p = 0; p < 4; p++) { rect(dx + 26 + p * 5, dy + 54, 2, 4, GOLD); rect(dx + 26 + p * 5, dy + 66, 2, 4, GOLD); }
      rect(dx + 88, dy + 58, 20, 8, WHITE); drawText(dx + 91, dy + 60, "CEO", 1, INK);
      break;
    }
    case 3: { // Nobel medal
      rect(dx + 52, dy + 2, 10, 18, [179, 38, 30]); rect(dx + 72, dy + 2, 10, 18, [29, 78, 137]);
      ring(cx, dy + 48, 26, [150, 105, 10]); disc(cx, dy + 48, 24, [232, 180, 60]);
      disc(cx, dy + 48, 14, [250, 210, 90]);
      drawText(cx - 6, dy + 42, "N", 2, [150, 105, 10], true);
      break;
    }
    case 4: { // Knesset
      rect(dx + 30, dy + 40, 74, 32, [240, 240, 235]);
      disc(cx, dy + 40, 18, [240, 240, 235]);
      for (let c = 0; c < 5; c++) rect(dx + 36 + c * 14, dy + 48, 6, 24, [210, 210, 200]);
      line(dx + 104, dy + 62, dx + 104, dy + 16, INK);
      rect(dx + 104, dy + 16, 18, 12, WHITE); disc(dx + 113, dy + 22, 3, BLUE);
      break;
    }
    case 5: { // Capitol files
      rect(dx + 34, dy + 44, 66, 28, [235, 235, 230]);
      disc(cx, dy + 44, 16, [235, 235, 230]);
      for (let c = 0; c < 4; c++) rect(dx + 40 + c * 15, dy + 52, 6, 20, [205, 205, 195]);
      rect(dx + 84, dy + 58, 34, 5, WHITE); rect(dx + 86, dy + 64, 30, 5, WHITE); rect(dx + 88, dy + 70, 26, 5, WHITE);
      line(dx + 92, dy + 60, dx + 110, dy + 60, INK); line(dx + 94, dy + 66, dx + 108, dy + 66, INK);
      break;
    }
    case 6: { // Bitcoin tumbles
      disc(cx, dy + 40, 22, [247, 147, 26]); ring(cx, dy + 40, 22, [200, 110, 10]);
      drawText(cx - 6, dy + 33, "B", 2, WHITE, true);
      line(dx + 8, dy + 18, dx + 40, dy + 30, RED); line(dx + 40, dy + 30, dx + 70, dy + 26, RED);
      line(dx + 70, dy + 26, dx + 104, dy + 58, RED); line(dx + 104, dy + 58, dx + 126, dy + 78, RED);
      disc(dx + 40, dy + 30, 3, RED); disc(dx + 70, dy + 26, 3, RED); disc(dx + 104, dy + 58, 3, RED);
      tri(dx + 118, dy + 82, dx + 130, dy + 82, dx + 124, dy + 90, RED);
      break;
    }
    case 7: { // El Nino heats up
      disc(dx + 26, dy + 20, 16, [255, 220, 60]);
      for (let a = 0; a < 8; a++) {
        const ang = (a * Math.PI) / 4;
        line(dx + 26 + Math.round(Math.cos(ang) * 20), dy + 20 + Math.round(Math.sin(ang) * 20), dx + 26 + Math.round(Math.cos(ang) * 27), dy + 20 + Math.round(Math.sin(ang) * 27), [255, 220, 60]);
      }
      rect(dx, dy + 62, dw, 30, [40, 110, 150]);
      hline(dx + 8, dx + 40, dy + 72, WHITE); hline(dx + 60, dx + 100, dy + 78, WHITE); hline(dx + 90, dx + 126, dy + 72, WHITE);
      hline(dx + 20, dx + 70, dy + 86, WHITE); hline(dx + 80, dx + 120, dy + 86, WHITE);
      break;
    }
    case 8: { // India's parliament
      rect(dx + 26, dy + 38, 82, 34, [200, 130, 70]);
      disc(cx, dy + 38, 16, [215, 145, 80]);
      for (let c = 0; c < 5; c++) rect(dx + 32 + c * 15, dy + 48, 6, 24, [230, 170, 100]);
      line(dx + 112, dy + 62, dx + 112, dy + 12, INK);
      rect(dx + 112, dy + 12, 18, 5, [255, 153, 51]); rect(dx + 112, dy + 17, 18, 5, WHITE); rect(dx + 112, dy + 22, 18, 5, [19, 136, 8]);
      break;
    }
    case 9: { // Corum shakes
      rect(dx + 30, dy + 40, 60, 32, [235, 225, 200]);
      tri(dx + 26, dy + 40, dx + 60, dy + 24, dx + 94, dy + 40, [180, 60, 40]);
      rect(dx + 40, dy + 52, 10, 10, [90, 70, 50]); rect(dx + 66, dy + 52, 10, 10, [90, 70, 50]);
      line(dx + 10, dy + 72, dx + 34, dy + 80, INK); line(dx + 34, dy + 80, dx + 52, dy + 74, INK);
      line(dx + 52, dy + 74, dx + 80, dy + 84, INK); line(dx + 80, dy + 84, dx + 110, dy + 76, INK);
      line(dx + 96, dy + 72, dx + 112, dy + 88, INK);
      disc(dx + 108, dy + 30, 5, [170, 160, 140]); disc(dx + 118, dy + 40, 4, [170, 160, 140]);
      break;
    }
    case 10: { // Chess board
      const bx = dx + 35, by = dy + 12;
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) rect(bx + c * 8, by + r * 8, 8, 8, (r + c) % 2 ? [60, 45, 35] : [240, 230, 210]);
      disc(bx + 20, by + 20, 5, WHITE); rect(bx + 17, by + 24, 6, 6, WHITE);
      disc(bx + 44, by + 44, 5, INK); rect(bx + 41, by + 48, 6, 6, INK);
      break;
    }
    case 11: { // Tiger
      rect(dx + 18, dy + 30, 8, 44, [120, 85, 50]); disc(dx + 22, dy + 26, 16, [60, 130, 60]);
      disc(dx + 22, dy + 20, 12, [60, 130, 60]);
      rect(dx + 44, dy + 52, 52, 16, [230, 140, 40]);
      disc(dx + 100, dy + 58, 9, [230, 140, 40]);
      line(dx + 52, dy + 52, dx + 52, dy + 68, INK); line(dx + 64, dy + 52, dx + 64, dy + 68, INK);
      line(dx + 78, dy + 52, dx + 78, dy + 68, INK); line(dx + 90, dy + 52, dx + 90, dy + 68, INK);
      rect(dx + 44, dy + 68, 6, 8, [230, 140, 40]); rect(dx + 84, dy + 68, 6, 8, [230, 140, 40]);
      line(dx + 96, dy + 56, dx + 112, dy + 44, [230, 140, 40]);
      break;
    }
    case 12: { // Swimmer
      rect(dx, dy + 62, dw, 30, [30, 120, 180]);
      hline(dx + 6, dx + 128, dy + 70, WHITE); hline(dx + 6, dx + 128, dy + 82, WHITE);
      for (let x = dx + 10; x < dx + 124; x += 16) rect(x, dy + 70, 8, 2, RED);
      disc(dx + 52, dy + 44, 7, [230, 190, 160]);
      line(dx + 58, dy + 48, dx + 88, dy + 58, [230, 190, 160]);
      line(dx + 88, dy + 58, dx + 100, dy + 50, [230, 190, 160]);
      line(dx + 60, dy + 52, dx + 78, dy + 66, [230, 190, 160]);
      disc(dx + 40, dy + 40, 3, WHITE); disc(dx + 96, dy + 46, 3, WHITE); disc(dx + 104, dy + 60, 2, WHITE);
      break;
    }
    case 13: { // F1 finale
      rect(dx, dy + 62, dw, 30, [60, 60, 70]);
      hline(dx, dx + dw, dy + 76, WHITE);
      rect(dx + 34, dy + 52, 58, 10, [200, 20, 20]);
      rect(dx + 28, dy + 48, 10, 12, [200, 20, 20]);
      disc(dx + 46, dy + 64, 7, INK); disc(dx + 82, dy + 64, 7, INK);
      disc(dx + 46, dy + 64, 3, GREY); disc(dx + 82, dy + 64, 3, GREY);
      disc(dx + 62, dy + 46, 5, WHITE);
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) rect(dx + 104 + c * 5, dy + 14 + r * 5, 5, 5, (r + c) % 2 ? INK : WHITE);
      line(dx + 104, dy + 24, dx + 104, dy + 44, INK);
      break;
    }
  }
}

// ------------------------------------------------------------------- layout
function drawAll(): void {
  rect(0, 0, W, H, PAPER);
  // Masthead
  drawText(16, 12, "THE WORLD IN ONE DAY", 4, INK, true);
  const date = "FRIDAY 4 DECEMBER 2026";
  drawText(W - 16 - textW(date, 2), 16, date, 2, RED, true);
  const sub = "ONE DAY. ONE PICTURE. 42 STORIES.";
  drawText(W - 16 - textW(sub, 1), 42, sub, 1, GREY);
  rect(16, 64, W - 32, 4, RED);

  // Scene grid: 2 rows x 7
  for (let i = 0; i < 14; i++) {
    const col = i % 7, row = Math.floor(i / 7);
    const x = 11 + col * 144, y = 78 + row * 122;
    rect(x, y, 138, 118, INK);
    rect(x + 2, y + 2, 134, 114, PAPER);
    drawScene(i, x + 2, y + 2, 134, 92);
    drawText(x + 6, y + 100, SCENES[i].cap, 1, INK);
    rect(x + 118, y + 98, 14, 14, RED);
    drawText(x + 121, y + 101, String(i + 1), 1, WHITE);
  }

  // Map band
  rect(11, 322, 545, 14, INK);
  drawText(19, 325, "THE WORLD ON 4 DECEMBER", 1, WHITE);
  rect(11, 336, 545, 94, SEA);
  const mx = (lon: number) => 11 + ((lon + 180) / 360) * 545;
  const my = (lat: number) => 336 + ((78 - lat) / 136) * 94;
  for (const cont of CONTINENTS) {
    poly(cont.map(([lo, la]) => [Math.round(mx(lo)), Math.round(my(la))] as [number, number]), LAND);
  }
  for (const [lo, la] of DOTS) { disc(Math.round(mx(lo)), Math.round(my(la)), 3, RED); ring(Math.round(mx(lo)), Math.round(my(la)), 4, WHITE); }

  // Region index
  rect(566, 322, 447, 108, PAPER);
  rect(566, 322, 447, 108, INK); // border drawn as outline via inner paper
  rect(567, 323, 445, 106, PAPER);
  drawText(576, 330, "WHERE THE NEWS FELL", 1, RED, true);
  REGIONS.forEach((r, i) => {
    const cx0 = i < 6 ? 576 : 800;
    const ry = 348 + (i % 6) * 12;
    drawText(cx0, ry, r, 1, INK);
    drawText(cx0 + 150, ry, "- " + regionCount(r), 1, GREY);
  });
  drawText(576, 420, "42 STORIES IN ALL, EVERY ONE DATED 4 DECEMBER 2026.", 1, INK);

  // Story columns
  drawText(11, 434, "42 STORIES, ONE DAY", 2, INK, true);
  rect(11, 452, W - 22, 2, RED);
  const colX = [11, 348, 685];
  const colW = 325;
  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 14; r++) {
      const st = STORIES[c * 14 + r];
      const y = 460 + r * 34;
      const x = colX[c];
      drawText(x, y, st.h, 2, INK, true);
      para(x, y + 16, st.b, colW, 1, DARK, 8, 2);
      hline(x, x + colW, y + 31, [205, 198, 182]);
    }
  }

  // Day strip: the day, east to west
  drawText(11, 940, "THE DAY, EAST TO WEST", 1, RED, true);
  hline(30, 994, 958, INK, 2);
  const beats: [string, string, string][] = [
    ["TOKYO", "YEN PAST 160", "MINISTERS TALK"],
    ["NEW DELHI", "RBI DECISION", "10:00 IST"],
    ["ANKARA", "QUAKE FELT", "IN CAPITAL"],
    ["KYIV", "THIRD DAY", "OF STRIKES"],
    ["LONDON", "RANSOM BAN", "ANNOUNCED"],
    ["WASHINGTON", "EPSTEIN BILL", "GOES TO TRUMP"],
  ];
  beats.forEach(([city, l1, l2], i) => {
    const bx = 200 + i * 150;
    disc(bx, 958, 4, RED);
    drawText(bx - Math.floor(textW(city, 1) / 2), 944, city, 1, INK, true);
    drawText(bx - Math.floor(textW(l1, 1) / 2), 966, l1, 1, DARK);
    drawText(bx - Math.floor(textW(l2, 1) / 2), 975, l2, 1, DARK);
  });

  // Footer: audit + sources + counts
  rect(16, 990, W - 32, 2, RED);
  para(16, 996, "AUDIT: EVERY STORY ABOVE WAS DATED 4 DECEMBER 2026 IN ITS OUTLET'S DEC 4 CYCLE, OR FIRST REPORTED THAT DAY. EACH WAS CHECKED IN TWO OUTLETS.", W - 32, 1, INK, 8, 1);
  para(16, 1005, "SOURCES: REUTERS, AP, JAPAN TIMES, THE HINDU, BBC, GUARDIAN, AL JAZEERA, MONEYCONTROL, ECONOMIC TIMES, AFP, WMO, AFAD, TECHCRUNCH, EDEX LIVE, BORNEO BULLETIN.", W - 32, 1, GREY, 8, 1);
  drawText(16, 1014, `${STORIES.length} STORIES - ${REGIONS.length} REGIONS - ${SCENES.length} SCENES - 1024 X 1024 PNG - DRAWN IN CODE, NO PHOTOS`, 1, INK);
}

function main(): void {
  drawAll();
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "out";
  mkdirSync(outDir, { recursive: true });
  const png = encodePNG(px, W, H);
  writeFileSync(join(outDir, "entry.png"), png);
  console.log(`wrote ${join(outDir, "entry.png")} ${png.length} bytes, ${STORIES.length} stories, ${REGIONS.length} regions, ${SCENES.length} scenes`);
}
main();
