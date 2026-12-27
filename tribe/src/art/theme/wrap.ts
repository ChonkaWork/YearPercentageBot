// Line breaking without a browser: advance widths of Rubik 700 (per 1000 units of font size), measured once from the font files.
const W: Record<string, number> = {
  ' ': 213, "'": 243, '’': 264, 'ʼ': 180, ',': 278, '.': 284, '-': 477,
  А: 716, Б: 657, В: 704, Г: 564, Ґ: 564, Д: 782, Е: 639, Є: 688, Ж: 1069, З: 672, И: 779, І: 324, Ї: 324, Й: 779, К: 701, Л: 763,
  М: 828, Н: 745, О: 712, П: 745, Р: 676, С: 702, Т: 630, У: 649, Ф: 928, Х: 690, Ц: 780, Ч: 699, Ш: 988, Щ: 1022, Ь: 658, Ю: 1037, Я: 701,
  а: 590, б: 614, в: 606, г: 459, ґ: 459, д: 656, е: 594, є: 596, ж: 914, з: 558, и: 638, і: 286, ї: 286, й: 638, к: 606, л: 625,
  м: 724, н: 638, о: 611, п: 630, р: 631, с: 590, т: 548, у: 593, ф: 807, х: 588, ц: 656, ч: 605, ш: 830, щ: 856, ь: 559, ю: 872, я: 604,
};

export const textWidth = (text: string, size: number): number => [...text].reduce((n, c) => n + (W[c] ?? 700), 0) * size / 1000;

/**
 * Breaks at spaces only: the fewest lines that fit, and among those the most even ones.
 * A word wider than the box gets a line of its own (the tests forbid that for every name in the game).
 */
export function wrapText(text: string, size: number, maxWidth: number): string[] {
  const words = text.split(' ');
  let best: { lines: string[]; score: number[] } | null = null;
  for (let mask = 0; mask < 1 << (words.length - 1); mask++) {
    const lines = [words[0]!];
    for (let i = 1; i < words.length; i++) {
      if (mask & (1 << (i - 1))) lines.push(words[i]!);
      else lines[lines.length - 1] += ` ${words[i]}`;
    }
    const widths = lines.map((l) => textWidth(l, size));
    const score = [widths.filter((w) => w > maxWidth).length, lines.length, Math.max(...widths)];
    const at = best ? score.findIndex((v, i) => v !== best!.score[i]) : 0;
    if (!best || (at >= 0 && score[at]! < best.score[at]!)) best = { lines, score };
  }
  return best!.lines;
}

export const NAME_BOX = { width: 75, size: 11.4, smallSize: 11, lineHeight: 11.8 } as const;

/** A nickname as it stands on a card (units of the 80-wide card box). */
export function nameLines(name: string): { lines: string[]; size: number } {
  const lines = wrapText(name, NAME_BOX.size, NAME_BOX.width);
  return { lines, size: lines.length > 2 ? NAME_BOX.smallSize : NAME_BOX.size };
}
