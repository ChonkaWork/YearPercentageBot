import { useEffect, useMemo, useRef } from 'react';
import { audio } from '../../audio';
import type { Profile, TrackId } from '../../shared/types';
import { formatKm, formatTime } from '../format';
import { regionVMs, trackVMs, type RegionVM, type TrackVM } from '../model';
import { useEnv } from '../env';
import { Icon, PreviewCanvas, Stars } from './common';

type Results = Profile['results'];

export interface CampaignBrowserProps {
  results: Results;
  selected: TrackId;
  onSelect(id: TrackId): void;
  /** room pick mode: union of both players' unlocked-track masks */
  mask?: { a: number; b: number };
  /** small badges on cards, e.g. `{ 'ochre-1': 'HOST PICK' }` */
  tags?: Partial<Record<TrackId, string>>;
}

function RegionCard({ r, active, onClick }: { r: RegionVM; active: boolean; onClick(): void }): JSX.Element {
  const { previews } = useEnv();
  return (
    <button
      type="button"
      className={`region-card${active ? ' is-active' : ''}${r.unlocked ? '' : ' is-locked'}`}
      data-testid={`region-${r.id}`}
      data-active={active ? '1' : '0'}
      data-locked={r.unlocked ? '0' : '1'}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="region-thumb">
        <PreviewCanvas draw={(c) => previews.drawRegionThumb(c, r.id)} drawKey={r.id} w={240} h={110} label={r.name} />
        {r.unlocked ? null : (
          <span className="region-lock">
            <span className="lock-icon">
              <Icon name="lock" />
            </span>
            <span>
              {r.unlockStars} <span className="star-glyph">{'★'}</span>
            </span>
          </span>
        )}
      </span>
      <span className="region-name display">{r.name}</span>
      <span className="region-stars">
        {r.unlocked ? (
          <>
            <span className="star-glyph">{'★'}</span> {r.starsEarned}/{r.starsMax}
          </>
        ) : (
          <span className="muted">{r.starsNeeded} more to open</span>
        )}
      </span>
    </button>
  );
}

function TrackCard({ t, active, tag, onClick }: { t: TrackVM; active: boolean; tag?: string; onClick(): void }): JSX.Element {
  const { previews } = useEnv();
  return (
    <button
      type="button"
      className={`track-card${active ? ' is-active' : ''}${t.unlocked ? '' : ' is-locked'}`}
      data-testid={`track-${t.id}`}
      data-active={active ? '1' : '0'}
      data-locked={t.unlocked ? '0' : '1'}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="track-map">
        <PreviewCanvas draw={(c) => previews.drawTrackMinimap(c, t.def)} drawKey={t.id} w={120} h={120} label={`${t.def.name} map`} />
        <span className="track-no display">{t.def.index}</span>
      </span>
      <span className="track-main">
        <span className="track-title display">{t.def.name}</span>
        <span className="track-blurb">{t.def.blurb}</span>
        <span className="track-meta">
          {t.def.laps} laps <i /> {formatKm(t.lengthKm)} <i /> {t.weather}
        </span>
      </span>
      <span className="track-foot">
        {t.unlocked ? (
          <>
            <Stars value={t.stars} size={19} />
            {t.badge ? <span className="badge-pill" title="Glow badge">GLOW</span> : null}
            {t.coop ? <span className="badge-pill teal" title="Cleared together">CO-OP</span> : null}
            <span className="track-best">{t.bestTimeMs >= 0 ? formatTime(t.bestTimeMs) : `Rec. ${t.recommendedCar}`}</span>
          </>
        ) : (
          <span className="track-lock">
            <Icon name="lock" /> {t.lockReason}
          </span>
        )}
      </span>
      {tag ? <span className="track-tag">{tag}</span> : null}
    </button>
  );
}

/** Regions scroller plus the three tracks of the selected region. Controlled by `selected`. */
export function CampaignBrowser({ results, selected, onSelect, mask, tags }: CampaignBrowserProps): JSX.Element {
  const { content } = useEnv();
  const regions = useMemo(() => regionVMs(content, results), [content, results]);
  const regionId = content.getTrack(selected).region;
  const tracks = useMemo(() => trackVMs(content, results, regionId, mask), [content, results, regionId, mask]);
  const stripRef = useRef<HTMLDivElement>(null);

  // The mask (co-op) can open a region the owner's profile has not reached yet.
  const regionOpen = (r: RegionVM): RegionVM => {
    if (!mask) return r;
    const open = r.tracks.some((id) => content.trackFromMask(mask.a, mask.b, id));
    return open ? { ...r, unlocked: true, starsNeeded: 0 } : r;
  };

  useEffect(() => {
    const el = stripRef.current?.querySelector<HTMLElement>('[data-active="1"]');
    if (el && typeof el.scrollIntoView === 'function') el.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [regionId]);

  const pickRegion = (r: RegionVM): void => {
    if (r.id === regionId) return;
    const vms = trackVMs(content, results, r.id, mask);
    const open = vms.filter((t) => t.unlocked);
    const target = open.find((t) => t.stars === 0) ?? open[open.length - 1] ?? vms[0];
    onSelect(target.id);
  };

  return (
    <div className="campaign-browser">
      <div className="region-strip scroll-x" ref={stripRef} data-testid="region-strip">
        {regions.map((r0) => {
          const r = regionOpen(r0);
          return <RegionCard key={r.id} r={r} active={r.id === regionId} onClick={() => { audio.playSfx('click'); pickRegion(r); }} />;
        })}
      </div>
      <div className="region-blurb">
        <span className="display">{content.getRegion(regionId).name}</span>
        <span className="muted">{content.getRegion(regionId).tagline}</span>
      </div>
      <div className="track-list" data-testid="track-list">
        {tracks.map((t) => (
          <TrackCard key={t.id} t={t} active={t.id === selected} tag={tags?.[t.id]} onClick={() => { audio.playSfx('click'); onSelect(t.id); }} />
        ))}
      </div>
    </div>
  );
}
