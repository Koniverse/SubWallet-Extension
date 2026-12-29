---
id: EPIC-42
title: "QA Coverage Tracking"
status: in-progress
prd_ref: []
created: 2026-07-16
updated: 2026-09-14
---

## Goal

Show QA progress on the board, same as dev progress.

Each dev epic gets **one** QA page here, named `US-42.<epic-number>`. It shows:

- which stories in that epic have been tested
- how many pass, how many fail
- how many bugs found
- a link to the full test result

This epic doesn't ship any product feature. It just puts existing test results where people can see them, instead of leaving them in files nobody opens.

## Why one page per epic

An epic can have 20-30 stories. One QA page per story would be too many files. So one QA page covers a whole epic, with a small table inside listing every story. One place per epic to check "how much is tested."

## What this covers

- **Covers:** the test-status table for each epic, bug counts, link to results.
- **Doesn't cover:** fixing bugs (tracked on the original story) or writing new tests.
- **Updated by hand for now** — someone fills this in after each test round. No auto-sync yet.

## Pages

| ID | What | Status |
|---|---|---|
| [US-42.1](../stories/US-42.1-qc-issue-5013-stake-and-unstake-screen-bugs.md) | Stake/unstake screen bugs (#5013) | done |
| [US-42.2](../stories/US-42.2-qc-cypress-token-on-base.md) | Cypress token on Base shows correctly (#703) | done |
| [US-42.3](../stories/US-42.3-qc-polkadot-hub-evm-chain.md) | Polkadot Hub EVM chain works correctly (#701) | done |
| [US-42.4](../stories/US-42.4-qc-tusdt-on-bittensor.md) | TUSDT token on Bittensor shows correctly (#699) | done |
| [US-42.5](../stories/US-42.5-qc-myth-xcm-pah-hydration.md) | MYTH XCM between PAH and Hydration retest (#301) | done |
| [US-42.6](../stories/US-42.6-qc-release-extension-v1-3-84.md) | Release extension v1.3.84 — dev, master, draft, production gate | done |
| [US-42.7](../stories/US-42.7-qc-recommend-validator-native-subnet-staking.md) | Recommend validator for native/subnet staking — PR test, all 3 platforms (#5024) | done |
| [US-42.9](../stories/US-42.9-qc-release-webapp-v1-3-56-0.md) | Release Web App v1.3.56-0 (1356-0014) — recommend validator (#5024), dev/production gate | done |
| [US-42.10](../stories/US-42.10-qc-release-mobile-v1-2-44-532-b-v16.md) | Release Mobile v1.2.44(532)b-v16 — recommend validator (#5024), iOS/Android beta+production gate | done |
| [US-42.11](../stories/US-42.11-qc-extension-pr5043-and-issue5045.md) | Extension: PR #5043 signing prompt security fix + #5045 Bittensor deprecated function removal | done |
| [US-42.12](../stories/US-42.12-qc-webapp-pr5043-signing-prompt-security.md) | Web App: PR #5043 signing prompt security fix (#5042) | done |
| [US-42.13](../stories/US-42.13-qc-issue-5050-gavuns-grid-miner-dapp.md) | Gavun's Grid Miner dApp added to dApp list (#5050) — Web App + Mobile, dev → production | done |
| [US-42.14](../stories/US-42.14-qc-issue-5055-nominator-unstaking-eras-dot-2-days.md) | DOT nomination pool unstake period 28d → 2d (#5055); stake/unstake recheck | done |
| [US-42.15](../stories/US-42.15-qc-issue-5054-wud-universe-dapp-logo.md) | WUD Universe dApp logo updated in dApp list (#5054) — Web App + Mobile, dev → production | done |
| [US-42.16](../stories/US-42.16-qc-chainlist-update-prdctr-chain-and-tusdt-symbol.md) | Chainlist update: add PRDCTR chain (#708) + TUSDT symbol fix (#707) | done |
| [US-42.17](../stories/US-42.17-qc-issue-5051-paraspell-api-v2.md) | ParaSpell API v2 (#5051) — XCM regression QC; dev story is US-13.18 | done |
| [US-42.18](../stories/US-42.18-qc-issue-705-remove-dropped-xcm-routes.md) | Remove XCM routes dropped in ParaSpell v2 (#705) | done |
| [US-42.19](../stories/US-42.19-qc-release-extension-v1-3-88.md) | Release extension v1.3.88 — ParaSpell v2 (#5051) + chainlist (#708, #707, #705); dev, master, draft, production gate | done |
| [US-42.20](../stories/US-42.20-qc-issue-5058-biometric-passkey-login.md) | Biometric / passkey login (#5058) — PR #5061 build; 14 / 14 AC, no bugs | done |
| [US-42.21](../stories/US-42.21-qc-release-extension-v1-3-89.md) | Release extension v1.3.89 — passkey login (#5058) + **P0** KAH↔PAH XCM refs (#5062); dev, master, draft, production gate; 16 / 16 AC, no bugs | done |
| [US-42.22](../stories/US-42.22-qc-issue-5062-repoint-kah-pah-usdt-xcm.md) | **P0** — Repoint KAH↔PAH USDt XCM refs (#5062); 15 / 15 AC, no bugs, both halves of the fix confirmed | done |
| [US-42.23](../stories/US-42.23-qc-issue-5064-bittensor-manual-claim.md) | Manual claim for Bittensor root staking (#5064) | ready |
| [US-42.24](../stories/US-42.24-qc-web-runner-1-3-90.md) | Update web-runner to 1.3.90 on Mobile (#2057) — parent, 23 sub-tasks, 202 points; closed 10-02 with 22 done and one closed unrun, the regression at 83 of 85 per platform and every bug settled | done |
| [US-42.24.1](../stories/US-42.24.1-qc-web-runner-1-3-68.md) | Web-runner 1.3.68 — Transak URL, NFT on Rari, NFT without tokenOfOwnerByIndex, locked balance display; 11 pass, 3 skip, 3 settled on retest | done |
| [US-42.24.2](../stories/US-42.24.2-qc-web-runner-1-3-69.md) | Web-runner 1.3.69 — chain-list stable v0.2.122; 18 AC pass, 1 skip, AC-10 failed; AC-18 failed then settled on retest; 5 bugs | done |
| [US-42.24.4](../stories/US-42.24.4-qc-web-runner-1-3-71.md) | Web-runner 1.3.71 — token enabling, library scope and Trust Wallet import; 39 / 39 AC, no bugs | done |
| [US-42.24.5](../stories/US-42.24.5-qc-web-runner-1-3-72.md) | Web-runner 1.3.72 — proxy accounts and chain-list v0.2.123, both written out from their real scope; 45 / 47 AC pass, AC-19 and AC-27 skipped, 6 bugs on the proxy screens | done |
| [US-42.24.6](../stories/US-42.24.6-qc-web-runner-1-3-73.md) | Web-runner 1.3.73 — services-sdk, Crowdloans tab removed, parachain earning position; 9 / 9 AC, no bugs | done |
| [US-42.24.7](../stories/US-42.24.7-qc-web-runner-1-3-74.md) | Web-runner 1.3.74 — multisig phase 1, written out from the QC checklist; 28 / 32 AC pass, 28 bugs | done |
| [US-42.24.8](../stories/US-42.24.8-qc-web-runner-1-3-75.md) | Web-runner 1.3.75 — user-configurable Subscan API key; 8 / 8 AC, no bugs | done |
| [US-42.24.9](../stories/US-42.24.9-qc-web-runner-1-3-76.md) | Web-runner 1.3.76 — network toggle without API key, subnet token name and ID, Bittensor root staking; 8 / 16 AC pass, AC-5b failed, the root staking group skipped after #5045, 1 bug | done |
| [US-42.24.10](../stories/US-42.24.10-qc-web-runner-1-3-77.md) | Web-runner 1.3.77 — proxy and multisig improvements, PAH-KAH popup, stDOT sunset, chain-list v0.2.126, all written out from the issue bodies; 27 / 29 AC pass, AC-3d and AC-13b skipped, no bugs | done |
| [US-42.24.11](../stories/US-42.24.11-qc-web-runner-1-3-78.md) | Web-runner 1.3.78 — XCM and bridge fees, disable all networks, alpha tokens on Subtensor EVM, Alpha transfer, TAO bridge, Bittensor swap, chain-list v0.2.127; the XCM and liquid staking halves written out from the QC checklists; all 39 AC pass | done |
| [US-42.24.12](../stories/US-42.24.12-qc-web-runner-1-3-79.md) | Web-runner 1.3.79 — Alpha price, ParaSpell v1, display fixes after the 1.3.78 merge, swap refactor; all 15 AC pass | done |
| [US-42.24.13](../stories/US-42.24.13-qc-web-runner-1-3-80.md) | Web-runner 1.3.80 — transfer max at ED, XCM confirm address, token approve, NFTService phase 1; all 16 AC pass | done |
| [US-42.24.14](../stories/US-42.24.14-qc-web-runner-1-3-82.md) | Web-runner 1.3.82 — Polygon zkEVM removed; 6 / 6 AC, no bugs | done |
| [US-42.24.15](../stories/US-42.24.15-qc-web-runner-1-3-83.md) | Web-runner 1.3.83 — earning terms and conditions; 8 / 8 AC, no bugs | done |
| [US-42.24.16](../stories/US-42.24.16-qc-web-runner-1-3-84.md) | Web-runner 1.3.84 — recommended validators, post-upgrade fixes, chain-list v0.2.129; AC written out from the release note, 23 AC; all 23 AC pass | done |
| [US-42.24.17](../stories/US-42.24.17-qc-web-runner-1-3-85.md) | Web-runner 1.3.85 — signing prompts could conceal the transaction (#5042); AC written out from the polkadot-js report, 11 AC; closed without being run — no way to send a crafted signing request on Mobile | closed |
| [US-42.24.18](../stories/US-42.24.18-qc-web-runner-1-3-86.md) | Web-runner 1.3.86 — Bittensor root claim type removed (#5045); 6 / 6 AC, no bugs | done |
| [US-42.24.21](../stories/US-42.24.21-qc-web-runner-1-3-87.md) | Web-runner 1.3.87 — nominator unstaking eras (#5055); empty issue body, all 5 AC pass, no bugs | done |
| [US-42.24.22](../stories/US-42.24.22-qc-web-runner-1-3-88.md) | Web-runner 1.3.88 — ParaSpell API v2 (#5051) plus chain-list: PRDCTR, the TUSDT rename, and fifteen XCM routes removed; AC written out from the release note, 17 AC; 17 of 17 AC pass, no bugs | done |
| [US-42.24.23](../stories/US-42.24.23-qc-web-runner-1-3-89.md) | Web-runner 1.3.89 — repoint KAH↔PAH XCM refs (#5062), the P0; all 6 AC pass, no bugs — the route delivers both ways, so the build carries both halves of the fix | done |
| [US-42.24.24](../stories/US-42.24.24-qc-web-runner-1-3-90.md) | Web-runner 1.3.90 — sr25519 VRF signing (#5072) and Bittensor manual claim (#5064); 22 AC; 21 pass and AC-5 is skipped, the two-origin check now left open by three stories; two bugs found and both settled, BUG-42.24.24-01 fixed and verified, BUG-42.24.24-02 skipped as a test-device effect | done |
| [US-42.24.19](../stories/US-42.24.19-qc-web-runner-regression.md) | Web-runner 1.3.90 — full wallet regression, Android and iOS, fresh install and upgrade; three rounds, 31 bugs; round 3 ran 09-30 to 10-02 on the build going to beta and closed at 83 of 85 on each platform, the two left skipped for reasons outside the build; of its five bugs four are fixed and verified and one is monitoring | done |
| [US-42.24.20](../stories/US-42.24.20-qc-web-runner-verify-bugs.md) | Web-runner 1.3.90 — verify the bugs found during the update; 88 rows all settled, 81 fixed and verified, 6 closed no fix with a stated reason, 1 on monitoring; the AC each bug blocked were rerun on the fixed build | done |
| [US-42.25](../stories/US-42.25-qc-issue-5072-sr25519-vrf-signing.md) | sr25519 VRF signing for dApp key derivation (#5072) — PR #5076, AC written from the diff; 11 / 11 AC, no bugs; the multi-origin, locale and refusal checks were dropped from scope, not run | done |
| [US-42.26](../stories/US-42.26-qc-release-extension-v1-3-90.md) | Release gate for Extension v1.3.90 — sr25519 VRF signing (#5072) and Bittensor manual claim (#5064), four build stages; all four pass, 16 of 18 AC, 2 skipped for want of a second origin | done |
| [US-42.27](../stories/US-42.27-qc-release-mobile.md) | Release gate for Mobile, the build carrying web-runner 1.3.90 (#2057) — four stages: a full regression on each beta build, TestFlight and Google Play beta, then a quick recheck on each production build; 82 fresh-install lines per platform carried from US-42.24.19's 85, with its three upgrade lines becoming the upgrade recheck; closed 10-09 as v1.2.45(534)b-v16 — all four stages pass, 81 of 82 lines on each beta build with REG-32 skipped, then the upgrade rechecks and both production rechecks | done |
| [US-42.28](../stories/US-42.28-qc-chainlist-710-maintenance.md) | Maintenance of chainlist (ChainList #710) on Extension — 61 chains set INACTIVE, 24 added, RPC lists rewritten on 69, and 102 Bittensor subnets resynced; 306 checklist lines, one per chain so a session can tick what it got through, plus the balance-survival and netuid checks that carry the risk; started 10-02; all 69 per-chain RPC lines pass plus RPC-X2, closed 10-07 with all 306 lines passing — the deactivated chains gone without taking balances or history with them, the 24 new chains working, the three fixes that landed 10-06 checked, and every Bittensor netuid read against taostats with its balance staying put | done |
| [US-42.29](../stories/US-42.29-qc-issue-5093-multisig-notifications.md) | Improve multisig notification (#5093) on Extension — notifications now carry an APPROVED or RESOLVED status instead of being deleted, an incomplete storage read resubscribes rather than reporting an empty list, and the screen follows the current account; 24 AC, written from the issue and corrected against the PR diff on 10-08 — two AC described behaviour the code cannot have, and two paths the code takes had no AC at all; closed 10-08 at 23 of 24, with the locale pass skipped — the notification stays, survives a failing RPC, and says what happened at each step | done |
| [US-42.30](../stories/US-42.30-qc-chainlist-710-final-recheck.md) | Chainlist final RPC re-check and late syncs (ChainList #710) on Extension — two commits landed on the branch after US-42.28 closed: 28 RPCs removed and 20 added across a 455-endpoint re-check, Stakeworld moved domain on seven chains, three more chains deactivated, BEVM renamed to GEB, a testnet reset, and two more Bittensor subnets; 33 check lines, with a table naming the US-42.28 ticks each one invalidates; closed 10-09 at 33 of 33, no bug — every RPC line holds, the three newly deactivated chains take the count to 64, GEB keeps its balance through the rename, and Atleta connects on its new genesis; the full 72-chain provider change list was also checked on a dev build, confirming the published list has gone out rather than only working in the PR build | done |
| [US-42.31](../stories/US-42.31-qc-release-extension-v1-3-91.md) | Release SubWallet Extension v1.3.91 — the release gate for the two items in the 10-09 release note, multisig notification (#5093) and the chainlist maintenance (ChainList #710), across dev merge, master build, draft release and production, with a regression pass at each stage; also picks up the locale check US-42.29 skipped and confirms the build ships a published chain-list rather than a PR build; 105 AC; started 10-30, now 88 of 105 — the multisig half passes 23 of 23 on testnet plus the live-network re-check, and the chainlist half followed on 11-02 at 32 of 32, run on both a fresh install and an upgrade from v1.3.90. AC-1a was one line covering the whole feature, which a tester cannot tick a piece at a time; it is now AC-1a-01 to AC-1a-23, from the AC US-42.29 proved the feature against. AC-1c was added for the live-network re-check and passes — a real pending multisig on Polkadot Asset Hub, two signatories. AC-1b got the same treatment on 11-02: one line for the whole chainlist change became 32, from the sections of ChainList #710. AC-2 followed: regression on dev was one line pointing at a 17-line checklist shared by all four stages, so a day of regression testing could not be recorded without claiming the later stages too; it is now AC-2-01 to AC-2-31, and the same 31 lines serve the master and draft passes while production is a deliberately shallower recheck (AC-7c). all 31 ran the same day and pass, so dev is finished on both the release content and the regression. Stage 2, the master build, passes on 2026-11-17 (1.3.91-2, commit 6353d2e098): AC-3a, AC-3b, AC-4 and AC-12, with the same 95 regression cases rerun. AC-12 also settles the chain-list question the story has carried since 10-12 — master takes the published 0.2.132 and keeps fetchLatestChainData(), and ChainList #710 arrives inside that release rather than through PR #5096, which is still open and would undo both. Stage 3, the draft release, passes the same day and is the deepest stage of the four: AC-5a, AC-5b, AC-6, AC-8, AC-9, AC-14 and AC-15, the 95 cases again, then the release items repeated on a fresh install (AC-10) and on an upgrade from v1.3.90 (AC-11), which kept accounts, chains, settings and the master password with no data loss. Closed 11-30 at 104 of 105, all four stages run. Production passed on the published build after v1.3.91 was released 11-18 — AC-7a, AC-7b and AC-7c, the reduced recheck of unlock, balances, one send, one swap, the multisig notification and Manage networks. The release's build date is 11-16, the same build tested at draft, so nothing was rebuilt between the last test and the publish. The one AC left is AC-13, skipped deliberately: the five multisig strings are still English in vi, ja, ru and zh, the gap US-18.5 is open on | done |
| [US-42.32](../stories/US-42.32-qc-webapp-pr5011-latest-code-1-3-86.md) | Web App after PR #5011 brought the Extension's 1.3.86 code across (issue #5004) — 932 files and 1,634 commits, of which nine are this issue's own work: turn off all networks, import from Trust Wallet, subnet token names, the asset display name, nested NFT with its bundle detail and structure view, alpha token transfer between validators, earning terms in i18n, crowdloan removed, and a rewrite of the translation keys across all five locales. The merge reaches Extension v1.3.86. 112 AC — 108 across the ten features, written from the diff and from the developer scope comment, plus the regression pass over the merge, the fresh and returning-user runs and a console check. Two reviews: the first found six wrong AC, one asserting a same-validator check the code does not have; the second found four features missing entirely, because the scope lives in an issue comment and those four carry their own issue numbers in their commit titles. Started 2026-11-03 on the Web App build from PR #5011. 103 of 112 AC settled so far: turn off all networks 11 of 12, locked balance 8 of 8, crowdloan removed 4 of 4, import from Trust Wallet 14 of 14, subnet token names 4 of 4, asset display name 8 of 8, nested NFT 16 of 16, NFT without tokenOfOwnerByIndex 5 of 5, alpha token transfer 16 of 16, and the merge-level checks AC-15 to AC-18 all pass. XCM destination fee 5 of 7, with AC-13-01 and AC-13-07 failing on BUG-42.32-02, chain enabling 2 of 2, earning terms i18n 3 of 3, translation keys 3 of 3. Two bugs so far: BUG-42.32-01, after turn-off-all-networks substrate networks will not re-enable while EVM ones do, though pointing the chain at another valid RPC does (P1, fails AC-1-09), BUG-42.32-02, the cross-chain fee display — DOT to Kusama Asset Hub shows one Estimated fee row with no cross-chain fee at all where the Extension shows both, and ASTR to Hydration leads with the dollar value and rounds the cross-chain fee to 0 (P1), and BUG-42.32-03, the Swap screen does not load at all and the in-app Reload link does not recover it, which blocks AC-12 in full (P1), and BUG-42.32-04, the four new earning terms strings left English in vi, ja, ru and zh (P2) | in-progress |
| [US-42.33](../stories/US-42.33-qc-issue-5112-bittensor-tao-subnet.md) | Bittensor TAO and subnet support on Extension (#5112, PR #5113) — yield figures from the chain, one alpha valuation across Assets, Earning and Swap, unstake and change-validator minimums, swap TAO → alpha on root stake, root claim, the per-subnet validator picker, Send alpha checks, locked alpha on unstake and swap, copy and locales, and the empty-position request fix; 91 AC (90 written 12-01, AC-2-07 split in two on 12-02) from the issue's checklist and US-12.24's commit record. First run 12-01, by Playwright on the tester's mainnet account with every flow stopped at its confirmation screen, plus accounts and subnets found on the chain in the evening: 51 pass, 14 fail, 25 not run (signed transactions, states the chain does not have today, request counting, upgrade and regression). 6 bugs, 2 P2 and 4 P3. The top one, BUG-42.33-01, is every new Swap and Send alpha refusal showing a raw translation key, because the i18n build step drops keys built at runtime; it alone fails 10 AC, each refused for the right reason. PR #5113 is open and unreviewed since 10-30; the build under test is the Koni Dev build of 10-30 10:09 on refs/pull/5113/merge, which carries every commit on the PR and reads the dev static cache. The pool cards' figure is split by cache — the dev cache carries `upToApr` on 230 pools, production on none — so AC-1-09 expects "—" on production rather than failing the extension. Ledger, the rest of the request-load work, subnet symbol sync and BE-1's production half are unticked on the issue and listed as not in scope. Rechecked 12-02 on the fix build (PR head `f107670913`): BUG-42.33-01, -04 and -07 fixed, -02 and -06 closed no fix, no new bug; AC-2-07 split in two. Closed 12-02 at 76 pass, 3 fail (AC-1-03, AC-10-08, AC-11-02), 11 skipped (signed transactions with no funded account, chain states that do not exist today, and the regression pass, not needed for a Bittensor-only story) and 1 not run (AC-11-06, waiting on the developer) | done |
| [US-42.34](../stories/US-42.34-qc-release-extension-v1-3-92.md) | Release SubWallet Extension v1.3.92 — the release gate for the one item in the 12-02 release note, Bittensor TAO & subnet support (#5112, PR #5113 merged into subwallet-dev 12-02), across dev merge, master build, draft release and production, with a regression pass at each stage. 64 AC: 20 release-item lines from US-42.33, the 31-line regression pass, the later stages, fresh install, upgrade from v1.3.91, and a check that the production static data carries the Bittensor pool rate (0 of 132 on 12-02). Stage 1 (dev) in the 12-03 report: the Bittensor item passes 19 of 20 (one skipped, no funded account), the regression pass 16 of 31 with 15 skipped and none failed; no bug. Master build, draft release and production passed (tester), v1.3.92 published 2026-12-07; production data carries the rate on all 139 Bittensor pools (12-16). Closed 12-16 at 47 of 64 pass, 17 skipped, none failed | done |
| [US-42.35](../stories/US-42.35-qc-issue-5126-cardano-backend.md) | Cardano reads move to the SubWallet backend on Extension (#5126, PR #5127) — balances, transfers and dApp requests served from the backend (Koios data in Blockfrost format) instead of Blockfrost through the old proxy, and a failed read shown as an error instead of 0. 23 AC, written 12-16 from the code. Run 12-16 on the PR build against v1.3.92, by Playwright and by the tester on Preprod: 21 of 22 pass, 1 skipped (ADA has no Max button). No bug in the extension code of the PR; BUG-42.35-01 (P3, older, "Try again later" for amounts under the minimum) fixed on the dev backend and checked on the PR build, and BUG-42.35-02 (P2) came with that backend fix: ADA held with tokens could not be sent; fixed the same day, re-checked on the PR build at `237edce480`. With the backend down it keeps the last balance and tells dApps the read failed, where v1.3.92 shows 0. | done |
| [US-42.36](../stories/US-42.36-qc-mobile-pr2061-web-runner-1-3-92.md) | Mobile PR #2061, web-runner update with Extension v1.3.91 and v1.3.92 (Mobile #2060) — multisig notifications, chain list 0.2.132 and Bittensor TAO and subnet support ported to the Mobile app, plus Mobile-only fixes (Transfer double tap, network toggles, start-up restore). Checks written separately for Android and iOS, 47 each, on a fresh install and an upgrade from the store version 1.2.45 (534). Run 12-29: 94 of 94 pass, 47 on Android and 47 on iOS; one bug (BUG-42.36-01, P3, Android) fixed the same day | done |

More rows get added here as testing starts.

US-42.24 is the first story here to use a parent-and-sub-task numbering (`US-42.24.N`). The pages above it are numbered flat. This one is split because [#2057](https://github.com/Koniverse/SubWallet-Mobile/issues/2057) is a single tracker issue covering 18 web-runner versions, and each version is its own test session — flat numbering would have scattered them through the list with nothing showing they belong together.

## What this epic actually became — and the two holes it left

> **The stated rule is not the practice.** "Each dev epic gets **one** QA page named
> `US-42.<epic-number>`" describes a per-epic index. The 22 pages above are numbered
> **sequentially** and are three different kinds of thing: per-issue QC (42.1–42.5, 42.7, 42.13,
> 42.14, 42.15, 42.16, 42.17, 42.18, 42.20, 42.22, 42.23), per-release gate QC (42.6, 42.9, 42.10, 42.19, 42.21) and per-PR QC (42.11, 42.12). Neither the
> naming nor the one-page-per-epic promise survived contact. Recorded, not "fixed" — renumbering
> 22 pages to match a sentence would break every link to them, and the sentence is the cheaper
> thing to change.

**The sequence skips 8** — it runs 42.1…42.7, then 42.9. Nothing was deleted:
`git log --diff-filter=D` finds no such file in any branch, and no document references it. The
number was simply never used. *(Written as "8" rather than as an ID on purpose —
`scripts/koni-docs-check-ids.mjs` resolves every `US-N.M` token in prose and would flag the
literal as a dangling reference, which is the tool behaving correctly.)*

**No release-gate QC exists for v1.3.85 or v1.3.86.** [US-42.6](../stories/US-42.6-qc-release-extension-v1-3-84.md)
covers v1.3.84 with a 7-AC gate — dev build → master build → draft release → production recheck,
each with its own regression pass. Nothing equivalent was written for the two releases after it.

Why, on the evidence:

- **v1.3.84 was a 6-item release** (#5013, #5024 and four ChainList integrations). Six items
  crossing four build stages is what makes a release-gate story worth its 8 points.
- **v1.3.85 and v1.3.86 were single-issue releases** — #5042 and #5045, one each — and *both* were
  already QC'd at PR level by [US-42.11](../stories/US-42.11-qc-extension-pr5043-and-issue5045.md)
  (Extension, across fresh install **and** version upgrade) and
  [US-42.12](../stories/US-42.12-qc-webapp-pr5043-signing-prompt-security.md) (Web App). The
  release *content* was verified; only the pipeline gate was not.
- Both releases were cut inside [sprint-2026-W32](../sprint-2026-W32.md), the same window as
  US-42.11 / US-42.12 — so the QC effort went to the fixes, not to the build stages.

**So the gap is narrow but real:** for 1.3.85 and 1.3.86 nothing checked that the master, draft
and production builds carry what the dev build carried, and nothing ran a regression pass at
those stages. A single-issue release is exactly where a bad build is least likely to be noticed by
content testing, because there is only one thing to look at. **Recommended:** one combined
`QC — Release Extension v1.3.85 + v1.3.86` page rather than two, since the two releases are a day
apart and share a pipeline.

## Not covered here

- This page doesn't replace the test plan — it just shows results, not the plan itself.
