// How wide a text is in Rubik, the font of the game, without a browser: advance widths in thousandths of the font size,
// read once from the files of @fontsource/rubik 5.3.0. The tests use it to prove that every name fits its place; the UI may
// use it to choose a font size. (Kerning is ignored: it only makes a line narrower.)
export type Weight = 500 | 700 | 900;

const CHARS = '0123456789 .,:;!?\'"«»()+·×/-…%’=<>ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzабвгґдеєжзиіїйклмнопрстуфхцчшщьюяАБВГҐДЕЄЖЗИІЇЙКЛМНОПРСТУФХЦЧШЩЬЮЯ№';
const W: Record<Weight, string> = {
  500: '657 463 619 630 652 620 627 543 656 617 229 268 264 274 286 268 564 230 413 615 615 361 361 614 330 581 508 481 679 784 '
    + '246 568 504 504 693 686 684 703 622 601 700 729 299 652 632 580 811 707 695 659 695 673 642 605 713 674 816 662 664 625 '
    + '571 613 571 613 577 414 616 629 264 279 550 265 902 624 592 614 614 417 532 429 621 574 820 564 574 531 571 597 583 445 '
    + '445 628 577 575 856 535 623 264 264 623 571 603 703 623 592 611 614 571 530 570 762 564 637 578 809 834 530 834 574 693 '
    + '648 686 543 543 745 622 664 1030 646 760 299 299 760 670 734 811 729 695 729 659 684 605 619 892 662 757 676 973 1000 631 '
    + '994 681 1189',
  700: '680 497 650 659 683 646 651 573 677 641 213 284 278 292 300 291 597 243 452 621 621 384 384 607 330 602 534 477 740 807 '
    + '264 566 517 516 716 704 702 716 639 618 720 745 324 671 663 597 828 719 712 676 712 691 663 630 725 693 831 690 681 650 '
    + '590 631 590 631 594 443 634 650 286 303 585 286 916 643 611 631 631 454 553 467 641 595 838 588 597 553 590 614 606 459 '
    + '459 656 594 596 914 558 638 286 286 638 606 625 724 638 611 630 631 590 548 593 807 588 656 605 830 856 559 872 604 716 '
    + '657 704 564 564 782 639 688 1069 672 779 324 324 779 701 763 828 745 712 745 676 702 630 649 928 690 780 699 988 1022 658 '
    + '1037 701 1222',
  900: '718 557 704 709 735 690 692 625 712 683 186 312 303 322 325 330 653 264 519 632 632 423 423 594 330 639 579 471 846 846 '
    + '295 563 538 538 755 734 733 740 667 646 753 772 368 702 715 626 856 740 742 705 742 722 697 674 746 726 856 739 710 693 '
    + '622 661 622 661 623 492 666 685 323 345 643 323 938 674 642 661 661 518 590 532 674 630 869 630 636 590 622 642 644 484 '
    + '484 704 623 632 1013 598 663 323 323 663 666 664 760 663 642 663 661 622 579 631 883 630 689 652 867 892 608 937 655 755 '
    + '672 734 599 599 845 667 728 1136 715 810 368 368 810 753 813 856 772 742 772 705 733 674 701 990 739 819 737 1013 1060 705 '
    + '1110 737 1277',
};
const table = (w: Weight): Map<string, number> => { const n = W[w].split(' ').map(Number); return new Map([...CHARS].map((c, i) => [c, n[i]])); };
const TABLES: Record<Weight, Map<string, number>> = { 500: table(500), 700: table(700), 900: table(900) };

/** Is every character of the text in the table? (A name typed by a player may hold anything; unknown letters count as 700.) */
export function known(text: string): boolean { return [...text].every((c) => TABLES[500].has(c)); }

/** The width of a line in px. */
export function textWidth(text: string, size: number, weight: Weight): number {
  let sum = 0;
  for (const c of text) sum += TABLES[weight].get(c) ?? 700;
  return (sum * size) / 1000;
}

/** Breaks a text at spaces into lines no wider than `width` px, as the browser does. A single longer word gets a line of its own. */
export function wrap(text: string, width: number, size: number, weight: Weight): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line === '' ? word : `${line} ${word}`;
    if (line !== '' && textWidth(next, size, weight) > width) { lines.push(line); line = word; } else line = next;
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** Does the text fit a box of `width` x `lines` lines? */
export function fits(text: string, width: number, lines: number, size: number, weight: Weight): boolean {
  const w = wrap(text, width, size, weight);
  return w.length <= lines && w.every((l) => textWidth(l, size, weight) <= width);
}
