// One sprite sheet with every glyph, gradient and the hut. Mounted once; cells reference it with <use>.
// Glyphs live in a 40x40 box and use at most a handful of path nodes each (docs/PLAN.md 8.2).
import type { ReactElement } from 'react';

export const sym = (id: string): string => `#sw-${id}`;

export function Sprites(): ReactElement {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true" focusable="false" data-testid="sprites">
      <defs>
        <radialGradient id="sw-wisp-halo"><stop offset="0" stopColor="#e3ef6b" stopOpacity=".75" /><stop offset=".45" stopColor="#e3ef6b" stopOpacity=".28" /><stop offset="1" stopColor="#e3ef6b" stopOpacity="0" /></radialGradient>
        <radialGradient id="sw-glow-mush"><stop offset="0" stopColor="#ff9a6a" stopOpacity=".38" /><stop offset="1" stopColor="#ff9a6a" stopOpacity="0" /></radialGradient>
        <radialGradient id="sw-fog"><stop offset="0" stopColor="#dfe8e2" stopOpacity=".42" /><stop offset="1" stopColor="#dfe8e2" stopOpacity="0" /></radialGradient>
        <radialGradient id="sw-window"><stop offset="0" stopColor="#e3ef6b" stopOpacity=".9" /><stop offset="1" stopColor="#e3ef6b" stopOpacity="0" /></radialGradient>
        <linearGradient id="sw-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2723" /><stop offset="1" stopColor="#121a18" /></linearGradient>

        {/* ---- bog ---- */}
        <symbol id="sw-puddle" viewBox="0 0 40 40"><ellipse cx="20" cy="24" rx="16" ry="8" fill="#2b3619" /><ellipse cx="14" cy="22" rx="5.5" ry="2" fill="#6f8340" opacity=".55" /><ellipse cx="27" cy="27" rx="3" ry="1.2" fill="#6f8340" opacity=".35" /></symbol>
        <symbol id="sw-cattail" viewBox="0 0 40 40"><path d="M13 38Q12 22 15 8M23 38Q25 24 21 13" stroke="#7a8a3f" strokeWidth="2" fill="none" strokeLinecap="round" /><rect x="12" y="6" width="6" height="13" rx="3" fill="#6e4a2a" /><rect x="19" y="11" width="5.5" height="11" rx="2.7" fill="#7b5632" /></symbol>
        <symbol id="sw-bubble" viewBox="0 0 40 40"><circle className="bubble" cx="20" cy="20" r="8" fill="#8ea35a" fillOpacity=".18" stroke="#9fb468" strokeWidth="1.6" /><circle cx="17" cy="17" r="2" fill="#dfe8b0" opacity=".7" /><circle cx="29" cy="30" r="3" fill="none" stroke="#9fb468" strokeWidth="1.2" /></symbol>

        {/* ---- wood ---- */}
        <symbol id="sw-mushroom" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="url(#sw-glow-mush)" /><rect x="16" y="21" width="8" height="14" rx="3.5" fill="#e6dcc0" /><path d="M5 23Q20 0 35 23Z" fill="#b4533b" /><circle cx="14" cy="17" r="2.3" fill="#f2e4cc" /><circle cx="24" cy="13.5" r="2.7" fill="#f2e4cc" /><circle cx="29" cy="19.5" r="1.6" fill="#f2e4cc" /></symbol>
        <symbol id="sw-stump" viewBox="0 0 40 40"><path d="M8 18V32Q20 38 32 32V18Z" fill="#4a3a28" /><ellipse cx="20" cy="18" rx="12" ry="5.5" fill="#8a6f4c" /><ellipse cx="20" cy="18" rx="7" ry="3" fill="none" stroke="#5e4930" strokeWidth="1.3" /><ellipse cx="20" cy="18" rx="2.6" ry="1.1" fill="none" stroke="#5e4930" strokeWidth="1.1" /></symbol>
        <symbol id="sw-fern" viewBox="0 0 40 40"><path d="M20 38Q19 22 22 4M20 30Q10 28 5 20M20 24Q30 22 34 15M20 18Q12 16 9 10M21 12Q28 10 31 5" stroke="#4f9a5a" strokeWidth="2.4" fill="none" strokeLinecap="round" /></symbol>

        {/* ---- moor ---- */}
        <symbol id="sw-heather" viewBox="0 0 40 40"><path d="M20 38Q19 24 20 10M20 28Q14 24 12 16M20 24Q26 20 28 13" stroke="#5f7a3f" strokeWidth="2" fill="none" strokeLinecap="round" /><circle cx="20" cy="8" r="3.6" fill="#c59ad8" /><circle cx="12" cy="14" r="3.2" fill="#d4aee4" /><circle cx="28" cy="11.5" r="3.2" fill="#b684ca" /></symbol>
        <symbol id="sw-tuft" viewBox="0 0 40 40"><path d="M8 36Q10 22 12 12M16 36Q18 20 20 8M24 36Q24 22 29 14M31 36Q31 28 34 22" stroke="#9aa862" strokeWidth="2.4" fill="none" strokeLinecap="round" /></symbol>
        <symbol id="sw-stone" viewBox="0 0 40 40"><path d="M5 31Q4 19 14 15Q26 10 34 21Q37 28 33 32Q20 35 5 31Z" fill="#8f8793" /><path d="M12 20Q18 15 26 17" stroke="#b5aeb8" strokeWidth="2" fill="none" strokeLinecap="round" /><path d="M20 33Q28 33 33 31" stroke="#6b6470" strokeWidth="2" fill="none" /></symbol>

        {/* ---- lake ---- */}
        <symbol id="sw-ripple" viewBox="0 0 40 40"><g className="ripple"><path d="M4 18Q12 10 20 18T36 18" stroke="#7fb4c1" strokeWidth="2.2" fill="none" strokeLinecap="round" /><path d="M8 29Q15 22 22 29T35 28" stroke="#6ba0ad" strokeWidth="2" fill="none" strokeLinecap="round" /></g></symbol>
        <symbol id="sw-lily" viewBox="0 0 40 40"><path d="M20 20L33 14Q38 26 28 33Q16 38 8 28Q5 17 20 20Z" fill="#3f8a62" /><path d="M20 20L33 14" stroke="#1f4654" strokeWidth="1.6" /><circle cx="15" cy="25" r="2.4" fill="#e8b4c6" /></symbol>
        <symbol id="sw-fogwisp" viewBox="0 0 40 40"><ellipse cx="20" cy="22" rx="19" ry="9" fill="url(#sw-fog)" /><ellipse cx="14" cy="16" rx="11" ry="5" fill="url(#sw-fog)" /></symbol>

        {/* ---- grave ---- */}
        <symbol id="sw-gravestone" viewBox="0 0 40 40"><path d="M9 37V16Q9 5 20 5Q31 5 31 16V37Z" fill="#a2aaae" /><path d="M9 37H31" stroke="#6d7479" strokeWidth="3" /><path d="M20 12V24M15 17H25" stroke="#6d7479" strokeWidth="2.4" strokeLinecap="round" /></symbol>
        <symbol id="sw-cross" viewBox="0 0 40 40"><g transform="rotate(-14 20 24)"><rect x="17.5" y="4" width="5" height="33" rx="1.5" fill="#9aa2a6" /><rect x="9" y="12" width="22" height="5" rx="1.5" fill="#9aa2a6" /></g></symbol>
        <symbol id="sw-crow" viewBox="0 0 40 40"><path d="M6 28Q8 14 21 15Q31 16 33 26Q34 31 27 33L14 33Q7 33 6 28Z" fill="#15181c" /><path d="M31 21L38 24L31 26Z" fill="#c9a24a" /><circle cx="27" cy="21" r="1.4" fill="#e9eee9" /><path d="M16 33L15 38M23 33L24 38" stroke="#15181c" strokeWidth="1.8" /></symbol>

        {/* ---- garden ---- */}
        <symbol id="sw-furrows" viewBox="0 0 40 40"><path d="M2 10Q20 6 38 10M2 21Q20 17 38 21M2 32Q20 28 38 32" stroke="#4c3019" strokeWidth="3.4" fill="none" strokeLinecap="round" /></symbol>
        <symbol id="sw-pumpkin" viewBox="0 0 40 40"><ellipse cx="20" cy="25" rx="15" ry="11.5" fill="#d9822b" /><path d="M20 14.5Q15 24 20 36.5M12 16.5Q6 25 12 34M28 16.5Q34 25 28 34" stroke="#a85d17" strokeWidth="1.8" fill="none" /><path d="M20 15Q20 8 25 6" stroke="#58742f" strokeWidth="3" fill="none" strokeLinecap="round" /></symbol>
        <symbol id="sw-sprout" viewBox="0 0 40 40"><path d="M20 38V20" stroke="#6a8c3a" strokeWidth="2.6" strokeLinecap="round" /><path d="M20 24Q8 24 7 12Q18 12 20 24Z" fill="#7fb04a" /><path d="M20 20Q32 20 33 8Q22 9 20 20Z" fill="#93c25a" /></symbol>
        <symbol id="sw-scarecrow" viewBox="0 0 40 40"><path d="M20 12V38M5 20H35" stroke="#6e5232" strokeWidth="3" strokeLinecap="round" /><circle cx="20" cy="11" r="5" fill="#d8c28a" /><path d="M12 8H28L20 1Z" fill="#2c2418" /><path d="M5 20L2 26M35 20L38 26" stroke="#c9a24a" strokeWidth="2" /></symbol>

        {/* ---- the hut ---- */}
        <symbol id="sw-hut" viewBox="0 0 100 100">
          <path className="smoke" d="M62 24Q56 18 62 12Q68 6 62 0" stroke="#c8d5cd" strokeOpacity=".5" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M20 54L50 21L82 55Z" fill="#58422f" stroke="#2b1f15" strokeWidth="2" strokeLinejoin="round" />
          <rect x="60" y="24" width="8" height="14" fill="#3a2a1d" />
          <path d="M26 54H76L73 78H29Z" fill="#7a5d42" stroke="#2b1f15" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="50" cy="66" r="19" fill="url(#sw-window)" className="windowglow" />
          <rect x="43" y="59" width="14" height="14" rx="2" fill="#e3ef6b" stroke="#2b1f15" strokeWidth="1.8" />
          <path d="M50 59V73M43 66H57" stroke="#2b1f15" strokeWidth="1.2" />
          <path d="M38 78L33 94M62 78L67 94M33 94L24 95M67 94L76 95M33 94L30 99M67 94L70 99" stroke="#a8825a" strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </symbol>
      </defs>
    </svg>
  );
}
