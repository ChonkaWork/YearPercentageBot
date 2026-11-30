// `?gallery`: every pysanka at 52 and 150 px, five per row by family; then jars, wax, signs, pips, card backs and the patrons.
import { CARDS, MOTIFS, PATRONS } from '../content/cards.ts';
import { MOTIF_UK, PATRON_UK, TOKEN_UK, UK, cardName } from '../content/uk.ts';
import { COLORS, TOKENS } from '../shared/types.ts';
import { CardBack } from './CardBack.tsx';
import { BasketIcon, CloseIcon, HandIcon, HelpIcon, HourglassIcon, LogIcon, PeekIcon, Sign, Star, TickIcon } from './Icons.tsx';
import { Jar, Pip } from './Jar.tsx';
import { PatronFace } from './PatronFace.tsx';
import { Pysanka } from './Pysanka.tsx';

export function Gallery() {
  return (
    <div className="gallery" data-testid="gallery">
      <h1>{UK.appTitle}: писанки</h1>
      <section className="gal-family">
        <h2>Барвники, віск, знаки</h2>
        <div className="gal-row">
          {TOKENS.map((t) => (
            <figure key={t} className="gal-egg">
              <Jar kind={t} size={52} /><Jar kind={t} size={44} empty /><Jar kind={t} size={20} />
              <Pip token={t} n={3} /><Pip token={t} n={2} wish tick /><Pip token={t} n={2} hollow />
              <Sign token={t} size={24} />
              <figcaption>{TOKEN_UK[t].name} · {TOKEN_UK[t].sign}</figcaption>
            </figure>
          ))}
        </div>
        <div className="gal-row">
          <Star n={5} size={36} /><Star n={12} size={36} /><Star size={36} />
          <CardBack tier={1} w={52} h={80} /><CardBack tier={2} w={52} h={80} /><CardBack tier={3} w={52} h={100} />
          <BasketIcon size={32} /><LogIcon size={32} /><HelpIcon size={32} /><CloseIcon size={32} /><TickIcon size={32} /><HandIcon size={32} /><HourglassIcon size={32} /><PeekIcon size={32} />
          <Pysanka card={CARDS[0]} size={80} faceDown />
        </div>
      </section>
      <section className="gal-family">
        <h2>{UK.patronsTitle}</h2>
        <div className="gal-row">
          {PATRONS.map((p) => (
            <figure key={p.id} className="gal-egg">
              <PatronFace id={p.id} size={96} /><PatronFace id={p.id} size={40} />
              <figcaption>{PATRON_UK[p.id].name}</figcaption>
            </figure>
          ))}
        </div>
      </section>
      {MOTIFS.map((m) => (
        <section key={m.id} className="gal-family">
          <h2>{MOTIF_UK[m.id].name} <small>ярус {m.tier} · слава {m.points}</small></h2>
          <div className="gal-row">
            {COLORS.map((c) => {
              const card = CARDS.find((x) => x.id === `${m.letter}-${c}`)!;
              return (
                <figure key={c} className="gal-egg" data-testid={`gal-${card.id}`}>
                  <Pysanka card={card} size={150} title={cardName(m.id, c)} />
                  <Pysanka card={card} size={52} />
                  <figcaption>{TOKEN_UK[c].card}</figcaption>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
