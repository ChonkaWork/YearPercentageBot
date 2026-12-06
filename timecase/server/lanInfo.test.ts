import type { NetworkInterfaceInfo } from 'node:os';
import { describe, expect, it } from 'vitest';
import { bannerLines, BANNER_HELP, BANNER_TITLE, isPrivateIPv4, lanUrls, type InterfaceTable } from './lanInfo.ts';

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
    expect(lanUrls(5271, table)).toEqual(['http://192.168.1.20:5271/']);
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
    expect(() => lanUrls(5271)).not.toThrow();
  });
});

describe('bannerLines (docs/PLAN.md 8)', () => {
  it('lists the title, every URL, the QR and the three Ukrainian help lines', () => {
    const text = bannerLines(['http://192.168.1.2:5271/', 'http://10.0.0.2:5271/'], 5271, '##\n# \n').join('\n');
    expect(text).toContain('ТРИНАДЦЯТИЙ УДАР');
    expect(text).toContain('  http://192.168.1.2:5271/');
    expect(text).toContain('  http://10.0.0.2:5271/');
    expect(text).toContain('  ##');
    expect(text).toContain('Обидва телефони мають бути в цій самій мережі Wi-Fi.');
    expect(text).toContain('Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).');
    expect(text).toContain('Не закривайте це вікно, поки граєте.');
    expect(text.indexOf('  ##')).toBeGreaterThan(text.indexOf('10.0.0.2'));
    expect(text.indexOf('Обидва телефони')).toBeGreaterThan(text.indexOf('  ##'));
  });

  it('uses the exact docs/PLAN.md 8 strings', () => {
    expect(BANNER_TITLE).toBe('ТРИНАДЦЯТИЙ УДАР');
    expect(BANNER_HELP).toEqual([
      'Обидва телефони мають бути в цій самій мережі Wi-Fi.',
      'Якщо сторінка не відкривається: дозвольте Node у брандмауері та перевірте, що роутер не ізолює Wi-Fi-клієнтів (AP isolation).',
      'Не закривайте це вікно, поки граєте.',
    ]);
  });

  it('works without a QR, and without any address shows the localhost URL', () => {
    expect(bannerLines(['http://192.168.1.2:1/'], 1).join('\n')).not.toContain('##');
    const none = bannerLines([], 4000).join('\n');
    expect(none).toContain('http://localhost:4000/');
    expect(none).toContain('Не знайдено адреси Wi-Fi');
  });
});
