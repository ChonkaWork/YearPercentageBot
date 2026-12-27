// How wide a text is in the two fonts of the game, without a browser: advance widths in thousandths of the font size, read once
// from the files of @fontsource/bitter 6.0.1 and @fontsource/golos-text 6.0.0. The tests use it to prove that every name and
// every card line fits its place (places.ts); the UI may use it to choose a size. (Kerning is ignored.)
//   title = Bitter 800, head = Bitter 700 (names, headings), text = Golos Text 500, bold = Golos Text 700 (numbers, buttons)
export type Face = 'title' | 'head' | 'text' | 'bold';
export const FACE_CSS: Record<Face, { family: string; weight: number }> = {
  title: { family: 'Bitter', weight: 800 }, head: { family: 'Bitter', weight: 700 }, text: { family: 'Golos Text', weight: 500 }, bold: { family: 'Golos Text', weight: 700 },
};

const CHARS = '0123456789 .,:;!?\'"«»()+−-/…%’=<>·×№ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzабвгґдеєжзиіїйклмнопрстуфхцчшщьюяАБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ';
const W: Record<Face, string> = {
  title: '631 444 572 579 621 553 594 555 602 593 170 243 253 243 248 316 464 262 459 555 555 319 319 534 523 440 352 773 880 236 523 537 534 243 '
    + '496 1234 716 647 626 709 602 561 706 783 368 348 722 561 864 762 726 618 730 672 602 625 739 717 1020 717 651 627 568 595 518 609 550 387 '
    + '581 639 328 301 607 321 954 649 577 615 595 484 506 412 637 553 849 576 569 515 568 598 584 524 516 665 551 517 885 491 680 328 328 680 '
    + '624 650 748 677 577 675 615 518 565 569 725 576 689 628 946 968 550 878 591 716 633 647 564 541 736 602 637 1077 590 797 368 368 797 722 '
    + '745 864 783 726 772 618 626 625 692 810 717 787 710 1088 1110 622 1055 666',
  head: '635 432 563 576 609 547 591 538 602 591 180 233 244 233 239 321 448 251 434 536 536 316 316 546 533 446 339 743 868 225 533 545 541 233 '
    + '499 1243 713 647 632 712 609 562 716 787 362 342 718 558 873 772 732 610 738 667 601 612 742 709 1021 711 648 623 561 589 516 604 549 374 '
    + '574 633 318 291 594 310 954 644 577 608 590 470 493 395 632 544 833 569 556 504 561 595 578 508 503 644 550 518 872 491 674 318 318 674 '
    + '612 631 750 672 577 669 608 516 548 556 716 569 679 616 925 944 537 861 579 713 631 647 562 537 721 609 641 1057 586 802 362 362 802 718 '
    + '732 873 787 732 774 610 632 612 687 806 711 786 704 1066 1084 617 1043 661',
  text: '630 495 590 595 615 590 615 535 620 615 250 310 310 310 310 310 520 220 400 545 545 380 380 560 560 380 480 970 840 310 560 560 560 310 '
    + '560 1100 680 675 690 705 615 595 715 760 320 560 695 570 870 760 750 660 750 685 650 630 730 680 970 680 660 610 570 615 555 615 580 365 '
    + '615 605 270 270 570 325 875 605 600 615 615 390 540 400 595 580 830 560 580 510 570 595 570 460 460 615 580 555 810 535 610 270 270 610 '
    + '580 590 720 610 600 600 615 555 500 580 750 560 625 560 820 855 540 775 575 680 670 675 560 560 740 615 690 980 650 760 320 320 760 705 '
    + '720 870 760 750 750 660 690 630 680 880 680 770 675 980 1010 660 955 680',
  bold: '650 515 610 610 625 610 635 545 640 635 250 320 320 320 320 320 540 240 460 535 535 380 380 580 580 380 480 1000 840 310 580 580 580 320 '
    + '580 1110 710 705 710 715 624 595 735 760 340 570 725 570 890 760 770 670 770 695 670 650 730 710 1000 720 700 630 580 615 575 615 590 365 '
    + '615 605 274 274 580 335 875 605 600 615 615 390 560 400 595 600 830 580 600 510 580 605 580 460 460 625 590 575 820 556 610 274 274 610 '
    + '580 596 720 610 600 600 615 575 520 600 770 580 631 576 840 880 550 785 585 710 680 705 560 560 750 624 710 1020 668 760 340 340 760 735 '
    + '729 890 760 770 750 670 710 650 710 930 720 776 685 1000 1035 670 985 700'
};
const table = (f: Face): Map<string, number> => { const n = W[f].split(' ').map(Number); const m = new Map([...CHARS].map((c, i) => [c, n[i]])); return m.set('\u00A0', m.get(' ') as number); };
const TABLES: Record<Face, Map<string, number>> = { title: table('title'), head: table('head'), text: table('text'), bold: table('bold') };

/** Is every character of the text in the table? (A name typed by a player may hold anything; unknown letters count as 700.) */
export function known(text: string): boolean { return [...text].every((c) => TABLES.text.has(c)); }
/** The width of a line in px. `spacing` = letter spacing in px. */
export function textWidth(text: string, size: number, face: Face, spacing = 0): number {
  let sum = 0; let n = 0;
  for (const c of text) { sum += TABLES[face].get(c) ?? 700; n += 1; }
  return (sum * size) / 1000 + spacing * n;
}
/** Breaks a text at spaces and after hyphens into lines no wider than `width` px, as the browser does. A longer word gets a
 *  line of its own. */
export function wrap(text: string, width: number, size: number, face: Face): string[] {
  const lines: string[] = []; let line = '';
  for (const [i, word] of text.split(' ').entries()) for (const [k, part] of word.split(/(?<=\p{L}-)(?=\p{L})/u).entries()) {
    const next = i === 0 || k > 0 ? line + part : `${line} ${part}`;
    if (line !== '' && textWidth(next, size, face) > width) { lines.push(line); line = part; } else line = next;
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** A place on the screen that holds a text: how wide, how many lines, how big the letters. */
export interface Place { w: number; lines: number; size: number; face: Face }
export function fits(text: string, p: Place): boolean {
  const l = wrap(text, p.w, p.size, p.face);
  return l.length <= p.lines && l.every((x) => textWidth(x, p.size, p.face) <= p.w);
}
