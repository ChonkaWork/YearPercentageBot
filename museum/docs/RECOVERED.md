# «Руками не чіпати»: what is known of the lost first version

The first version (plan, content, engine, bot, hub, screens, art) was lost with the machine it lived on. These notes are written from reports and from screenshots of the finished screens. Texts in «» are quoted from the screenshots. Everything not listed here has to be designed again.

## The game
A small cooperative deckbuilder for two phones, online through the home hub, with a computer partner, or on one phone. An original game: its own world, cards, texts and look. **The owner's top requirement is learnability:** somebody who never read the rules plays the first night by following the hints.

- «Нічна зміна в музеї на двох». «Пеньківський краєзнавчий музей зачинено до ранку. Експонати про це не знають. До світанку все має стояти за склом.»
- **Goal:** «Удвох повернути всі експонати ночі за скло. Якщо в будь-якому залі набереться 10 безладу, ніч програно.» (The limit was 9 on the hardest level or on some nights: a lost night showed «9 з 9».)
- A night takes 20-30 minutes.

## A turn
1. «**Хід починає музей.** Одна нічна подія, потім бешкетує кожен експонат, що не спить. На екрані видно, що сталося і чому.» (the danger phase)
2. «**Потім граєш ти.** Грай карти з руки. Монети на нові карти з комори. Сила на експонати. Усе, що не витрачено, згорає.»
3. «**Експонат за склом.** Коли на експонаті набралося сили стільки, скільки на ньому написано, він вертається за скло, а в його залі прибирається 3 безлади.»
4. «**Кінець ходу.** Зіграні карти йдуть у скид, ти береш п'ять нових.» The deck is reshuffled when it runs out.
- «Куняли» in the statistics: a caretaker who runs out of strength dozes off instead of dying.

## Content
- **Four caretakers**, each with an own card and an ability that opens on night 3: Пані Стефа (Прибирання), Дядько Гнат (it was his «Свисток сторожа» that the bot tossed), Мар'яна (Покупки), Тимко (Підмога).
- **Three halls:** Природа, Старовина, Побут. Each collects disorder («безлад»).
- **16 exhibits** that wake up, among them: a sceptical stuffed boar with a raised eyebrow, «Надто ввічливі обладунки» (an apologising suit of armour), «Самовар-пліткар», «Телефон, що дзвонить сам», an owl.
- **27 card drawings** (for example «Швабра», +2 strength; «Свисток сторожа»), **13 night events**.
- **Six nights**, each unlocked by winning the one before; the campaign is saved on the hub and shown as six lamps with the best stars. Night 1 «Перше чергування», no new rules. Night 2 «Удвох веселіше»: «Підкинути карту. Раз за хід партнера можеш підкинути йому одну карту зі своєї руки. Вона спрацює на нього одразу, а потім піде у твій скид.»; you draw fewer cards next time. Night 3 opens the abilities.
- **Three difficulty levels:** Екскурсія, Чергування («Як задумано.»), Ревізія.
- Up to three stars a night by how tidy the halls are in the morning; two stars read «Чиста робота».
- **Balance of the first version** on normal difficulty, from its simulation: 79% wins on night 1, down to 51% on night 6.

## Screens
- **Title:** a door with two eyes looking out between a pedestal with a boar and a suit of armour, a crooked «do not touch» sign; name, «Нова зміна на двох», open shifts in this network, code, computer partner, one phone, campaign strip.
- **Setup** «Збираємось на зміну»: night, difficulty, «Хто ти сьогодні?», «На зміну!».
- **Night intro:** a short story line («Музей зачинено. Десь у залі природи хтось хрюкнув. Опудала не хрюкають. Правда ж?») and the goal with the steps of a turn on night 1; from night 2 the one new idea with a small live example. Button «Заступаємо».
- **Table:** hall meters, exhibits with progress, the storeroom to buy from, the hand, a «what now» line, plain reasons in the danger phase.
- **Result:** won «Світає. Усе за склом!», «Директорка нічого не помітить. Майже.», stars, halls, exhibits in medallions, what was unlocked; lost «Зал розгромлено», a picture of the wrecked hall and the last lines of the log, which say what finished it.
- **Help:** three tabs: how to play, glossary, this night's idea.

## Look
Warm lamplight on dark parquet; bold flat shapes; brass name plates with engraved capitals for section labels; cream inventory cards with ruled lines; exhibits with big expressive eyes and one funny readable attitude each. Gold buttons, a slab serif for headings.

## Lessons for the second version
- The danger phase and the bot's first turn must wait until the night intro is closed.
- Toasts must not cover the headline of the result.
- After a loss inside the danger phase, hold the result until the player has seen what happened.
- After a hub restart the phone that is back first hears about the other a moment later: tests wait for it.
- Ports: hub 5301, dev 5303, preview 4303, e2e 4305 (own-hub tests 4306).
