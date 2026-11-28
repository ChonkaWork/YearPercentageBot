import { useMemo, useState } from 'react';
import { enterFullscreen, fullscreenSupported, isTouchDevice } from '../../platform';
import { useGame } from '../../state';
import { Button, Icon, ScreenFrame } from '../components/common';
import { CampaignBrowser } from '../components/CampaignBrowser';
import { useEnv } from '../env';
import { defaultTrack, trackVMs } from '../model';

export function CampaignScreen(): JSX.Element {
  const { content } = useEnv();
  const nav = useGame((s) => s.nav);
  const profile = useGame((s) => s.profile);
  const autoFs = useGame((s) => s.settings.autoFullscreen);
  const requestRace = useGame((s) => s.requestRace);
  const lastRequest = useGame((s) => s.raceRequest);
  const results = profile.results;

  const [selected, setSelected] = useState(() => defaultTrack(content, results, lastRequest?.trackId ?? null));
  const sel = useMemo(() => {
    const def = content.getTrack(selected);
    return trackVMs(content, results, def.region).find((t) => t.id === selected) ?? null;
  }, [content, results, selected]);

  const stars = content.totalStars(results);
  const max = content.tracks.length * 3;

  const start = (): void => {
    if (!sel || !sel.unlocked) return;
    if (autoFs && isTouchDevice() && fullscreenSupported()) void enterFullscreen();
    requestRace(selected, 'solo');
  };

  return (
    <ScreenFrame
      testid="campaign-screen"
      title="Campaign"
      onBack={() => nav('title')}
      right={
        <>
          <span className="chip chip-amber total-stars" data-testid="total-stars" data-stars={stars}>
            <span className="star-glyph">{'★'}</span> {stars} / {max}
          </span>
          <span className="chip hide-narrow" title="Glow badges">
            {content.totalBadges(results)} glow
          </span>
        </>
      }
    >
      <div className="campaign-scroll scroll-y">
        <CampaignBrowser results={results} selected={selected} onSelect={setSelected} />
      </div>
      <footer className="start-bar panel">
        <div className="start-info">
          <span className="eyebrow">{sel ? `${content.getRegion(sel.def.region).name} / ${sel.def.index}` : ''}</span>
          <span className="start-name display">{sel?.def.name}</span>
        </div>
        {sel && !sel.unlocked ? (
          <span className="start-locked">
            <Icon name="lock" /> {sel.lockReason}
          </span>
        ) : (
          <span className="start-car muted hide-narrow">Best with {sel?.recommendedCar}</span>
        )}
        <Button variant="primary" size="lg" data-testid="btn-start-race" disabled={!sel || !sel.unlocked} onClick={start}>
          Start race
        </Button>
      </footer>
    </ScreenFrame>
  );
}
