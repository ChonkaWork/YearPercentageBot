import { UK } from '../../content/uk';
import { gameAudio } from '../../game/audioHost';
import { hasResumable, startSolo } from '../../game/sessionHost';
import { useGame } from '../../state';
import { Logo } from '../components/Logo';

export function TitleScreen() {
  const nav = useGame((s) => s.nav);
  const click = (): void => gameAudio.playSfx('click');
  return (
    <div className="screen title-screen" data-testid="title-screen">
      <div className="screen-inner">
        <Logo />
        <div className="subtitle">{UK.subtitle}</div>
        <p className="tagline">{UK.tagline}</p>
        <div className="menu-col">
          <button className="btn primary" data-testid="btn-together" onClick={() => { click(); nav('lobby'); }}>{UK.btnTogether}</button>
          <button className="btn" data-testid="btn-solo" onClick={() => { click(); startSolo(); }}>{UK.btnSolo}</button>
          {hasResumable() && (
            <button className="btn" data-testid="btn-resume" onClick={() => { click(); startSolo({ resume: true }); }}>{UK.btnResume}</button>
          )}
          <button className="btn quiet" data-testid="btn-howto" onClick={() => { click(); nav('howto'); }}>{UK.btnHowTo}</button>
          <button className="btn quiet" data-testid="btn-settings" onClick={() => { click(); nav('settings'); }}>{UK.btnSettings}</button>
        </div>
      </div>
    </div>
  );
}
