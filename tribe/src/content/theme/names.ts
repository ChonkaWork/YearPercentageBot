// THE THEME LAYER, part 1: every name in the game (docs/PLAN.md 16 says what to replace for a re-theme).
// Two campfires of one invented river tribe. Everybody is known by a nickname that tells a small story about their habits.
// The jokes are about universal human things (food, sleep, stubbornness, family); nothing here refers to a real people.
import type { CardId, Role, TaskId } from '../../shared/types.ts';

export const GAME_NAME = 'Два вогнища';
export const GAME_TAGLINE = 'Гра на двох про плем\'я, де кожного звуть по заслугах';

export interface RoleText {
  one: string;        // «Човняр»
  many: string;       // «Човнярі»
  whom: string;       // accusative plural, after «Кличеш»: «човнярів»
  about: string;      // one line for the role sheet: what makes this role different (numbers only, no rule)
}
export const ROLE_UK: Record<Role, RoleText> = {
  r1: { one: 'Човняр', many: 'Човнярі', whom: 'човнярів', about: 'Їх найбільше, і до справи вони беруться по троє.' },
  r2: { one: 'Ткач', many: 'Ткачі', whom: 'ткачів', about: 'Без ковдри й вітрила нікуди: ткачі потрібні у великих справах.' },
  r3: { one: 'Кухар', many: 'Кухарі', whom: 'кухарів', about: 'Кухаря кличуть майже до кожної справи, хоч одного.' },
  r4: { one: 'Казкар', many: 'Казкарі', whom: 'казкарів', about: 'Їх найменше. Більше двох одразу не треба нікому.' },
  r5: { one: 'Вогняр', many: 'Вогнярі', whom: 'вогнярів', about: 'Де свято чи нічна справа, там вогнярі.' },
};

/** A nickname and, where the grammar of the nickname needs it, a hint for the portrait ('f' / 'm'; absent = any). */
export type Mood = 'calm' | 'sleepy' | 'smug' | 'grin' | 'oops' | 'talk' | 'grumpy';
/** `mood` picks the face (eyes, brows, mouth) so that it fits the nickname; absent = 'calm'. */
export interface PersonText { name: string; look?: 'f' | 'm'; mood?: Mood }

export const PEOPLE_UK: Record<CardId, PersonText> = {
  // r1, the boat people (14)
  p01: { name: 'Знову Забув Весло', mood: 'oops', look: 'm' },
  p02: { name: 'Гребе Не Туди', mood: 'oops' },
  p03: { name: 'Спить У Човні', mood: 'sleepy' },
  p04: { name: 'Сухий Лише Раз', mood: 'oops', look: 'm' },
  p05: { name: 'Знає Короткий Шлях', mood: 'smug' },
  p06: { name: 'Пливе Де Мілко', mood: 'grumpy' },
  p07: { name: 'Дірку Залатаю Потім', mood: 'oops' },
  p08: { name: 'Боїться Жаб', mood: 'oops' },
  p09: { name: 'Тихіша За Воду', look: 'f' },
  p10: { name: 'Сам Собі Капітан', mood: 'smug', look: 'm' },
  p11: { name: 'Третій День Смолить' },
  p12: { name: 'Обганяє Качок', mood: 'grin' },
  p13: { name: 'Пливе, Куди Несе' },
  p14: { name: 'Ще Один Заплив', mood: 'grin' },
  // r2, the weavers (13)
  p15: { name: 'Сама Знаю', mood: 'smug', look: 'f' },
  p16: { name: 'Ще Один Рядок', mood: 'talk' },
  p17: { name: 'Загубила Голку', mood: 'oops', look: 'f' },
  p18: { name: 'Усе Розпустить Наново' },
  p19: { name: 'Плете Язиком', mood: 'grin' },
  p20: { name: 'Спить Під Сімома Ковдрами', mood: 'sleepy' },
  p21: { name: 'Вузлик На Пам\'ять' },
  p22: { name: 'Так Не Носять', mood: 'smug' },
  p23: { name: 'Міряє Сім Разів', mood: 'smug' },
  p24: { name: 'Заплутався В Нитках', mood: 'oops', look: 'm' },
  p25: { name: 'Мені Не Холодно', mood: 'smug' },
  p26: { name: 'Позичила Й Забула', mood: 'oops', look: 'f' },
  p27: { name: 'Шиє Потемки' },
  // r3, the cooks (12)
  p28: { name: 'Дві Ложки Меду', mood: 'grin' },
  p29: { name: 'Солить Двічі' },
  p30: { name: 'Тільки Скуштую', mood: 'grin' },
  p31: { name: 'Добавки Не Буде', mood: 'grumpy' },
  p32: { name: 'З\'їв, Поки Ніс', mood: 'oops', look: 'm' },
  p33: { name: 'Хто Мив Казан', mood: 'talk' },
  p34: { name: 'Юшка Вчорашня', mood: 'grumpy' },
  p35: { name: 'Їсть Стоячи' },
  p36: { name: 'Ще Не Закипіло', mood: 'grumpy' },
  p37: { name: 'Рецепта Не Скаже', mood: 'smug' },
  p38: { name: 'Третя Вечеря', mood: 'grin' },
  p39: { name: 'Трошки Пригоріло', mood: 'oops' },
  // r4, the storytellers (10)
  p40: { name: 'Це Я Вже Розповідав', mood: 'talk', look: 'm' },
  p41: { name: 'Риба Була Отака', mood: 'grin' },
  p42: { name: 'Не Перебивай', mood: 'talk' },
  p43: { name: 'Чула Від Бабусі', mood: 'talk', look: 'f' },
  p44: { name: 'Кінець Забув', mood: 'oops', look: 'm' },
  p45: { name: 'Клянеться, Що Правда', mood: 'smug' },
  p46: { name: 'Коротко Не Вміє', mood: 'talk' },
  p47: { name: 'Сам Сміється Першим', mood: 'grin', look: 'm' },
  p48: { name: 'А Далі Завтра', mood: 'talk' },
  p49: { name: 'Шепоче На Все Плем\'я', mood: 'grin' },
  // r5, the fire keepers (11)
  p50: { name: 'Спить До Обіду', mood: 'sleepy' },
  p51: { name: 'Дрова Самі Прийдуть', mood: 'smug' },
  p52: { name: 'Дме Не З Того Боку', mood: 'oops' },
  p53: { name: 'Гріє Спину', mood: 'sleepy' },
  p54: { name: 'Воно Саме Згасло', mood: 'oops' },
  p55: { name: 'Ще Трошки Полежу', mood: 'sleepy' },
  p56: { name: 'Хто Взяв Кресало', mood: 'talk' },
  p57: { name: 'Обпікся Й Мовчить', mood: 'oops', look: 'm' },
  p58: { name: 'Дим Іде На Мене', mood: 'grumpy' },
  p59: { name: 'Перша Біля Вогню', mood: 'smug', look: 'f' },
  p60: { name: 'Мокрі Дрова Теж Дрова' },
};

/** The lure card (four identical ones). */
export const LURE_UK = {
  name: 'Медовий коржик',
  about: 'Пригости когось від сусіднього вогнища, і він перейде до тебе.',
};

export const TASK_UK: Record<TaskId, { name: string }> = {
  t01: { name: 'Латка на вітрило' },
  t02: { name: 'Ковдра для малечі' },
  t03: { name: 'Юшка на всіх' },
  t04: { name: 'Плітки за вечерею' },
  t05: { name: 'Дрова з того берега' },
  t06: { name: 'Човен з іменем' },
  t07: { name: 'Сітка на рибу' },
  t08: { name: 'Копчена риба' },
  t09: { name: 'Вечір страшних історій' },
  t10: { name: 'Нове вітрило' },
  t11: { name: 'Велика риболовля' },
  t12: { name: 'Навіс від дощу' },
  t13: { name: 'Вечеря з довгими промовами' },
  t14: { name: 'Велике вогнище' },
  t15: { name: 'Свято до ранку' },
  t16: { name: 'Великий човен під вітрилом' },
  t17: { name: 'Сніданок на плоту' },
  t18: { name: 'Чай під ковдрою' },
  t19: { name: 'Постіль для гостей' },
  t20: { name: 'Нічна переправа' },
};
