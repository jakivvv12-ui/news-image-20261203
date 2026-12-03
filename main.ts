import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

type Color = readonly [number, number, number];

const W = 1024;
const H = 1024;
const PAPER: Color = [247, 241, 223];
const INK: Color = [21, 21, 21];
const RED: Color = [179, 38, 30];
const BLUE: Color = [22, 78, 126];
const GOLD: Color = [201, 154, 44];
const GRAY: Color = [92, 88, 80];
const PALE: Color = [238, 229, 205];
const WHITE: Color = [255, 253, 247];

const pixels = new Uint8Array(W * H * 3);

function setPixel(x: number, y: number, color: Color): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  pixels[i] = color[0];
  pixels[i + 1] = color[1];
  pixels[i + 2] = color[2];
}

function fillRect(x: number, y: number, w: number, h: number, color: Color): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, color);
  }
}

function strokeRect(x: number, y: number, w: number, h: number, color: Color, t = 2): void {
  fillRect(x, y, w, t, color);
  fillRect(x, y + h - t, w, t, color);
  fillRect(x, y, t, h, color);
  fillRect(x + w - t, y, t, h, color);
}

function fillCircle(cx: number, cy: number, r: number, color: Color): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r * r) setPixel(x, y, color);
    }
  }
}

function line(x1: number, y1: number, x2: number, y2: number, color: Color, t = 3): void {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x1 + ((x2 - x1) * i) / steps);
    const y = Math.round(y1 + ((y2 - y1) * i) / steps);
    fillRect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, color);
  }
}

const GLYPHS: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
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
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "01010", "00100", "00100", "00100", "01010", "10001"],
  Y: ["10001", "01010", "00100", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00110", "00110"],
  ",": ["00000", "00000", "00000", "00000", "00110", "00110", "00100"],
  ":": ["00000", "00110", "00110", "00000", "00110", "00110", "00000"],
  ";": ["00000", "00110", "00110", "00000", "00110", "00110", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00100", "01000", "10000", "00000", "00000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
};

function clean(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9 .,;: /'% $&+?!()-]/g, " ");
}

function textWidth(text: string, scale: number): number {
  const s = clean(text);
  return s.length === 0 ? 0 : s.length * 6 * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, color: Color): void {
  const s = clean(text);
  for (let i = 0; i < s.length; i++) {
    const glyph = GLYPHS[s[i]] ?? GLYPHS[" "];
    const gx = x + i * 6 * scale;
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") fillRect(gx + col * scale, y + row * scale, scale, scale, color);
      }
    }
  }
}

function drawCentered(text: string, y: number, scale: number, color: Color): void {
  drawText(text, Math.floor((W - textWidth(text, scale)) / 2), y, scale, color);
}

function drawLines(lines: string[], x: number, y: number, scale: number, color: Color, gap = 5): void {
  lines.forEach((lineText, i) => drawText(lineText, x, y + i * (7 * scale + gap), scale, color));
}

function panel(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, WHITE);
  strokeRect(x, y, w, h, INK, 3);
}

function tag(text: string, x: number, y: number, color: Color): void {
  const w = textWidth(text, 2) + 18;
  fillRect(x, y, w, 26, color);
  drawText(text, x + 9, y + 6, 2, WHITE);
}

function drawFlags(x: number, y: number): void {
  fillRect(x, y, 250, 132, [225, 236, 242]);
  strokeRect(x, y, 250, 132, INK, 3);
  line(x + 58, y + 18, x + 58, y + 116, INK, 5);
  line(x + 188, y + 18, x + 188, y + 116, INK, 5);
  fillRect(x + 58, y + 20, 72, 44, RED);
  fillRect(x + 116, y + 20, 72, 44, BLUE);
  fillCircle(x + 82, y + 42, 9, GOLD);
  fillCircle(x + 152, y + 42, 9, WHITE);
  line(x + 58, y + 104, x + 188, y + 104, GOLD, 6);
  fillCircle(x + 123, y + 104, 13, GOLD);
}

function drawChart(x: number, y: number): void {
  line(x, y + 58, x + 88, y + 58, GRAY, 3);
  line(x, y + 58, x, y, GRAY, 3);
  line(x + 4, y + 50, x + 28, y + 34, BLUE, 5);
  line(x + 28, y + 34, x + 48, y + 42, BLUE, 5);
  line(x + 48, y + 42, x + 82, y + 8, BLUE, 5);
  fillCircle(x + 82, y + 8, 6, GOLD);
}

function drawBus(x: number, y: number): void {
  fillRect(x, y + 12, 92, 38, GOLD);
  strokeRect(x, y + 12, 92, 38, INK, 3);
  fillRect(x + 8, y + 19, 16, 13, BLUE);
  fillRect(x + 30, y + 19, 16, 13, BLUE);
  fillRect(x + 52, y + 19, 16, 13, BLUE);
  fillCircle(x + 22, y + 54, 8, INK);
  fillCircle(x + 72, y + 54, 8, INK);
  line(x + 68, y - 4, x + 88, y + 12, RED, 5);
  line(x + 88, y - 4, x + 68, y + 12, RED, 5);
}

function drawColumns(x: number, y: number): void {
  fillRect(x - 4, y, 100, 10, INK);
  fillRect(x - 4, y + 54, 100, 10, INK);
  for (let i = 0; i < 4; i++) fillRect(x + i * 24, y + 14, 10, 38, BLUE);
}

function drawChip(x: number, y: number): void {
  fillRect(x + 18, y + 14, 56, 42, INK);
  fillRect(x + 31, y + 26, 30, 18, GOLD);
  for (let i = 0; i < 4; i++) {
    fillRect(x + 24 + i * 13, y + 4, 5, 10, GRAY);
    fillRect(x + 24 + i * 13, y + 56, 5, 10, GRAY);
    fillRect(x + 6, y + 18 + i * 11, 12, 5, GRAY);
    fillRect(x + 74, y + 18 + i * 11, 12, 5, GRAY);
  }
}

function drawWaves(x: number, y: number): void {
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 5; i++) {
      line(x + i * 34, y + row * 18 + 8, x + i * 34 + 17, y + row * 18, BLUE, 5);
      line(x + i * 34 + 17, y + row * 18, x + i * 34 + 34, y + row * 18 + 8, BLUE, 5);
    }
  }
}

function storyPanel(
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  headline: string[],
  body: string[],
  icon: (x: number, y: number) => void,
): void {
  panel(x, y, w, h);
  tag(label, x + 16, y + 14, RED);
  icon(x + w - 112, y + 16);
  drawLines(headline, x + 16, y + 52, 3, INK, 4);
  drawLines(body, x + 16, y + 52 + headline.length * 25 + 12, 2, INK, 4);
}

fillRect(0, 0, W, H, PAPER);
strokeRect(24, 24, W - 48, H - 48, INK, 4);
fillRect(36, 36, W - 72, 112, WHITE);
strokeRect(36, 36, W - 72, 112, INK, 3);
drawCentered("THE WORLD TODAY", 52, 6, INK);
drawCentered("THURSDAY 3 DECEMBER 2026", 104, 2, RED);
drawText("ONE DAY IN WORLD NEWS", 48, 124, 2, GRAY);
drawText("SIX STORIES", 842, 124, 2, GRAY);

panel(36, 164, 952, 196);
tag("ASIA", 56, 182, RED);
drawFlags(56, 218);
drawLines(["XI AND KIM PLEDGE", "DEEPER TIES"], 332, 190, 4, INK, 6);
drawLines(
  [
    "KIM JONG UN MADE HIS FIRST",
    "STATE VISIT TO CHINA AS XI",
    "JINPING VOWED CLOSER STRATEGIC",
    "COOPERATION AMID GLOBAL STRAIN.",
  ],
  332,
  262,
  2,
  INK,
  4,
);

storyPanel(
  36,
  376,
  466,
  196,
  "MARKETS",
  ["BUFFETT DIES", "AT 96"],
  ["THE BERKSHIRE HATHAWAY", "BUILDER DREW GLOBAL TRIBUTES;", "LITTLE NEAR-TERM CHANGE IS", "EXPECTED AT THE CONGLOMERATE."],
  drawChart,
);
storyPanel(
  522,
  376,
  466,
  196,
  "EUROPE",
  ["RUSSIAN STRIKES", "KILL 14"],
  ["KYIV LOST EIGHT PEOPLE AND A", "KHARKIV BUS STATION SIX; THREE", "MORE DEATHS ELSEWHERE LIFTED", "UKRAINE'S TOLL TO 17."],
  drawBus,
);
storyPanel(
  36,
  588,
  466,
  196,
  "INDIA",
  ["INDIA WEIGHS A", "BIGGER PARLIAMENT"],
  ["AFTER A 363-166 LOK SABHA VOTE,", "THE UPPER HOUSE DEBATED AN", "850-SEAT CEILING AND 33% WOMEN'S", "RESERVATION."],
  drawColumns,
);
storyPanel(
  522,
  588,
  466,
  196,
  "TECH",
  ["HUANG FACES", "CAPITOL HEAT"],
  ["NVIDIA'S CHIEF ENDED A 12-HOUR", "CLOSED-DOOR INTERVIEW WITH", "LAWMAKERS STILL FRUSTRATED AS", "THE PROBE WIDENED."],
  drawChip,
);

panel(36, 800, 952, 156);
tag("WEATHER", 56, 818, BLUE);
drawWaves(790, 824);
drawLines(["CALIFORNIA COUNTS FLOOD DAMAGE"], 56, 856, 3, INK, 4);
drawLines(
  [
    "THOUSAND OAKS TOPPED 10 INCHES OF RAIN. CREWS RESCUED DOZENS ACROSS",
    "LOS ANGELES AND VENTURA COUNTIES; ONE MAN REMAINED MISSING AND",
    "PRESUMED DEAD AFTER A DEBRIS FLOW STRUCK A HOME.",
  ],
  56,
  896,
  2,
  INK,
  4,
);
drawCentered("REPORTED 3 DECEMBER 2026 - AP - REUTERS - REGIONAL PRESS", 970, 2, GRAY);

const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    const rowStart = y * (W * 3 + 1);
    raw[rowStart] = 0;
    raw.set(pixels.subarray(y * W * 3, (y + 1) * W * 3), rowStart + 1);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([signature, chunk("IHDR", ihdr), chunk("IDAT", idat), chunk("IEND", Buffer.alloc(0))]);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/entry.png`, encodePng());
