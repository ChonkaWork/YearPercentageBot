// id → icon component. A missing id falls back to the department glyph and warns in dev (docs/PLAN.md 8.2).
import type { ComponentType } from 'react';
import * as K from './cards';
import type { IconProps } from './kit';
import * as S1 from './staff1';
import * as S2 from './staff2';
import * as S3 from './staff3';
import * as S4 from './staff4';
import * as S5 from './staff5';
import * as T from './tokens';

export const ART: Record<string, ComponentType<IconProps>> = {
  pam_rec: S1.PamRec, toby: S1.Toby, ryan_temp: S1.RyanTemp, meredith: S1.Meredith, phyllis: S1.Phyllis, roy: S1.Roy, oscar: S1.Oscar, stanley: S1.Stanley,
  jim: S2.Jim, kevin: S2.Kevin, erin: S2.Erin, creed: S2.Creed, lonny: S2.Lonny, gabe: S2.Gabe, kelly: S2.Kelly, andy: S2.Andy, jan: S2.Jan,
  dwight: S3.Dwight, angela: S3.Angela, darryl: S3.Darryl, holly: S3.Holly, ryan_corp: S3.RyanCorp, bob_vance: S3.BobVance, packer: S3.Packer, charles: S3.Charles, mose: S3.Mose, david: S3.David,
  pam_art: S4.PamArt, hide: S4.Hide, karen: S4.Karen, prison_mike: S4.PrisonMike, kevin_bar: S4.KevinBar, forklift: S4.Forklift,
  michael: S5.Michael, robert: S5.Robert, jo: S5.Jo, scarn: S5.Scarn, chad: S5.Chad, dwight_mgr: S5.DwightMgr,
  pallet: T.Pallet, cat: T.Cat, dane: T.Dane,
  coffee: K.Coffee, spam: K.Spam, bonus: K.Bonus, pretzel: K.Pretzel, client: K.Client, training: K.Training, report: K.Report, reminder: K.Reminder,
  petty: K.Petty, party: K.Party, invoice: K.Invoice, deadline: K.Deadline, dundie: K.Dundie, confroom: K.Confroom, sicknote: K.Sicknote,
  complaint: K.Complaint, firedrill: K.Firedrill, wuphf: K.Wuphf,
};
