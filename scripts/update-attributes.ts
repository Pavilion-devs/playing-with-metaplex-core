/**
 * Update Attributes - Metaplex Core
 *
 * Updates the Attributes plugin on an existing ID card Core NFT.
 * Merges new key-value pairs into the existing attribute list.
 *
 * Usage:
 *   ts-node scripts/update-attributes.ts <asset-address> <key> <value> [key value ...]
 *
 * Examples:
 *   # Change status to inactive
 *   ts-node scripts/update-attributes.ts <addr> status inactive
 *
 *   # Change nickname and add a new custom field
 *   ts-node scripts/update-attributes.ts <addr> nickname "SwiftEagle_JD" role "Team Lead"
 *
 *   # Regenerate nickname automatically
 *   ts-node scripts/update-attributes.ts <addr> --regen-nickname
 */

import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  mplCore,
  fetchAsset,
  updatePlugin,
} from "@metaplex-foundation/mpl-core";
import { keypairIdentity, publicKey } from "@metaplex-foundation/umi";
import { readFileSync } from "fs";
import { generateNickname } from "./generate-nickname";

// ── UMI setup ─────────────────────────────────────────────────────────────────

const CLUSTER = "https://api.devnet.solana.com";

function setupUmi() {
  const umi = createUmi(CLUSTER).use(mplCore());

  const walletPath = `${process.env.HOME}/.config/solana/id.json`;
  const secretKey = new Uint8Array(
    JSON.parse(readFileSync(walletPath, "utf-8"))
  );
  const keypair = umi.eddsa.createKeypairFromSecretKey(secretKey);
  umi.use(keypairIdentity(keypair));

  return umi;
}

// ── Core logic ────────────────────────────────────────────────────────────────

async function updateIdCardAttributes(
  assetAddress: string,
  updates: Record<string, string>
) {
  const umi = setupUmi();
  const assetPk = publicKey(assetAddress);

  // 1. Fetch current asset
  console.log(`\nFetching asset: ${assetAddress}`);
  const asset = await fetchAsset(umi, assetPk);

  const currentList = asset.attributes?.attributeList ?? [];
  console.log("\nCurrent attributes:");
  currentList.forEach((a) => console.log(`  ${a.key.padEnd(15)}: ${a.value}`));

  // 2. Merge: update existing keys, append new ones
  const updatedList = [...currentList];
  for (const [key, value] of Object.entries(updates)) {
    const idx = updatedList.findIndex((a) => a.key === key);
    if (idx !== -1) {
      updatedList[idx] = { key, value };
    } else {
      updatedList.push({ key, value });
    }
  }

  console.log("\nApplying updates:");
  for (const [key, value] of Object.entries(updates)) {
    const old = currentList.find((a) => a.key === key)?.value ?? "(new field)";
    console.log(`  ${key.padEnd(15)}: ${old} → ${value}`);
  }

  // 3. Update the Attributes plugin on-chain
  await updatePlugin(umi, {
    asset: assetPk,
    plugin: {
      type: "Attributes",
      attributeList: updatedList,
    },
  }).sendAndConfirm(umi, { confirm: { commitment: "confirmed" } });

  // 4. Verify
  const updated = await fetchAsset(umi, assetPk);
  console.log("\n✔ Attributes updated successfully!");
  console.log("New attributes:");
  updated.attributes?.attributeList.forEach((a) => {
    console.log(`  ${a.key.padEnd(15)}: ${a.value}`);
  });
}

// ── CLI ───────────────────────────────────────────────────────────────────────

const args = process.argv.slice(2);
const assetAddress = args[0];

if (!assetAddress) {
  console.error(
    "Usage: ts-node scripts/update-attributes.ts <asset-address> <key> <value> [key value ...]"
  );
  console.error(
    "       ts-node scripts/update-attributes.ts <asset-address> --regen-nickname"
  );
  process.exit(1);
}

// Build updates map from CLI args
const updates: Record<string, string> = {};

if (args[1] === "--regen-nickname") {
  // We need the person's name to regenerate; fetch it from current attributes
  (async () => {
    const umi = setupUmi();
    const asset = await fetchAsset(umi, publicKey(assetAddress));
    const nameAttr = asset.attributes?.attributeList.find((a) => a.key === "name");
    if (!nameAttr) {
      console.error("No 'name' attribute found on this asset.");
      process.exit(1);
    }
    const newNick = generateNickname(nameAttr.value, "animal");
    console.log(`\nGenerating new nickname for "${nameAttr.value}": ${newNick}`);
    await updateIdCardAttributes(assetAddress, { nickname: newNick });
    process.exit(0);
  })().catch((err) => {
    console.error("Error:", err.message ?? err);
    process.exit(1);
  });
} else {
  // Parse key-value pairs
  for (let i = 1; i < args.length; i += 2) {
    if (args[i] && args[i + 1] !== undefined) {
      updates[args[i]] = args[i + 1];
    }
  }

  if (Object.keys(updates).length === 0) {
    console.error("No key-value pairs provided.");
    process.exit(1);
  }

  updateIdCardAttributes(assetAddress, updates)
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Error:", err.message ?? err);
      process.exit(1);
    });
}
