// Short names for tiles. Derived from the card names in cards.json; a few that would clash are written out here.
import { card, emp } from '../content/cards';

const STAFF_SHORT: Record<string, string> = {
  pam_rec: 'Пем', pam_art: 'Пем-мал.', ryan_temp: 'Раян', ryan_corp: 'Раян-корп.', kevin: 'Кевін', kevin_bar: 'Кевін-бар',
  dwight: 'Двайт', dwight_mgr: 'Двайт-мен.', michael: 'Майкл', forklift: 'Майкл-кар', scarn: 'Скарн', bob_vance: 'Боб Венс',
  prison_mike: 'Майк', packer: 'Пекер', charles: 'Чарльз', robert: 'Роберт', david: 'Девід', jo: 'Джо', karen: 'Карен',
};
const CARD_SHORT: Record<string, string> = {
  coffee: 'Кава', spam: 'Спам', bonus: 'Премія', pretzel: 'Крендель', client: 'Клієнт', training: 'Тренінг', report: 'Звіт',
  reminder: 'Нагадую', petty: 'Каса', party: 'Корпоратив', invoice: 'Накладна', deadline: 'Дедлайн', dundie: 'Данді',
  confroom: 'Усі разом', sicknote: 'Довідка', complaint: 'Скарга', firedrill: 'Тривога', wuphf: 'Сповіщення',
};

export function staffShort(id: string): string {
  return STAFF_SHORT[id] ?? emp(id).name.split(',')[0].split(' ')[0];
}
export function cardShort(id: string): string {
  return CARD_SHORT[id] ?? card(id).name.split(' ')[0];
}
