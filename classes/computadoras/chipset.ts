// El chipset de una placa madre y el zócalo que le corresponde.

const CHIPSETS = "a320|a520|a620|b350|b450|b550|b650e|b650|b840|b850|x370|x470|x570|x670e|x670|x870e|x870|h61|h81|h110|h310c|h310|h410|h510|h610|h810|b75|b85|b150|b250|b360|b365|b460|b560|b660|b760|b860|z77|z87|z97|z170|z270|z370|z390|z490|z590|z690|z790|z890|h55|h67|h77|h87|h97|h170|h270|h370|h470|h570|h670|h770|q170|q270|q370|x99|x299";
const CHIPSET = new RegExp(`(?<![a-z0-9])(${CHIPSETS})(?:m|-[a-z]+)?(?![0-9])`);

export function chipsetOf(text: string): string | null {
  const match = CHIPSET.exec(text);
  return match ? match[1]!.replace(/c$/, "").replace(/e$/, "") : null;
}

const CHIPSET_SOCKET: Array<[RegExp, string]> = [
  [/^(a320|a520|b350|b450|b550|x370|x470|x570)$/, "AM4"],
  [/^(a620|b650|b840|b850|x670|x870)$/, "AM5"],
  [/^(h61|h67|h77|b75|z77)$/, "LGA1155"],
  [/^(h81|h87|h97|b85|z87|z97)$/, "LGA1150"],
  [/^(h110|b150|h170|z170|q170|b250|h270|z270|q270|h310|b360|b365|h370|z370|z390|q370)$/, "LGA1151"],
  [/^(h410|b460|h470|z490|h510|b560|h570|z590)$/, "LGA1200"],
  [/^(h610|b660|h670|z690|b760|h770|z790)$/, "LGA1700"],
  [/^(h810|b860|z890)$/, "LGA1851"],
];

export function socketOfChipset(chipset: string | null): string | null {
  if (!chipset) return null;
  return CHIPSET_SOCKET.find(([pattern]) => pattern.test(chipset))?.[1] ?? null;
}
