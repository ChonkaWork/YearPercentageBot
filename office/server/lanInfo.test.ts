import type { NetworkInterfaceInfo } from 'node:os';
import { describe, expect, it } from 'vitest';
import { HUB } from '../src/content/uk.ts';
import { bannerLines, isPrivateIPv4, lanUrls, type InterfaceTable } from './lanInfo.ts';

function nic(address: string, o: Record<string, unknown> = {}): NetworkInterfaceInfo {
  return { address, netmask: '255.255.255.0', family: 'IPv4', mac: '00:00:00:00:00:00', internal: false, cidr: `${address}/24`, ...o } as NetworkInterfaceInfo;
}

describe('lanUrls', () => {
  it('keeps only external IPv4 addresses', () => {
    const table: InterfaceTable = {
      lo: [nic('127.0.0.1', { internal: true })],
      wlan0: [nic('192.168.1.20'), { ...nic('fe80::1'), family: 'IPv6' } as NetworkInterfaceInfo],
      empty: undefined,
    };
    expect(lanUrls(5221, table)).toEqual(['http://192.168.1.20:5221/']);
  });

  it('accepts the numeric family some Node versions report', () => {
    const table: InterfaceTable = { eth0: [{ ...nic('10.0.0.5'), family: 4 } as unknown as NetworkInterfaceInfo] };
    expect(lanUrls(1, table)).toEqual(['http://10.0.0.5:1/']);
  });

  it('puts private ranges first and keeps interface order otherwise', () => {
    const table: InterfaceTable = {
      tailscale: [nic('100.64.0.9')],
      docker: [nic('172.17.0.1')],
      wifi: [nic('192.168.0.7')],
      vpn: [nic('203.0.113.5')],
      lan: [nic('10.1.2.3')],
      odd: [nic('172.32.0.1')], // outside 172.16/12
    };
    expect(lanUrls(8080, table)).toEqual([
      'http://172.17.0.1:8080/',
      'http://192.168.0.7:8080/',
      'http://10.1.2.3:8080/',
      'http://100.64.0.9:8080/',
      'http://203.0.113.5:8080/',
      'http://172.32.0.1:8080/',
    ]);
  });

  it('drops duplicates and handles an empty table', () => {
    const table: InterfaceTable = { a: [nic('192.168.1.2')], b: [nic('192.168.1.2')] };
    expect(lanUrls(1, table)).toEqual(['http://192.168.1.2:1/']);
    expect(lanUrls(1, {})).toEqual([]);
  });

  it('classifies private ranges', () => {
    for (const ip of ['192.168.0.1', '10.255.0.1', '172.16.0.1', '172.31.255.255']) expect(isPrivateIPv4(ip), ip).toBe(true);
    for (const ip of ['172.15.0.1', '172.32.0.1', '8.8.8.8', '100.64.0.1', '169.254.1.1']) expect(isPrivateIPv4(ip), ip).toBe(false);
  });

  it('defaults to the real interface table without throwing', () => {
    expect(() => lanUrls(5221)).not.toThrow();
  });
});

describe('bannerLines (PLAN 7.3)', () => {
  it('lists the banner, every URL, the QR and the help line from HUB', () => {
    const text = bannerLines(['http://192.168.1.2:5221/', 'http://10.0.0.2:5221/'], 5221, '##\n# \n').join('\n');
    expect(text).toContain(HUB.banner);
    expect(text).toContain(HUB.open);
    expect(text).toContain('  http://192.168.1.2:5221/');
    expect(text).toContain(`  ${HUB.or} http://10.0.0.2:5221/`);
    expect(text).toContain('  ##');
    expect(text).toContain(HUB.sameWifi);
    expect(text.indexOf('  ##')).toBeGreaterThan(text.indexOf('10.0.0.2'));
    expect(text.indexOf(HUB.sameWifi)).toBeGreaterThan(text.indexOf('  ##'));
  });

  it('works without a QR, and without any address shows the localhost URL', () => {
    expect(bannerLines(['http://192.168.1.2:1/'], 1).join('\n')).not.toContain('##');
    const none = bannerLines([], 4000).join('\n');
    expect(none).toContain('http://localhost:4000/');
    expect(none).toContain('Не знайдено адреси Wi-Fi');
  });
});
