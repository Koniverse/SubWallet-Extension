# Manual Test Report — EPIC-42 — 2026-12-02

| Field | Value |
|---|---|
| Epic | EPIC-42 — QA Coverage Tracking |
| Date | 2026-12-02 |
| Tester | MaiThuongNinni |
| Environment | Extension — Koni Dev build of PR #5113 (`refs/pull/5113/merge`, PR head `f107670913`, built 2026-12-01), manifest version 1.3.91; Chromium 1217 driven by Playwright; reads the dev static cache. Compared with v1.3.90 (`master-build draft version 90`) |
| Runner | Playwright (Claude Code), checked by the tester |
| Build under test | https://file.cdmteck.com/s/5sM5XiWfgXH7giD (Chrome) |
| Stories tested | US-42.33 — done |
| Total bugs found | 0 |
| P0 | 0 |
| P1 | 0 |
| P2 | 0 |
| P3 | 0 |
| Status | done |

---

## US-42.33 — QC Bittensor TAO & subnet support (#5112, PR #5113)

- Carried on from [2026-12-01](../2026-12-01/report-manual.md), which logged five bugs and left 25 of 90 AC not run.
- The developer posted a new build with fixes on 2026-12-01: five new commits on PR #5113, the last `f107670913`. In the tester's checklist on [issue #5112](https://github.com/Koniverse/SubWallet-Extension/issues/5112), bugs 1, 3 (Missing APR, BUG-42.33-07) and 4 are ticked. Bug 2 is left open, and the developer keeps it on purpose (an APR of 0 in the title does not look good).
- Rechecked by Claude Code for the tester. Swap and Send ran on the evening of 12-01 (about 17:50 to 18:40, UTC+7). Earning and the AC run for the first time ran on the morning of 12-02, until about 11:30. The remaining reruns, AC-13, AC-14 and AC-15 ran in the afternoon, about 13:00 to 15:00. Account `5HMtFE…eS8CCx`, as a QR-signer account, on a fresh profile.
- Nothing was signed. Every flow stopped at the confirmation screen and pressed Cancel.
- This build opens a Compliance Confirmation the first time Earning is opened. The tester allowed ticking it on the test profile, and it was ticked there.
- On a fresh profile Bittensor kept saying "Unable to get balance. Please re-enable the network". The old 10-30 build on a fresh profile did the same, so it is not this build. The cause: when the first RPC (Opentensor) drops, the wallet moves to the second (Latent, `wss://lite.sub.latent.to`), which did not answer on 12-01 or 12-02. On the test profile the network was set back to Opentensor before each run.
- Screenshots are in this day's [img](img/) folder.

### Bugs rechecked

| Item | Found in | Severity | What it is | State | Screenshot |
|---|---|---|---|---|---|
| BUG-42.33-01 | [2026-12-01](../2026-12-01/report-manual.md) | P2 | Swap and Send alpha: error messages show code text instead of a sentence | ✅ Fixed — every message is now a sentence. Swap TAO → SN51, 100,000 TAO: "You can swap up to 96039.8 TAO of your staked balance". Send SN51, 0.0000001 ת: "Amount must be at least 0.00087 ת". The four refusals from the evening run read as sentences too (see AC-10-01, AC-10-05, AC-10-06, AC-10-07 below). The 13 messages are in all five languages of the build (en, ja, ru, vi, zh) | ![](img/BUG-42.33-01-recheck-swap.png)<br>![](img/BUG-42.33-01-recheck-send.png) |
| BUG-42.33-02 | [2026-12-01](../2026-12-01/report-manual.md) | P3 | Earning, subnet with 0% APR: the start screen shows no APR in its title | ⏭️ Closed no fix — the developer keeps it on purpose: an APR of 0 in the title does not look good. Unchanged: the Roa 57 card reads "0 %" and the title reads "Earn ح with Roa 57" | ![](img/BUG-42.33-02-recheck.png) |
| BUG-42.33-04 | [2026-12-01](../2026-12-01/report-manual.md) | P2 | Earning, subnet Unstake: the expected amount does not take off the price move the screen warns about | ✅ Fixed — "Expected TAO to receive" now shows what the chain's own simulation returns, with the price move taken off. Lium.io 51, Arbos, 20,000 ת: 2,221.5 TAO, and the chain simulation gave 2,221.52 TAO at the same time. 5,000 ת: 560.39 TAO, and the simulation gave 560.39 TAO. The screenshot of 5,000 ת was retaken a few minutes later at a new rate (1 TAO = 8.91 ת): 558.75 TAO, simulation 558.62 TAO. The unstaking fee is now taken off as well, see Summary | ![](img/BUG-42.33-04-recheck-20000.png)<br>![](img/BUG-42.33-04-recheck-5000.png)<br>![](img/BUG-42.33-04-recheck-confirm.png) |
| BUG-42.33-06 | [2026-12-01](../2026-12-01/report-manual.md) | P3 | Earning, subnet Unstake: leaving too little stake gives an error with no number | ⏭️ Closed no fix — known, the developer keeps it on purpose for now. Unchanged: Openτensor Foundaτion, Max − 0.001 ת gives "Invalid. If you unstake this amount your active stake would fall below minimum active threshold" | ![](img/BUG-42.33-06-recheck.png) |
| BUG-42.33-07 | [2026-12-01](../2026-12-01/report-manual.md) | P2 | Earning, TAO earning options: every Bittensor card shows "—" instead of a rate | ✅ Fixed on this build — every card shows a rate again: TAO (Bittensor) "Up to 5.57 %", Chutes 64 "Up to 34.59 %", Lium.io 51 "Up to 32.03 %". v1.3.90 on the same day: Chutes 64 "Emission: 0.76 %", Lium.io 51 "Emission: 1.56 %", nothing on TAO (Bittensor). The card code did not change; the dev data was rebuilt at 2026-12-01 10:41 UTC with the rate on all 132 Bittensor pools. The production data (2026-12-01 04:56 UTC) still has the rate on 0 of 132, see Summary | ![](img/BUG-42.33-07-recheck.png)<br>![](img/BUG-42.33-07-v1390.png) |

### AC results

AC that failed on 12-01 because of a fixed bug, run again on this build:

| AC | Description | Result | Notes | Screenshot |
|---|---|---|---|---|
| AC-1-03 | A subnet that paid no staker in the last epoch reads "0% APR", not "—" and not a blank | ❌ Fail | Unchanged: the Roa 57 card reads "0 %", the title reads "Earn ح with Roa 57". BUG-42.33-02 is closed no fix, kept on purpose by the developer | ![](img/BUG-42.33-02-recheck.png) |
| AC-1-08 | On a build reading the dev cache, the subnet pool cards read "Up to X%" and a measured zero reads "0%" | ✅ Pass | Chutes 64 "Up to 34.59 %", Lium.io 51 "Up to 32.03 %", Roa 57 "0 %" | ![](img/BUG-42.33-07-recheck.png) |
| AC-8-02 | The unstake preview's amount matches what arrives | ✅ Pass | The preview is now what the chain's own simulation says will arrive: 20,000 ת previews 2,221.5 TAO, simulation 2,221.52; 5,000 ת previews 560.39 TAO, simulation 560.39. Nothing was signed, so the arrival itself was not seen | ![](img/BUG-42.33-04-recheck-20000.png)<br>![](img/BUG-42.33-04-recheck-5000.png) |
| AC-10-01 | A subnet that does not allow transfers refuses the send before signing | ✅ Pass | Compute Horde 12, 1 μ: "Transfers of μ are switched off on this subnet" | ![](img/AC-10-01-recheck.png) |
| AC-10-02 | An amount below the per-subnet minimum is refused, and the message names the minimum | ✅ Pass | SN51, 0.0000001 ת: "Amount must be at least 0.00087 ת" | ![](img/BUG-42.33-01-recheck-send.png) |
| AC-10-05 | Sending locked alpha to a recipient with a lock on another validator is refused with that reason | ✅ Pass | NIOME 55, 3,000 ث to `5GbAPr…JcgxgcP`: "Part of your ث is locked, and the recipient already holds locked alpha with another validator on this subnet. Send at most 2095.31 ث" | ![](img/AC-10-05-recheck.png) |
| AC-10-06 | Sending locked alpha to a recipient who has not opted in is refused with that reason | ✅ Pass | Bitcast 93, 6,000 ᚃ to `5F4qbV…i3Z5i6CCXX`: "Part of your ᚃ is locked and would reach the recipient locked, which the recipient does not accept. Send at most 5390.02 ᚃ" | ![](img/AC-10-06-recheck.png) |
| AC-10-07 | A recipient already staked to 128 validators is refused with that reason | ✅ Pass | Bitcast 93, 1 ᚃ to `5HSzRt…eEeo3AYS`: "The recipient already holds stake from others on too many validators to receive on a new one. Send to a validator the recipient already holds" | ![](img/AC-10-07-recheck.png) |
| AC-12-04 | No screen this PR touches shows a raw translation key | ✅ Pass | Swap and Send alpha, the two screens that showed raw keys on 12-01, now show sentences in every case above | ![](img/BUG-42.33-01-recheck-swap.png) |
| AC-5-01 | With no root stake, the swap is blocked and the message says why | ✅ Pass | Account `5FcP6Z…uuMH4si` (stake on subnet 51 only, no root stake). Swap TAO → SN51, 1 TAO: the form shows "Staked balance: 0 TAO", and pressing Swap gives "You have no staked TAO to swap. Swaps use your staked TAO, not your transferable balance" | ![](img/AC-5-01-no-root-stake.png) |
| AC-5-07 | Root stake still inside the unlock interval is not used, and the message says so | ⏭ Skip | Cannot happen on the chain today: the chain's unlock interval for root stake (`RootStakeUnlockInterval`) reads 0, so no root stake is ever held back. The build has its own message for that case ("Your staked TAO changed recently and can't be swapped yet. Try again later"). The 12-01 reading was wrong: the Max limit (95,722.67 then, 96,039.8 today, of 129,660.31 TAO) is the part of the stake the chain says is free to move, not stake inside the unlock interval. Going over it now gives "You can swap up to 96039.8 TAO of your staked balance", see Summary | ![](img/BUG-42.33-01-recheck-swap.png) |
| AC-5-08 | A root stake too small to split gets a clear message, not a silent failure | ✅ Pass | Account `5CPbX4…pzonxYpN` (root stake 0.013 TAO spread over four validators). Swap 0.0035 TAO → SN51: "This amount can't be split across your validators. Try a slightly different amount" | ![](img/AC-5-08-cannot-split.png) |
| AC-10-08 | Sending to another address of your own moves no lock and asks nothing | ❌ Fail | The code text is gone, the outcome is the same as on 12-01. A second own account `5G1L1e…HSYUpn` was added to a copy of the profile. Bitcast 93, 6,000 ᚃ to it: "Part of your ᚃ is locked and would reach the recipient locked, which the recipient does not accept. Send at most 5409.84 ᚃ", because on the chain that account has not opted in. Sending to the same address: "Recipient address must be different from sender address". The question for the developer from 12-01 still stands | ![](img/AC-10-08-own-address.png)<br>![](img/AC-10-08-same-address.png) |

Run for the first time today:

| AC | Description | Result | Notes | Screenshot |
|---|---|---|---|---|
| AC-1-04 | A subnet with no figure at all reads "—" | ✅ Pass | No subnet lacks a figure in the dev data today, so the test tool handed the build a copy of the data with Chutes 64's figure taken out, on a new profile. The Chutes 64 card reads "—"; the others keep theirs | ![](img/AC-1-04-chutes-no-figure.png) |
| AC-1-06 | Root's instruction modal carries the same label | ✅ Pass | Account `5FcP6Z…uuMH4si` (no root stake), added for the check and removed after. The root modal reads "Earn up to 5.57% APR in TAO, before the claim fee, from 0.002 TAO with Bittensor" | ![](img/AC-1-06-root-modal.png) |
| AC-1-09 | On a build reading the production cache, every Bittensor pool card reads "—" | ✅ Pass | The test tool handed this build the production data in place of the dev data, on a new profile. Every Bittensor card reads "—", including TAO (Bittensor). This is what the line expects, and it is also why BUG-42.33-07 matters for the release, see Summary | ![](img/AC-1-09-prod-cache.png) |
| AC-2-02 | The same position shows the same TAO value on all three | ✅ Pass | SN51 read in one pass. Earning: 33,532.08 TAO ($6,059,583). Assets and Swap show the alpha amount and USD, not TAO: Assets 299,064.46 ת $6,059,572, Swap 299,064.46 ת $6,059,583. At TAO $180.71 both are 33,532.0 TAO, the same as Earning | ![](img/AC-2-02-earning.png)<br>![](img/AC-2-02-assets.png)<br>![](img/AC-2-02-swap.png) |
| AC-2-05 | A subnet token's Subtensor-EVM or Base copy is priced the same as the Bittensor one | ✅ Pass | xSN51 needs an EVM account; a public EVM address was added for the check and removed after. xSN51 reads $20.37 and its detail lists both copies, Subtensor EVM and Base Mainnet, under that one price. SN51 on the tester's account, read straight after: $20.37 | ![](img/AC-2-05-detail.png) |
| AC-2-06 | The 24h change is shown and is not wildly different from the token's own chart direction | ✅ Pass | SN51's detail shows −4.99% over 24h and its chart falls over the day. CoinGecko for the same token a few minutes later: −4.50% | ![](img/AC-2-02-assets.png) |
| AC-2-07 | A swap whose fee is paid in alpha shows one USD value for that fee on the confirmation and in the process steps | ✅ Pass | SN51 → TAO, 100 ת. The fee breakdown reads network fee $0.197 + provider fee $1.01 = $1.21, the process steps read "Fee: $1.2143", and the confirmation reads "Estimated fee $1.2": the same value, rounded differently. Split from the old AC-2-07 on 12-02; its history part is now AC-2-08 | ![](img/AC-2-07-fee-detail.png)<br>![](img/AC-2-07-process.png)<br>![](img/AC-2-07-confirm.png) |
| AC-7-06 | Editing Bittensor's RPC or explorer does not turn hidden alpha tokens back on | ✅ Pass | The account holds alpha on 106 subnets, but only SN51 and SN64 are turned on in this profile. The explorer was edited and saved ("Updated network successfully"): still only SN51 and SN64 in Assets. The RPC was changed several times today (see the notes at the top), with the same result. The explorer is back to `https://taostats.io/` | ![](img/AC-7-06-edit-explorer.png) |
| AC-7-07 | With many tokens enabled, no token's price reads $0 while others load | ✅ Pass | Read every second for the first 15 seconds after opening: every token shows its price from the first second (TAO $180.5, SN51 $20.37, SN64 $10.67, DOT $0.66, KSM $2.49, AVAIL $0.0013). Only the balances read 0 while loading | ![](img/AC-7-07-early.png) |
| AC-7-08 | Prices survive one source failing — the last known price is kept rather than reset to zero | ✅ Pass | All three price sources (CoinGecko, the backup API and the static price file) were made to fail from 03:55:35 UTC, and the next refresh was refused by all three. TAO stayed $180.51, DOT $0.66, KSM $2.49. SN51 and SN64 kept updating from the chain ($20.31 → $20.21, $10.64 → $10.60). Nothing went to $0 | ![](img/AC-7-08-before.png)<br>![](img/AC-7-08-after-sources-down.png) |
| AC-13-01 | An account with no stake on most subnets does not write a position row for every subnet on every read | ✅ Pass | Account `5FcP6Z…uuMH4si`: stake on subnet 51 only, so 130 of its 131 subnet positions are empty. The test tool counted the position rows the wallet saves, for 150 seconds, on this build and on v1.3.90 side by side. This build: the 131 rows once at the start, then 1 row every 30 seconds. v1.3.90: all 131 rows (130 of them empty) every 30 seconds. Saved in 150 seconds: 66 KB on this build, 353 KB on v1.3.90 | ![](img/AC-13-earning-pr.png) |
| AC-13-02 | A position that does hold stake still updates on every read | ✅ Pass | The one row saved every 30 seconds on this build is the account's subnet 51 position, the one with stake. Earning shows it: TAO (Lium.io 51) 1.39 TAO, $250.91. v1.3.90 on the same account at the same moment shows no position at all | ![](img/AC-13-earning-pr.png)<br>![](img/AC-13-earning-v1390.png) |
| AC-13-03 | Leaving and reopening Earning does not multiply the request volume | ✅ Pass | Earning was left and opened again three times, then watched for 90 seconds. Still 1 position row every 30 seconds, and the screen still holds one subscription to the positions. The same as before leaving | ![](img/AC-13-earning-pr.png) |
| AC-14 | The release items above hold on a fresh install with no prior data | ✅ Pass | Every run on this page used profiles made new on 12-02 with this build, with no earlier data: the main test profile, plus new ones for AC-1-04 and AC-1-09. One more new profile in the afternoon opens to the same Assets list as the upgraded profile below. Alpha tokens stay off until turned on (SN51 and SN64 show on the main test profile because they were turned on there) | ![](img/AC-14-fresh-home.png) |
| AC-15 | They hold on an upgrade from the current release, with existing Bittensor positions intact and no data loss | ✅ Pass | v1.3.90 was installed from a folder, with two accounts, balances shown and the Earning compliance ticked. The folder was then replaced with this build (1.3.91), so the browser treats it as an update, the same extension. After the update: both accounts are there, balances are still shown, TAO still 129,670.39, and Earning lists the same positions in the same order with the same amounts (root 129,660.31 TAO; Lium.io 51 33,388.42 → 33,381.16 TAO and Chutes 64 11,275.64 → 11,275.62 TAO, moving with the alpha price). The position detail opens, and the compliance is not asked again | ![](img/AC-15-v1390-earning.png)<br>![](img/AC-15-pr-earning.png)<br>![](img/AC-15-v1390-home.png)<br>![](img/AC-15-pr-home.png)<br>![](img/AC-15-pr-accounts.png)<br>![](img/AC-15-pr-position.png) |

AC-11-02 failed on 12-01 for a reason no fix touched, and was not rerun.

Left from 12-01, now skipped or still not run:

| AC | Description | Result | Notes | Screenshot |
|---|---|---|---|---|
| AC-2-08 | The same swap's history detail shows that same USD value for the fee | ⏭ Skip | Needs a signed swap, and there is no account with real funds to sign one. Split from the old AC-2-07 on 12-02 | |
| AC-3-05 | On a subnet whose alpha price reads 0, a move is refused with its own message rather than an impossible minimum | ⏭ Skip | The chain does not have this state today: no subnet's alpha price reads 0 (all 131 checked on 12-01). | |
| AC-4-02 | "Unstake all" leaves nothing behind, including rewards accrued before the block | ⏭ Skip | Needs a signed transaction, and there is no account with real funds to sign one. On 12-01, Max on Openτensor Foundaτion opened the confirmation for 65.66 ת; whether anything is left can only be seen after signing. | |
| AC-4-06 | A subnet whose price reads 0 can still be unstaked | ⏭ Skip | The chain does not have this state today: no subnet's alpha price reads 0 (all 131 checked on 12-01). | |
| AC-5-06 | A swap that has to split across several hotkeys never builds a leg below the chain minimum | ⏭ Skip | Needs a signed transaction, and there is no account with real funds to sign one. The legs a swap is split into are not shown on screen, so they can only be seen in the signed transaction. | |
| AC-6-05 | With two accounts whose claims differ, each account's notice uses its own claim's fee | ⏭ Skip | Cannot happen on the chain today: every root claim costs the same fee. A second account was found on the chain, `5ECZ4N…J8KKYoSw`, whose claim covers two validators in one go, unlike the main account's one-at-a-time claim. Its notice reads "[QC CLAIM2] CLAIM TAO — 6.68 TAO ready to claim", its own amount, and its confirmation shows a network fee of 0.0075 TAO — the same as the main account's. Asked of the chain directly, both kinds of claim cost 0.00753 TAO on all three accounts tried. The account was added for the check and removed after | ![](img/AC-6-05-notice-second-account.png)<br>![](img/AC-6-05-confirm-second-account.png)<br>![](img/AC-6-05-claim-main-account.png) |
| AC-7-03 | A 1-rao leftover from an unstake does not appear as a "0" balance | ⏭ Skip | Needs a signed transaction, and there is no account with real funds to sign one (an unstake). | |
| AC-7-09 | Staking into a subnet turns on that subnet's alpha token only | ⏭ Skip | Needs a signed transaction, and there is no account with real funds to sign one (a stake). | |
| AC-7-10 | The newly turned-on alpha token shows its balance straight away, without a reload | ⏭ Skip | Needs a signed transaction, and there is no account with real funds to sign one (a stake). | |
| AC-11-06 | Nominator counts are shown, and a validator with none reads 0 | ⏭ Not run | Question for the developer, see the 12-01 report | |
| AC-16 | A regression pass on the main functions finds nothing this PR broke outside Bittensor | ⏭ Skip | Not needed for this story: it covers the Bittensor part of PR #5113 only. The regression pass belongs to the test of the merge into dev and the release. | |

## Summary

Session closed, and US-42.33 is closed with it. The developer's fix build was rechecked against the five bugs from 12-01.

Three are fixed: BUG-42.33-01 (code text in error messages), BUG-42.33-04 (unstake preview) and BUG-42.33-07 (pool cards with no rate). Two are closed no fix, both kept on purpose by the developer: BUG-42.33-02 (no APR in the 0% subnet's title) and BUG-42.33-06 (no figure in the unstake minimum message). No new bug was found.

Ten AC that failed on 12-01 because of BUG-01, BUG-04 and BUG-07 pass on this build: AC-1-08, AC-5-01, AC-5-08, AC-8-02, AC-10-01, AC-10-02, AC-10-05, AC-10-06, AC-10-07 and AC-12-04. AC-1-03 stays failed, with BUG-42.33-02 closed no fix. AC-10-08 now shows a sentence, but the outcome is the same, so it stays failed with the developer's question open. AC-5-07 is skipped: the chain holds no root stake back today, and the 12-01 failure read the limit wrong.

Fifteen AC left not run on 12-01 ran for the first time today, and all pass: AC-1-04, AC-1-06, AC-1-09, AC-2-02, AC-2-05, AC-2-06, AC-2-07, AC-7-06, AC-7-07, AC-7-08, AC-13-01 to AC-13-03, AC-14 and AC-15. AC-1-04 and AC-1-09 ran on data handed to the build by the test tool (one subnet's figure removed, and the production data in place of the dev data), since neither case exists in the dev data today. AC-13 was measured against v1.3.90 on the same account: this build saves 1 position row every 30 seconds where v1.3.90 saves 131. AC-6-05 cannot happen on the chain today, because every root claim costs the same fee.

AC-2-07 was split in two today, so the story now has 91 AC. The new AC-2-07 covers the confirmation and the process steps, and passes. AC-2-08 covers the history detail and is skipped: it needs a signed swap, and there is no account with real funds to sign one.

Across the story: 76 of 91 AC pass, 3 fail (AC-1-03, AC-10-08, AC-11-02), 11 are skipped and 1 is not run. Skipped:
- Six need a signed transaction, and there is no account with real funds to sign one: AC-2-08, AC-4-02, AC-5-06, AC-7-03, AC-7-09, AC-7-10.
- Four need a state the chain does not have today: a subnet whose price reads 0 (AC-3-05, AC-4-06), root stake held back by the unlock interval (AC-5-07), and two accounts whose claim fees differ (AC-6-05).
- AC-16, the regression pass, is not needed here: this story tests the Bittensor part of PR #5113 only, and the regression pass belongs to the test of the merge into dev and the release.

Not run: AC-11-06, waiting on the developer's answer (see the 12-01 report).

Worth asking the developer, not logged:
- BUG-42.33-04: "Expected TAO to receive" now has the unstaking fee taken off too, not only the price move. On 12-01 the fee was left out on purpose and shown only on the confirmation. The confirmation still says "An unstaking fee of 0.28 TAO will be deducted from your unstaked amount once the transaction is complete" (5,000 ת), so a user may take 0.28 TAO off the 560.39 a second time. Should the confirmation say the fee is already counted?
- BUG-42.33-07: the fix comes from the dev data, not the code. A release build reads the production data, which on 2026-12-01 04:56 UTC had the rate on 0 of 132 Bittensor pools, so a release today would still show "—" where v1.3.90 shows the Emission rate. The production data needs the same rebuild before the release.
- Swap: "You can swap up to 96039.8 TAO" has no thousands separator, while the same screen shows "Staked balance: 129,660.31 TAO". It also does not say why the rest of the 129,660.31 TAO cannot be swapped (the chain counts it as locked). The build has a "Your staked TAO is locked" message, but it only shows when all of the stake is locked.
- Root claim notice: pressing "Click to claim now!" on a CLAIM TAO notice opens "You've claimed tokens — You've already claimed your tokens", although the claim is still there to collect. The same happens on v1.3.90, so it is not this PR. Seen on two accounts, both QR accounts. Screens: [this build](img/claim-notice-click-pr.png), [v1.3.90](img/claim-notice-click-v1390.png).
- Bittensor's second RPC, Latent (`wss://lite.sub.latent.to`), did not answer on 12-01 or 12-02. When Opentensor drops, the wallet moves to Latent and stays there, and Swap, Send and Unstake all say "Unable to get balance". This is in v1.3.90's chain list as well, so it is not this PR, but users will hit it.
