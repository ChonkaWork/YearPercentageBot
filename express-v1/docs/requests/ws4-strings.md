# WS4 string requests

`src/ui/text.ts` holds the few UI strings that PLAN section 8 does not provide. WS5 should move them into `src/content/uk.ts`
(and re-point the imports of `T` in `src/ui/**`), or accept the file as the second text source.

| Key | Text | Used for |
|---|---|---|
| close | Закрити | sheets, overlays, how-to |
| next | Далі | how-to next card |
| back | Назад | lobby, settings |
| start | Рушаймо! | last how-to card |
| you | Ти | own name label in the top bar |
| menu | Меню | round menu sheet |
| plant | Посадити | confirm button in the willow phase |
| connecting | Підключаємось… | lobby status |
| round | Раунд | per-round table header |
| reward | Нагорода | order sheet |
| looseEnds | Колії в нікуди | results (same as `sheetLoose`) |
| codeHint | Код із 4 літер | code input placeholder |
| confirmReset | Так, скинути все | settings reset confirm |
| hubOffline | Хаб не відповідає | lobby status when the hub is unreachable |
