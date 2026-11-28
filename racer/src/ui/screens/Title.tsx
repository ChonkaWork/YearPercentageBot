import { useGame } from '../../state';
import { enterFullscreen, exitFullscreen, fullscreenSupported, isFullscreen } from '../../platform';
import { DuskBackdrop } from '../components/DuskBackdrop';
import { Button, Icon } from '../components/common';
import { useEnv } from '../env';

export function TitleScreen(): JSX.Element {
  const nav = useGame((s) => s.nav);
  const profile = useGame((s) => s.profile);
  const { content } = useEnv();
  const stars = content.totalStars(profile.results);
  const badges = content.totalBadges(profile.results);
  const maxStars = content.tracks.length * 3;
  const fs = fullscreenSupported();

  return (
    <div className="screen title-screen" data-testid="title-screen">
      <DuskBackdrop />
      <div className="title-top">
        <button type="button" className="nick-chip" data-testid="nickname-chip" onClick={() => nav('settings')} aria-label="Edit nickname">
          <span className="nick-avatar">{Array.from(profile.nickname)[0]?.toUpperCase() ?? '?'}</span>
          <span className="nick-name">{profile.nickname}</span>
        </button>
        <div className="spacer" />
        {fs ? (
          <Button
            iconOnly
            variant="ghost"
            data-testid="btn-fullscreen"
            aria-label="Toggle fullscreen"
            onClick={() => {
              if (isFullscreen()) void exitFullscreen();
              else void enterFullscreen();
            }}
          >
            <Icon name="fullscreen" />
          </Button>
        ) : null}
      </div>

      <div className="title-main">
        <div className="wordmark" role="heading" aria-level={1} aria-label="Afterglow Rally">
          <span className="wm-top display">Afterglow</span>
          <span className="wm-bottom display">
            <i className="wm-bar" />
            Rally
            <i className="wm-bar" />
          </span>
        </div>
        <nav className="title-menu" aria-label="Main menu">
          <Button variant="primary" size="lg" data-testid="btn-campaign" onClick={() => nav('campaign')}>
            Campaign
          </Button>
          <Button variant="magenta" size="lg" data-testid="btn-multiplayer" onClick={() => nav('multiplayer')}>
            Play together
          </Button>
          <Button size="lg" data-testid="btn-garage" onClick={() => nav('garage')}>
            Garage
          </Button>
          <Button size="lg" data-testid="btn-settings" onClick={() => nav('settings')}>
            Settings
          </Button>
        </nav>
        <p className="title-stats">
          <span className="star-glyph">{'★'}</span> {stars}/{maxStars} stars <i /> {badges} glow {badges === 1 ? 'badge' : 'badges'}
        </p>
      </div>
    </div>
  );
}
