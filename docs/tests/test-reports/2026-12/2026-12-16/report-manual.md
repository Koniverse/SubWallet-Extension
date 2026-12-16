# Manual Test Report — EPIC-42 — 2026-12-16

| Field | Value |
|---|---|
| Epic | EPIC-42 — QA Coverage Tracking |
| Date | 2026-12-16 |
| Tester | MaiThuongNinni |
| Environment | Extension — Koni Dev build of PR #5127 (`refs/pull/5127/merge`, PR head `104ce9e734`, built 2026-12-04), manifest version 1.3.91; Chromium 1217 driven by Playwright; asks the dev backend (`be-dev.subwallet.app`). Compared with the published v1.3.92 (GitHub release `v1.3.92`) |
| Runner | Playwright (Claude Code), checked by the tester |
| Build under test | https://file.cdmteck.com/s/mdSyK98GSybP6HY (Chrome) |
| Stories tested | US-42.35 — done |
| Total bugs found | 2 |
| P0 | 0 |
| P1 | 0 |
| P2 | 1 |
| P3 | 1 |
| Status | done |

---

## US-42.35 — QC Cardano reads move to the SubWallet backend (#5126, PR #5127)

- Story written today from the code of PR #5127 and the backend PR (SubWallet-Monorepos #168, merged into `subwallet-backend-dev` on 12-15). What the developer did is in the story's Background.
- Run by Claude Code for the tester on 2026-12-16, on fresh profiles of the PR build and of v1.3.92 side by side.
- Accounts were found on the chain (Koios, public) and are listed under "Test accounts" below. The wallet takes Cardano addresses from outside only as watch-only accounts (as a QR signer it answers "keyringError", on both builds).
- For the dApp cases a throwaway seed account was made on a copy of the profile (0 ADA); its phrase was never written down, and the copy is deleted.
- Nothing was signed. Both sign requests were cancelled.
- "The backend down" means the test tool made every Cardano read of the wallet fail, on both builds.
- Screenshots are in this day's [img](img/) folder.

### Test accounts

Public addresses found on the chain, added to the wallet as watch-only accounts. Balances are as read on 2026-12-16; they are other people's wallets and will change.

| Name in the wallet | Address | Holds (2026-12-16) | Used for |
|---|---|---|---|
| QC ada tokens | `addr1q9u8mgk72kfqkgutp8sggzvjdm2nxax3kpfhvyzf3xxartfv9z0a748hpw6awzrgnnkcmn4hvstyy9gn5m0pga5vdwks4496hw` | 596.47 ADA, 40 UTxOs, some NIGHT | ADA balance, the backend-down case, the upgrade |
| QC ada many | `addr1qy95vag5yter2lw5anh94p9j3zuc9vsrwks9q0x8anw6t2j8w4y93hwj09d2hztp04ed05jq40xdqdh6fdmplguhs73szf602s` | About 1,662 ADA, 108 UTxOs | Balance, an account with many UTxOs |
| QC ada small | `addr1qywunx23w4cfn5gfrcpqg6nfm2vcydaj20xa5nrylf867d8nppyn447382lzk7wcwyvtk6myarkedzgwkljsf8jpfx8sf2jwnh` | 5.3 ADA, 2 UTxOs | Balance; one of its UTxOs is the "someone else's input" in the sign test |
| QC ada unused | `addr1qx2fxv2umyhttkxyxp8x0dlpdt3k6cwng5pxj3jhsydzer3n0d3vllmyqwsx5wktcd8cc3sq835lu7drv2xwl2wywfgse35a3x` | Never used, 0 ADA | An empty address shows 0 |
| QC usda | `addr1q9fgxsgq9k4fpmpup9czeq4hp9mtsvrwh0dzr03dpzehfx8kcmftf3dkp3fnndry3mj583npxsn6833fr8dk8flazrfshj6j56` | 101,782.86 USDA, 738,905 ADA | The USDA token |
| QC night | `addr1qywvnqa78x9npj5leqpz0p02h7wzzt03qxgl0stdlyl4t9kkety2dyjrxjls0e5fcapkr6hgc0rkwvd3kgacrkgd58fsccsyjr` | 16,530.89 NIGHT, 407,970 ADA | The NIGHT token |
| QC preprod | Preprod `addr_test1qr6nt66wzc4pxsyd6zahvsvrl9nacy0na2xttlhg2xhm8u8jveycs26ar0ue6qgexy52upnl6lrth464dafaty33a9fq5ptveh`, added to the wallet in its mainnet form `addr1q86nt66wzc4pxsyd6zahvsvrl9nacy0na2xttlhg2xhm8u8jveycs26ar0ue6qgexy52upnl6lrth464dafaty33a9fqhhkv4g` | 1,984.04 tADA | Preprod balance |

The wallet reads Preprod from an account's mainnet address, turned into its testnet form, so the Preprod account is added as `addr1…`. The dApp and sign cases also used a new seed account, "QC ada seed" (0 ADA), on a copy of the profile; its phrase was not written down and the copy is deleted.

### AC results

| AC | Description | Result | Notes | Screenshot |
|---|---|---|---|---|
| AC-1-01 | An account's ADA balance matches the chain explorer | ✅ Pass | Read at the same moment from the wallet and from Koios: 596.47 ADA (Koios 596.470225), 1,662.16 (1662.166848), 5.3 (5.305131) | ![](img/CARD-pr-QC-ada-tokens.png) |
| AC-1-02 | A Cardano native token held by the account shows with the right amount | ✅ Pass | USDA 101,782.86 (chain 101782860802, 6 decimals) and NIGHT 16,530.89 (chain 16530892274), each with its ADA. The same on v1.3.92 | ![](img/CARD-pr-QC-usda.png)<br>![](img/CARD-pr-QC-night.png) |
| AC-1-03 | An address never used shows 0 ADA, not an error | ✅ Pass | "ADA 0 $0" | ![](img/CARD-pr-QC-ada-unused.png) |
| AC-1-04 | Several Cardano accounts in one wallet all show their balance | ✅ Pass | Six Cardano accounts in one wallet, each with its own balance as above | |
| AC-1-05 | When the backend cannot answer, each account keeps its last balance instead of dropping to 0, and the balance comes back | ✅ Pass | With two reads refused: this build keeps "ADA 596.47". v1.3.92 under the same block shows "ADA 0" and a $0 total. When the reads were let through again both showed 596.47 | ![](img/CARD-pr-backend-down-home.png)<br>![](img/CARD-v1392-backend-down-home.png) |
| AC-1-06 | Cardano Preprod (testnet) shows its balance too | ✅ Pass | Preprod turned on: "tADA 1,984.04"; the dev backend's testnet route reads 1984044691 lovelace for the same address | ![](img/CARD-pr-preprod.png) |
| AC-1-07 | Balances match v1.3.92 on the same accounts at the same time | ✅ Pass | All six accounts read the same ADA and token amounts on both builds | |
| AC-2-01 | Send ADA: the fee shows, and the confirmation shows the amount and fee | ✅ Pass | Run by the tester on this build, on Cardano Preprod, with her own account MAIN ACC 1: 12 tADA to "QC ada tokens" (its Preprod address). "Transfer confirmation" shows Network Cardano Preproduction, Amount 12 tADA, Network fee 0.16 tADA | ![](img/CARD-pr-preprod-confirm.png) |
| AC-2-02 | Send a native token: same check, with the ADA that goes with it | ✅ Pass | Run by the tester on this build, on Cardano Preprod, with her own account MAIN ACC 1: 0.44 BLUEDOT to "QC ada tokens". "Transfer confirmation" shows Amount 0.44 BLUEDOT and Network fee 1.4 tADA. The 1.4 tADA is the network fee plus the tADA that must go with the token to the recipient: the code adds the two (`estimateCardanoFee` = fee + the ADA in the recipient's output). It is all shown as "Network fee", see Summary | ![](img/CARD-pr-preprod-bluedot-confirm.png) |
| AC-2-03 | Max fills an amount the transfer accepts | ⏭ Skip | ADA has no Max button: Send hides it for a native token on the same chain on Cardano, EVM and Bitcoin, on purpose since [Issue-4263] (commit `c16fb7f3b4`, 2025-05-26), so it is the same on v1.3.92. Nothing to fill | |
| AC-2-04 | With the backend down, Send says it cannot read the balance instead of building a transfer from 0 | ✅ Pass | Run by the tester on this build, on Cardano Preprod, with MAIN ACC 1 and the browser set offline (DevTools, Network: Offline): 12 tADA to "QC ada tokens". Send reads "Unable to get balance. Please re-enable the network" and Transfer stays disabled; the build-cardano-tx requests all fail and no transfer is built. Earlier, with only the Cardano reads blocked, the account kept its 596.47 ADA on the PR build, where v1.3.92 showed 0 | ![](img/CARD-pr-offline-send.png)<br>![](img/CARD-pr-backend-down-send.png) |
| AC-2-05 | After a signed transfer, the status turns to done once it is in a block, and both balances update without a reload | ✅ Pass | Signed by the tester on this build, on Cardano Preprod: 2 tADA from MAIN ACC 1 to itself, submitted 12:22 (UTC+7). The detail read "Processing", then "Completed" with the toast "Transaction completed" about 55 seconds after the submit. On the chain ([b62db9…9caa8d](https://preprod.cardanoscan.io/transaction/b62db94f488db66695e4745b2712413f90d3662d597615253ae48de9eb9caa8d)) it is in block 5,534,801 at 05:22:35 UTC, with a fee of 0.168581 tADA and two outputs back to the account (2 tADA and 9,972.99 tADA change). The balance went from 19,316.04 to 19,315.87 tADA, the fee and nothing else, as both sides are the same account | ![](img/CARD-pr-self-confirm.png)<br>![](img/CARD-pr-self-before.png)<br>![](img/CARD-pr-self-after.png) |
| AC-2-06 | The transfer shows in History with the right status, amount and fee | ✅ Pass | The same transfer in History: Transaction type Transfer, Network Cardano Preproduction, Sender and Recipient MAIN ACC 1, status Processing then Completed, hash b62db9…9caa8d (the chain's), Submitted 12:22 Dec 16 2026, Amount 2 tADA, Network fee 0.16 tADA. The fee on the chain is 0.168581, see Summary. The detail is titled "Receive token" for a transfer to oneself | ![](img/CARD-pr-history-processing.png)<br>![](img/CARD-pr-history-completed.png) |
| AC-3-01 | A dApp connects, and getBalance and getUtxos match what the wallet shows | ✅ Pass | https://example.com, CIP-30 `window.cardano.subwallet`: enable opens "Connect with SubWallet"; with the seed account connected, getNetworkId 1, getUsedAddresses and getChangeAddress give its address, getBalance "00" (0 ADA), getUtxos and a page of 50 an empty list, getCollateral null. The same on v1.3.92. Watch-only accounts are not given to dApps ("No Cardano address found"), on both builds | |
| AC-3-02 | getUtxos with a page size other than 100 returns the right page | ✅ Pass | Run by the tester on this build, from the console of https://example.com with MAIN ACC 1 connected. A web page always reads Cardano mainnet (the wallet has no network switch for Cardano dApps yet), and MAIN ACC 1 holds 1 UTxO there, checked on the chain. First run: getUtxos() 1; page 0 of size 1 gives 1, the same UTxO as getUtxos() (true); page 1 of size 1 gives 0, with no error. Second run, pages of size 3: getUtxos() 1, pages 0 to 3 give 1, 0, 0, 0, and 1 different UTxO in all, so nothing is repeated or lost. A page in the middle needs 4 or more UTxOs on mainnet, about 5 ADA, so it was not run; the 8 UTxOs the tester made on Preprod cannot be read from a web page. The code cuts the middle pages and pages across two backend pages of 100 as six unit tests in `CardanoApi.spec.ts` expect, which CI does not run | ![](img/CARD-pr-dapp-paging.png)<br>![](img/CARD-pr-dapp-paging-2.png) |
| AC-3-03 | With the backend down, the dApp gets an error saying the data could not be loaded, not an empty balance or UTxO list | ✅ Pass | This build: getBalance "Failed to load the account's balance, please try again", getUtxos and getCollateral "Failed to load the account's UTxOs, please try again" (code −2). v1.3.92 under the same block answers getBalance "00" and getUtxos an empty list, as if the account held nothing | |
| AC-3-04 | A sign request shows what the transaction takes from the account | ✅ Pass | A transaction spending another address's UTxO and paying 1 ADA to the account: "Transaction request — Transaction summary 0 ADA", To account QC ada seed, Estimated fee 0.2 ADA. Cancel returns "Sign transaction declined" | ![](img/CARD-pr-sign-other-input.png) |
| AC-3-05 | A sign request using an input that is not on chain yet is refused with its message | ✅ Pass | Input from a transaction that does not exist: refused before any request opens, "An input of the transaction is not on chain yet, please try again once the transaction it comes from is confirmed". v1.3.92 opens the request for the same transaction, showing 0 ADA | ![](img/CARD-v1392-sign-fake-input.png) |
| AC-4-01 | Cardano data comes from the SubWallet backend; nothing goes to the old proxy | ✅ Pass | Requests seen over 110 seconds: `be-dev.subwallet.app/api/cardano/mainnet/addresses/…` only. v1.3.92 asks `external-services.subwallet.app/cardano/…` | |
| AC-4-02 | Opening the wallet with several Cardano accounts does not send one request per account per token over and over | ✅ Pass | 5 address reads in 110 seconds with four Cardano accounts, the same count as v1.3.92; no read per token | |
| AC-5-01 | The PR holds on a fresh install | ✅ Pass | Every run above was on a new profile | |
| AC-5-02 | It holds on an upgrade from v1.3.92, with Cardano accounts and balances intact | ✅ Pass | v1.3.92 installed from a folder with the Cardano accounts, then the folder replaced by the PR build (same extension id): 596.47, 1,665.19 and 0 ADA before and after | ![](img/CARD-upgrade-pr.png) |

### Amount checks on Send

Run by the tester on this build, on Cardano Preprod, with MAIN ACC 1 (19,315.36 tADA, plus BLUEDOT and four other test tokens) sending tADA to itself. Cardano needs what is sent and what comes back to the sender to each hold at least about 1 ADA, more when tokens go with it.

| Amount | What it checks | Result | Screenshot |
|---|---|---|---|
| 0 | Zero | ✅ "Amount must be greater than 0" under the amount | ![](img/CARD-pr-amount-zero.png) |
| 0.2 | Sent amount under the minimum | ❌ "Unable to perform this transaction at the moment. Try again later" (BUG-42.35-01) | ![](img/BUG-42.35-01-pr-0.2.png) |
| 1.234567 | Six decimals, the most ADA has | ✅ Accepted; a seventh decimal cannot be typed | ![](img/CARD-pr-amount-decimals.png) |
| 19313 | About 2.18 tADA comes back | ✅ Transfer confirmation: Amount 19,313 tADA, Network fee 0.19 tADA (0.19207 in the page). Cancelled | ![](img/CARD-pr-amount-19313-confirm.png) |
| 19314 | About 1.18 tADA comes back, with all the account's tokens | ❌ Same "Try again later" (BUG-42.35-01). On the chain the account's tokens sit with its large UTxOs, so what comes back has to carry them and needs more than 1.18 tADA | ![](img/BUG-42.35-01-pr-19314.png) |
| 19315 | About 0.18 tADA comes back | ❌ Same "Try again later" (BUG-42.35-01) | ![](img/BUG-42.35-01-pr-19315.png) |
| 19315.36 | The whole balance, as a Max button would fill it | ❌ Same "Try again later" (BUG-42.35-01). Nothing is left for the fee, so the message should say the fee cannot be paid | ![](img/BUG-42.35-01-pr-whole-balance.png) |
| 19316 | More than the balance | ✅ "Amount must be equal or less than 19315.36" under the amount | ![](img/CARD-pr-amount-over.png) |

Later the same day the dev changed the dev backend so that it answers in the words the extension turns into a sentence. The tester tried again on the same build and account:

| Amount | What it checks | Result | Screenshot |
|---|---|---|---|
| 0.6 | Sent amount under the minimum | ✅ "Amount too low. Increase your amount above 0.96975 tADA and try again" | ![](img/CARD-pr-fixed-0.6.png) |
| 19315 | Too little comes back | ✅ "Insufficient tADA balance to perform transaction. Top up tADA and try again" | ![](img/CARD-pr-fixed-19315.png) |
| 19313 | About 2.18 tADA comes back, which went through before the change | ❌ "Insufficient tADA balance to perform transaction. Top up tADA and try again" (BUG-42.35-02) | ![](img/BUG-42.35-02-19313.png) |
| 9000 | An amount the account's ADA-only UTxOs cover | ✅ Transfer confirmation: Amount 9,000 tADA, Network fee 0.17 tADA. Cancelled | ![](img/BUG-42.35-02-9000-confirm.png) |

Late in the afternoon the dev pushed two commits to PR #5127 and changed the dev backend again: `9199f9d593` (a transfer the backend refuses says why, and how much can be sent) and `237edce480` (the most ADA that can be sent comes from the backend, counting the ADA held with tokens). The tester ran the new build (`pr-5127-build-2026-12-16_10-05`, PR head `237edce480`, manifest 1.3.91) on the same account:

| Amount | What it checks | Result | Screenshot |
|---|---|---|---|
| 0.2 | Sent amount under the minimum | ✅ "Amount too low. Increase your amount above 0.96975 tADA and try again" | ![](img/CARD-pr2-0.2.png) |
| 19313 | ADA held with tokens is counted again (BUG-42.35-02) | ✅ Transfer confirmation: Amount 19,313 tADA, Network fee 0.19 tADA. Cancelled | ![](img/CARD-pr2-19313-confirm.png) |
| 19314 | More than can be sent | ✅ "Amount must be equal or less than 19313.14" under the amount, before Transfer is pressed. The dev backend names 19,313.144959 tADA as the most this account can send: all its tADA less the fee and the about 2.03 tADA its tokens must keep | ![](img/CARD-pr2-19314-max.png) |

### Bugs

| ID | Title | Steps to reproduce | Actual | Expected | Severity | Status | Screenshot |
|---|---|---|---|---|---|---|---|
| BUG-42.35-01 | Send ADA: when the amount sent or the ADA left is under Cardano's minimum, the error says "Try again later" instead of why | 1. Use a Cardano account with 1.19 ADA (the tester's account MAIN ACC 1, on v1.3.92). Open Send and pick ADA on Cardano. The Transfer screen opens.<br>2. Enter a recipient and 1 as the amount, then press Transfer. A red message shows at the top.<br>3. Change the amount to 1.19, then to 0.5, and press Transfer each time. The same red message shows.<br>4. On the PR build, on Cardano Preprod with 19,315.36 tADA, send 0.2, 19314, 19315 and 19315.36 tADA. The same red message shows each time. | - Every time the message reads "Unable to perform this transaction at the moment. Try again later".<br>- Trying again later does not help. Cardano needs what is sent and what comes back to the sender to each be at least about 1 ADA (more when tokens come back with it), and the fee is about 0.17 ADA. With 1.19 ADA no amount can be sent.<br>- ADA has no Max button, so sending everything is not possible either. | - The message says why, for example "At least about 1 ADA must be sent" or "Not enough ADA: at least about 1 ADA must stay in the account after the fee", or for the whole balance that the fee cannot be paid.<br>- Or the amount the account can send is shown. | P3 | fixed — the dev backend changed on 12-16 and PR #5127 took `9199f9d593`; checked by the tester on the PR build: 0.6 and 0.2 say why, and 19314 is stopped at the most that can be sent. Found on v1.3.92, not from PR #5127 | ![](img/BUG-42.35-01-pr-0.2.png)<br>![](img/BUG-42.35-01-pr-19315.png)<br>![](img/CARD-pr-fixed-0.6.png)<br>![](img/CARD-pr2-19314-max.png) |
| BUG-42.35-02 | Send tADA: ADA that sits with tokens cannot be sent, the wallet says "Insufficient tADA balance" while the balance is enough | 1. Use MAIN ACC 1 on Cardano Preprod on the PR build. The account shows 19,315.36 tADA; about 9,335 tADA of it sits with BLUEDOT and other test tokens.<br>2. Open Send, pick tADA, send to MAIN ACC 1, enter 19313, press Transfer. A red message shows at the top.<br>3. Change the amount to 9000 and press Transfer. The confirmation opens. | - 19313 tADA: "Insufficient tADA balance to perform transaction. Top up tADA and try again", though 19,315.36 tADA is shown and the same amount reached the confirmation earlier the same day.<br>- 9000 tADA works. Only the ADA held without tokens, about 9,980 tADA, can be sent.<br>- Asked directly, the dev backend counts 9,980.48 tADA of inputs for this account. For the tester's mainnet account, 1.19 ADA held with 9 NIGHT, it counts 0, so no ADA can be sent from it at all.<br>- The backend before the change (still running on production) builds the 19313 transfer, so it comes from the change. | - All the ADA shown as available can be sent; the tokens held with it go back to the sender with the change.<br>- Or, if part of the ADA cannot be used, the available balance says so. | P2 | fixed — the dev backend changed again on 12-16; checked by the tester on the new PR build (19313 reaches the confirmation) and on the backend directly (it counts all 19,315.37 tADA; the mainnet account's 1.19 ADA held with NIGHT is counted too) | ![](img/BUG-42.35-02-19313.png)<br>![](img/BUG-42.35-02-9000-confirm.png)<br>![](img/CARD-pr2-19313-confirm.png) |

## Summary

Session done. US-42.35 ran on the PR #5127 build against v1.3.92. 21 of 22 AC pass, 1 is skipped. No bug in the extension code of the PR. Two bugs logged, both fixed the same day: BUG-42.35-01 (P3, older) and BUG-42.35-02 (P2, from the first backend fix).

The change does what it says. Balances, tokens and Preprod read right from the new backend. When the backend cannot answer, the wallet keeps the last balance and tells a dApp the data could not be loaded, where v1.3.92 shows 0 ADA and tells the dApp the account is empty. A sign request with an input that is not on chain yet is refused.

The tester ran the send on Cardano Preprod with her own account: 12 tADA (AC-2-01) and 0.44 BLUEDOT (AC-2-02), each confirmation with its amount and fee; offline, Send says it cannot get the balance and builds nothing (AC-2-04). From a web page's console the tester also read UTxO pages of size 1 and 3 (AC-3-02, on an account with 1 UTxO on mainnet). She also signed one: 2 tADA to herself, completed in about 55 seconds, its balance and History right (AC-2-05, AC-2-06). The one skipped line is AC-2-03: ADA has no Max button, on purpose. She also tried eight amounts on Send: zero, more than the balance and decimals (six accepted, a seventh cannot be typed) are handled well; 0.2, 19314, 19315 and the whole balance 19315.36 tADA all get "Try again later" (BUG-42.35-01).

BUG-42.35-01 (P3): on v1.3.92, an account with 1.19 ADA gets "Unable to perform this transaction at the moment. Try again later" for 1, 1.19 and 0.5 ADA; on the PR build an account with 19,315.36 tADA gets it for 0.2 tADA (too little sent) for 19314 and 19315 (too little left) and for the whole balance, 19315.36 (nothing left for the fee). Nothing can be sent from that balance, as what goes and what comes back must each be about 1 ADA or more, so "try again later" is wrong. Asked directly, the backend that builds the transfer answers "TxBuildError: … lovelace are missing: the transaction takes …, the fee of … and change of at least … included…", on dev and on production; the extension only turns two other backend messages into a sentence ("less than the minimum UTXO value", "Insufficient input in transaction"), and shows the generic one for everything else. The transfer code is not changed by PR #5127.

Later on 12-16 the dev changed the dev backend for BUG-42.35-01. On the PR build, 0.6 and 19315 tADA now say why, so it is fixed.

BUG-42.35-02 (P2) came with that change: the dev backend no longer uses ADA held together with tokens. MAIN ACC 1 shows 19,315.36 tADA but can send only about 9,980; 19313 tADA, which reached the confirmation earlier the same day, now gets "Insufficient tADA balance". An account whose only ADA sits with a token, like the tester's mainnet account with 1.19 ADA and 9 NIGHT, can send no ADA at all. Asked directly, the backend before the change (still running on production) builds the same transfer, so it comes from the change.

Late in the afternoon the dev fixed both in PR #5127 (`9199f9d593`, `237edce480`) and in the dev backend. On the new build 19313 tADA reaches the confirmation again, and an amount over what can be sent is stopped under the amount box with the most that can be sent (19313.14).

Worth asking, not logged:
- A dApp that asks anything straight after enable gets "No Cardano address found": signTx in our run, getUtxos in the tester's. After getUsedAddresses the same calls work. The same on v1.3.92, so not this PR, but a real dApp that does not ask for the address first would fail.
- The PR build's manifest reads 1.3.91 (built on 12-04 before the version bump), so on top of v1.3.92 it is a lower version number. It loaded and kept its data in the upgrade test.
- Send a Cardano token: the confirmation of 0.44 BLUEDOT shows "Network fee 1.4 tADA". Most of it is not a fee: it is the tADA that has to go to the recipient with the token, added to the fee by the code. The user is not told that this tADA ends up in the recipient's account. Should the confirmation show it as its own line?
- Fees are cut rather than rounded: the 2 tADA transfer shows "Network fee 0.16 tADA" on the confirmation and in History, where the chain charged 0.168581 tADA (0.17). The balance drop, 0.17, does not match the fee shown. The same cut showed on Bittensor's change-validator confirmation in the v1.3.92 gate.
- History titles a transfer to oneself "Receive token".
- A web page connected to Cardano always reads mainnet. The wallet has no way to switch a Cardano dApp to Preprod (only EVM dApps can switch), so a dApp cannot be tried on the testnet.
