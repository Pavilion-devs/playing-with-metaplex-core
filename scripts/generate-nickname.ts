/**
 * Nickname Generator for Metaplex Core ID Cards
 *
 * Generates creative nicknames based on the cardholder's name.
 * Supports multiple themes: hero, animal, element, tech.
 */

export type NicknameStyle = "hero" | "animal" | "element" | "tech";

const themes: Record<NicknameStyle, { prefixes: string[]; suffixes: string[] }> = {
  hero: {
    prefixes: ["Iron", "Steel", "Shadow", "Phantom", "Thunder", "Blaze", "Storm", "Crimson"],
    suffixes: ["Knight", "Warrior", "Sentinel", "Guardian", "Champion", "Striker", "Ranger", "Hunter"],
  },
  animal: {
    prefixes: ["Swift", "Fierce", "Mighty", "Stealthy", "Wise", "Quick", "Bold", "Sharp"],
    suffixes: ["Eagle", "Tiger", "Wolf", "Panther", "Falcon", "Bear", "Cobra", "Jaguar"],
  },
  element: {
    prefixes: ["Frost", "Fire", "Thunder", "Storm", "Shadow", "Solar", "Lunar", "Cosmic"],
    suffixes: ["Blade", "Force", "Wave", "Strike", "Pulse", "Surge", "Flash", "Burst"],
  },
  tech: {
    prefixes: ["Hex", "Byte", "Neon", "Pixel", "Data", "Core", "Neo", "Cyber"],
    suffixes: ["Node", "Matrix", "Circuit", "Bit", "Grid", "Code", "Net", "Bot"],
  },
};

/**
 * Generate a single nickname for a person.
 * Format: {Prefix}{Suffix}_{Initials}{Number}
 */
export function generateNickname(name: string, style: NicknameStyle = "animal"): string {
  const theme = themes[style];
  const prefix = theme.prefixes[Math.floor(Math.random() * theme.prefixes.length)];
  const suffix = theme.suffixes[Math.floor(Math.random() * theme.suffixes.length)];
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  const num = Math.floor(Math.random() * 99) + 1;
  return `${prefix}${suffix}_${initials}${num}`;
}

/**
 * Generate multiple nickname suggestions across all styles.
 */
export function generateMultipleNicknames(name: string, count: number = 8): string[] {
  const styles: NicknameStyle[] = ["hero", "animal", "element", "tech"];
  const nicknames: string[] = [];
  for (let i = 0; i < count; i++) {
    const style = styles[i % styles.length];
    nicknames.push(generateNickname(name, style));
  }
  return nicknames;
}

// CLI usage: ts-node scripts/generate-nickname.ts "John Doe" [style] [count]
if (require.main === module) {
  const name = process.argv[2] || "John Doe";
  const style = (process.argv[3] as NicknameStyle) || undefined;
  const count = parseInt(process.argv[4] || "8");

  console.log(`\nNickname Generator for: "${name}"`);
  console.log("=".repeat(45));

  if (style) {
    console.log(`\nStyle: ${style}`);
    const nicknames = Array.from({ length: count }, () => generateNickname(name, style));
    nicknames.forEach((nick, i) => console.log(`  ${i + 1}. ${nick}`));
  } else {
    console.log("\nAll styles:");
    const allStyles: NicknameStyle[] = ["hero", "animal", "element", "tech"];
    for (const s of allStyles) {
      console.log(`\n  [${s.toUpperCase()}]`);
      for (let i = 0; i < 2; i++) {
        console.log(`    - ${generateNickname(name, s)}`);
      }
    }
    console.log(`\nRecommended: ${generateNickname(name, "animal")}`);
  }
}
