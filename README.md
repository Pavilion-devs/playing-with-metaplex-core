# Playing with Metaplex Core

An ID card system built with Metaplex Core NFTs and the Attributes plugin.

## What We Built

- **ID Card Creation** - Core NFTs with mutable on-chain attributes (name, department, ID number, nickname, status)
- **Attribute Updates** - Modify attributes via the Attributes plugin
- **Nickname Generator** - Auto-generate nicknames in 4 styles: hero, animal, element, tech

## Scripts

```bash
yarn nickname "John Doe"           # Generate nicknames
yarn create-card "Name" "Dept" "ID" # Create ID card
yarn update-card <address> <key> <value> # Update attributes
```

## Tests

All 8 tests passing:
- 4 offline tests (nickname generator)
- 4 on-chain tests (create, fetch, update, regenerate nickname)

Run: `yarn run ts-mocha -p ./tsconfig.json -t 120000 tests/*.ts`

## Tech Stack

- Metaplex Core (mpl-core)
- UMI SDK
- Anchor (Solana)
- TypeScript
