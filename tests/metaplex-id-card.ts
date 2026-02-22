/**
 * Metaplex Core ID Card – Integration Tests
 *
 * These tests run against Devnet and require:
 *   1. A funded wallet at ~/.config/solana/id.json
 *   2. Run `solana airdrop 2` if you don't have SOL
 *
 * Run: yarn run ts-mocha -p ./tsconfig.json -t 1000000 tests/*.ts
 */

import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  mplCore,
  create,
  fetchAsset,
  updatePlugin,
} from "@metaplex-foundation/mpl-core";
import {
  keypairIdentity,
  generateSigner,
  publicKey,
} from "@metaplex-foundation/umi";
import { readFileSync } from "fs";
import { expect } from "chai";
import {
  generateNickname,
  generateMultipleNicknames,
} from "../scripts/generate-nickname";

function setupUmi() {
  const umi = createUmi("https://api.devnet.solana.com").use(mplCore());
  const walletPath = `${process.env.HOME}/.config/solana/id.json`;
  const secretKey = new Uint8Array(
    JSON.parse(readFileSync(walletPath, "utf-8"))
  );
  const keypair = umi.eddsa.createKeypairFromSecretKey(secretKey);
  umi.use(keypairIdentity(keypair));
  return umi;
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchAssetWithRetry(
  umi: ReturnType<typeof setupUmi>,
  address: ReturnType<typeof publicKey>,
  maxRetries = 5,
  delayMs = 2000
): Promise<ReturnType<typeof fetchAsset>> {
  let lastError: Error | null = null;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fetchAsset(umi, address);
    } catch (err) {
      lastError = err as Error;
      console.log(`    Retry ${i + 1}/${maxRetries} after ${delayMs}ms...`);
      await sleep(delayMs);
    }
  }
  throw lastError;
}

// ── Nickname Generator tests (offline, no RPC needed) ─────────────────────────

describe("Nickname Generator", () => {
  it("generates a nickname string for a given name", () => {
    const nick = generateNickname("Alice Nakamura");
    expect(nick).to.be.a("string");
    expect(nick.length).to.be.greaterThan(0);
    expect(nick).to.include("_");
    // Should contain the initials "AN"
    expect(nick).to.include("AN");
  });

  it("generates different nicknames on each call", () => {
    const nicks = new Set(
      Array.from({ length: 20 }, () => generateNickname("Bob Lee"))
    );
    // With randomness, we should get at least 2 distinct values in 20 tries
    expect(nicks.size).to.be.greaterThan(1);
  });

  it("respects the requested style", () => {
    const heroSuffixes = ["Knight", "Warrior", "Sentinel", "Guardian", "Champion", "Striker", "Ranger", "Hunter"];
    const nick = generateNickname("Jane Doe", "hero");
    const hasSuffix = heroSuffixes.some((s) => nick.includes(s));
    expect(hasSuffix).to.be.true;
  });

  it("generates the requested number of nicknames", () => {
    const nicks = generateMultipleNicknames("Sam Park", 6);
    expect(nicks).to.have.length(6);
  });
});

// ── Metaplex Core on-chain tests (requires devnet SOL) ────────────────────────

describe("Metaplex Core ID Card", function () {
  this.timeout(120_000);

  let assetAddress: string;
  const umi = setupUmi();
  const holder = {
    name: "Test User",
    department: "QA",
    idNumber: `TEST-${Date.now()}`,
  };

  it("creates an ID card Core NFT with Attributes plugin", async () => {
    const assetSigner = generateSigner(umi);
    assetAddress = assetSigner.publicKey.toString();
    const nickname = generateNickname(holder.name, "tech");

    const result = await create(umi, {
      asset: assetSigner,
      name: `ID Card – ${holder.name}`,
      uri: "https://arweave.net/id-card-placeholder",
      plugins: [
        {
          type: "Attributes",
          attributeList: [
            { key: "name", value: holder.name },
            { key: "department", value: holder.department },
            { key: "id_number", value: holder.idNumber },
            { key: "nickname", value: nickname },
            { key: "status", value: "active" },
            { key: "issued_date", value: new Date().toISOString().split("T")[0] },
          ],
        },
      ],
    }).sendAndConfirm(umi, { confirm: { commitment: "finalized" } });

    console.log(`    Asset address: ${assetAddress}`);
    console.log(`    Signature: ${result.signature}`);

    await sleep(3000);
  });

  it("fetches the ID card and verifies its attributes", async () => {
    expect(assetAddress, "asset address must be set from previous test").to.be.a("string");

    const asset = await fetchAssetWithRetry(umi, publicKey(assetAddress));

    expect(asset.name).to.equal(`ID Card – ${holder.name}`);
    expect(asset.attributes).to.not.be.undefined;

    const attrs = asset.attributes!.attributeList;
    const get = (key: string) => attrs.find((a) => a.key === key)?.value;

    expect(get("name")).to.equal(holder.name);
    expect(get("department")).to.equal(holder.department);
    expect(get("id_number")).to.equal(holder.idNumber);
    expect(get("status")).to.equal("active");
    expect(get("nickname")).to.be.a("string");
  });

  it("updates attributes via the Attributes plugin", async () => {
    expect(assetAddress).to.be.a("string");
    const assetPk = publicKey(assetAddress);

    const asset = await fetchAssetWithRetry(umi, assetPk);
    const currentList = asset.attributes!.attributeList;

    const updatedList = currentList.map((a) =>
      a.key === "status" ? { key: "status", value: "inactive" } : a
    );
    updatedList.push({ key: "role", value: "Tester" });

    await updatePlugin(umi, {
      asset: assetPk,
      plugin: {
        type: "Attributes",
        attributeList: updatedList,
      },
    }).sendAndConfirm(umi, { confirm: { commitment: "finalized" } });

    await sleep(2000);

    const updated = await fetchAssetWithRetry(umi, assetPk);
    const attrs = updated.attributes!.attributeList;
    const get = (key: string) => attrs.find((a) => a.key === key)?.value;

    expect(get("status")).to.equal("inactive");
    expect(get("role")).to.equal("Tester");
  });

  it("regenerates and applies a new nickname", async () => {
    expect(assetAddress).to.be.a("string");
    const assetPk = publicKey(assetAddress);

    const asset = await fetchAssetWithRetry(umi, assetPk);
    const currentNick = asset.attributes!.attributeList.find(
      (a) => a.key === "nickname"
    )!.value;

    const newNick = generateNickname(holder.name, "hero");
    console.log(`    Old nickname: ${currentNick}`);
    console.log(`    New nickname: ${newNick}`);

    const updatedList = asset.attributes!.attributeList.map((a) =>
      a.key === "nickname" ? { key: "nickname", value: newNick } : a
    );

    await updatePlugin(umi, {
      asset: assetPk,
      plugin: {
        type: "Attributes",
        attributeList: updatedList,
      },
    }).sendAndConfirm(umi, { confirm: { commitment: "finalized" } });

    await sleep(2000);

    const final = await fetchAssetWithRetry(umi, assetPk);
    const savedNick = final.attributes!.attributeList.find(
      (a) => a.key === "nickname"
    )!.value;
    expect(savedNick).to.equal(newNick);
  });
});
