// The campaign of the household (docs/PLAN.md 7.3): one file beside the rooms, `.rooms/campaign.json` = { v: 1, campaign }.
// Written at once after a win, so that it survives a hub that is closed by its window. A damaged file is set aside as
// `campaign.bad.json` and a new campaign begins; nothing here ever throws into the hub.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { isCampaign, mergeCampaign, newCampaign } from '../src/content/nights.ts';
import type { Campaign } from '../src/shared/types.ts';

export const CAMPAIGN_FILE = 'campaign.json';
export const CAMPAIGN_BAD_FILE = 'campaign.bad.json';

export const sameCampaign = (a: Campaign, b: Campaign): boolean => JSON.stringify(a) === JSON.stringify(b);

export class CampaignStore {
  private current: Campaign = newCampaign();
  /** false with --no-save, and when the file is there but cannot be read: it is never overwritten then. */
  private writable: boolean;

  constructor(private readonly dir: string | null = null, private readonly log: (line: string) => void = (l) => console.error(l)) {
    this.writable = dir !== null;
    if (dir !== null) this.load(dir);
  }

  get value(): Campaign { return this.current; }

  /** Takes the better of the household's campaign and this one, night by night, and saves it if that changed anything. */
  merge(other: Campaign): Campaign {
    const merged = mergeCampaign(this.current, other);
    if (!sameCampaign(merged, this.current)) {
      this.current = merged;
      this.save();
    }
    return this.current;
  }

  private load(dir: string): void {
    const file = join(dir, CAMPAIGN_FILE);
    let text: string;
    try {
      text = readFileSync(file, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.writable = false;
        this.log(`campaign file cannot be read, it is left alone: ${err instanceof Error ? err.message : String(err)}`);
      }
      return;
    }
    try {
      const raw = JSON.parse(text) as { v?: unknown; campaign?: unknown } | null;
      if (raw?.v === 1 && isCampaign(raw.campaign)) {
        this.current = raw.campaign;
        return;
      }
    } catch {
      /* damaged: below */
    }
    this.log(`campaign file is damaged, set aside as ${CAMPAIGN_BAD_FILE}; a new campaign begins`);
    try {
      renameSync(file, join(dir, CAMPAIGN_BAD_FILE));
    } catch (err) {
      this.writable = false;
      this.log(`it could not be renamed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private save(): void {
    if (!this.writable || this.dir === null) return;
    try {
      mkdirSync(this.dir, { recursive: true });
      const file = join(this.dir, CAMPAIGN_FILE);
      writeFileSync(`${file}.tmp`, JSON.stringify({ v: 1, campaign: this.current }));
      renameSync(`${file}.tmp`, file);
    } catch (err) {
      this.log(`campaign not saved: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
