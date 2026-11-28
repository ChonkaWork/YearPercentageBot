// LAN address discovery and the start banner (PLAN 3.11).
import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';

export type InterfaceTable = Record<string, NetworkInterfaceInfo[] | undefined>;

export function isPrivateIPv4(ip: string): boolean {
  return /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}

/** Every non-internal IPv4 address as http://ip:port/, private ranges first (stable otherwise). */
export function lanUrls(port: number, table: InterfaceTable = networkInterfaces()): string[] {
  const ips: string[] = [];
  for (const list of Object.values(table)) {
    for (const a of list ?? []) {
      const family = a.family as string | number;
      if ((family === 'IPv4' || family === 4) && !a.internal && !ips.includes(a.address)) ips.push(a.address);
    }
  }
  const ranked = ips.map((ip, i) => ({ ip, i, p: isPrivateIPv4(ip) ? 0 : 1 }));
  ranked.sort((a, b) => a.p - b.p || a.i - b.i);
  return ranked.map((r) => `http://${r.ip}:${port}/`);
}

/** `qr` is the pre-rendered QR text of the first URL (or null with --no-qr). */
export function bannerLines(urls: readonly string[], port: number, qr: string | null = null): string[] {
  const lines = ['', '  AFTERGLOW RALLY', ''];
  if (urls.length === 0) {
    lines.push(`  http://localhost:${port}/`, '', '  No Wi-Fi / LAN address found: connect this computer to your network.');
  } else {
    for (const u of urls) lines.push(`  ${u}`);
  }
  if (qr) lines.push('', ...qr.replace(/\n+$/, '').split('\n').map((l) => `  ${l}`));
  lines.push('', '  Both phones must be on this Wi-Fi.');
  lines.push('  If the page does not load: allow Node through the firewall, and check that the router does not');
  lines.push('  isolate Wi-Fi clients (AP / client isolation).');
  lines.push('  Keep this window open while you play.', '');
  return lines;
}
