/**
 * Create ID Card - Metaplex Core
 *
 * Creates an ID card as a Metaplex Core NFT with the Attributes plugin.
 * The Attributes plugin stores mutable on-chain key-value metadata:
 *   name, department, id_number, nickname, status, issued_date
 *
 * Usage:
 *   ts-node scripts/create-id-card.ts "Jane Smith" "Engineering" "ENG-001"
 *   ts-node scripts/create-id-card.ts "Bob Lee" "Marketing" "MKT-042" "CoolBob"
 */

import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  mplCore,
  create,
  fetchAsset,
} from "@metaplex-foundation/mpl-core";
import {
  keypairIdentity,
  generateSigner,
  publicKey,
} from "@metaplex-foundation/umi";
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

interface IdCardParams {
  name: string;
  department: string;
  idNumber: string;
  nickname?: string;
  /** URI pointing to off-chain JSON metadata (image, description, etc.) */
  metadataUri?: string;
}

async function createIdCard(params: IdCardParams) {
  const umi = setupUmi();
  const assetSigner = generateSigner(umi);

  const nickname = params.nickname ?? generateNickname(params.name, "animal");
  const issuedDate = new Date().toISOString().split("T")[0];

  console.log("\n╔════════════════════════════════════════╗");
  console.log("║       Creating Metaplex Core ID Card   ║");
  console.log("╚════════════════════════════════════════╝");
  console.log(`  Name       : ${params.name}`);
  console.log(`  Department : ${params.department}`);
  console.log(`  ID Number  : ${params.idNumber}`);
  console.log(`  Nickname   : ${nickname}`);
  console.log(`  Issued     : ${issuedDate}`);
  console.log(`  Asset Addr : ${assetSigner.publicKey}`);
  console.log("");

  await create(umi, {
    asset: assetSigner,
    name: `ID Card – ${params.name}`,
    uri: params.metadataUri ?? "https://arweave.net/id-card-placeholder",
    plugins: [
      {
        // Attributes plugin: stores mutable key-value pairs on-chain
        type: "Attributes",
        attributeList: [
          { key: "name", value: params.name },
          { key: "department", value: params.department },
          { key: "id_number", value: params.idNumber },
          { key: "nickname", value: nickname },
          { key: "status", value: "active" },
          { key: "issued_date", value: issuedDate },
        ],
      },
    ],
  }).sendAndConfirm(umi, { confirm: { commitment: "confirmed" } });

  // Verify by fetching the newly created asset
  console.log("Verifying on-chain…");
  const asset = await fetchAsset(umi, assetSigner.publicKey);

  console.log("\n✔ ID Card created successfully!");
  console.log(`  Asset Name : ${asset.name}`);
  console.log(`  Attributes :`);
  asset.attributes?.attributeList.forEach((attr) => {
    console.log(`    ${attr.key.padEnd(15)}: ${attr.value}`);
  });
  console.log(
    `\n  Explorer   : https://explorer.solana.com/address/${assetSigner.publicKey}?cluster=devnet`
  );

  // Return the asset address so callers can chain it into update scripts
  return assetSigner.publicKey.toString();
}

// ── CLI ───────────────────────────────────────────────────────────────────────

const [, , name, department, idNumber, nickname] = process.argv;

if (!name || !department || !idNumber) {
  console.error(
    'Usage: ts-node scripts/create-id-card.ts "<name>" "<department>" "<id>" [nickname]'
  );
  console.error(
    'Example: ts-node scripts/create-id-card.ts "Alice Nakamura" "Engineering" "ENG-001"'
  );
  process.exit(1);
}

createIdCard({ name, department, idNumber, nickname })
  .then((address) => {
    console.log(`\nSave this address for updates: ${address}`);
    process.exit(0);
  })
  .catch((err) => {
    console.error("\nError creating ID card:", err.message ?? err);
    process.exit(1);
  });
