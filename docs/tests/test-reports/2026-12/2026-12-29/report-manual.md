# Manual Test Report — EPIC-42 — 2026-12-29

| Field | Value |
|---|---|
| Epic | EPIC-42 — QA Coverage Tracking |
| Date | 2026-12-29 |
| Tester | MaiThuongNinni |
| Environment | Mobile — Android + iOS |
| Runner | manual (mobile) |
| Build under test | Android: `SubWallet-1.2.45-535-devmode-bc795456.apk` — version 1.2.45 (535), PR #2061 head `bc7954568b`, dev mode, web-runner 1.3.91-2 (carries the v1.3.92 work); BUG-42.36-01 re-checked on the build with `2a5f0fcc6c`. iOS: PR #2061 build, tested by the tester; version not recorded |
| Stories tested | US-42.36 — done |
| Total bugs found | 1 |
| P0 | 0 |
| P1 | 0 |
| P2 | 0 |
| P3 | 1 |
| Status | done |

---

## US-42.36 — Mobile PR #2061, web-runner update with Extension v1.3.91 and v1.3.92 (Mobile #2060)

- Story written today from the code of [PR #2061](https://github.com/Koniverse/SubWallet-Mobile/pull/2061); what the PR does and how Mobile differs from the Extension are in the story.
- Tested by hand on the phone by the tester.
- Each check is written once for Android and once for iOS.
- Compared with Extension v1.3.92 on the same accounts.

### AC results — Android

| AC | Description | Result | Notes |
|---|---|---|---|
| AC-A1-01 | A pending multisig transaction shows a notification, and it is still there after a minute with the app left open | ✅ Pass | Tested by the tester on Android |
| AC-A1-02 | The notification does not disappear and come back with a new time while the transaction is still pending | ✅ Pass | Tested by the tester on Android |
| AC-A1-03 | The notification shows under the signatory account and under All accounts | ✅ Pass | Tested by the tester on Android |
| AC-A1-04 | After the current signer approves, the notification reads "Multisig transaction approved", with the [account] name kept at the start of the title | ✅ Pass | Tested by the tester on Android |
| AC-A1-05 | After the transaction is executed or cancelled, the notification reads "Transaction no longer pending" | ✅ Pass | Tested by the tester on Android |
| AC-A1-06 | Tapping a pending notification opens History on that transaction | ✅ Pass | Tested by the tester on Android |
| AC-A1-07 | Tapping an approved or no-longer-pending notification opens a box naming the status, with an "I understand" button, instead of opening History | ✅ Pass | Tested by the tester on Android |
| AC-A1-08 | Tapping a notification on a network that is turned off offers to turn the network on, naming it; after turning it on, tapping again works | ✅ Pass | Tested by the tester on Android |
| AC-A1-09 | Tapping the same notification several times quickly opens only one screen or box | ✅ Pass | Tested by the tester on Android |
| AC-A1-10 | Other notifications (withdraw, claim, bridge) look the same as before; Mark read and Mark all read still work | ✅ Pass | Tested by the tester on Android |
| AC-A1-11 | Moonbeam shows as no longer supported (turned off in this chain list) | ✅ Pass | Tested by the tester on Android |
| AC-A1-12 | Moonriver shows as no longer supported | ✅ Pass | Tested by the tester on Android |
| AC-A1-13 | Centrifuge shows as no longer supported | ✅ Pass | Tested by the tester on Android |
| AC-A1-14 | Interlay shows as no longer supported | ✅ Pass | Tested by the tester on Android |
| AC-A1-15 | Kaia can be found and turned on in Manage networks (new in this chain list) | ✅ Pass | Tested by the tester on Android |
| AC-A1-16 | Berachain can be found and turned on | ✅ Pass | Tested by the tester on Android |
| AC-A1-17 | Ronin can be found and turned on | ✅ Pass | Tested by the tester on Android |
| AC-A1-18 | XGRChain can be found and turned on | ✅ Pass | Tested by the tester on Android |
| AC-A2-01 | Bittensor pool cards in Earning read "Up to X%" (or "—" when there is no figure), and the old "Emission" and "Max APY" labels are gone | ✅ Pass | Tested by the tester on Android |
| AC-A2-02 | A subnet pool's detail reads "Earn up to X% APR in α from …", and root's reads its own APR in TAO | ✅ Pass | Tested by the tester on Android |
| AC-A2-03 | A subnet position's detail shows its APR and says the rewards are added to the stake every epoch | ✅ Pass | Tested by the tester on Android |
| AC-A2-04 | A root position's detail shows its validators' APR, marked "in TAO, before the claim fee" | ✅ Pass | Tested by the tester on Android |
| AC-A2-05 | No Bittensor screen states a fixed number of days for unstaking; an unstaking period of 0 reads "Immediately" | ✅ Pass | Tested by the tester on Android |
| AC-A2-06 | One alpha position shows the same amount, TAO value and USD value in Tokens, Earning and Swap, and the same numbers as the Extension v1.3.92 for the same account | ✅ Pass | Tested by the tester on Android |
| AC-A2-07 | Stake: the confirmation shows the TAO staking fee note as the last line, and the amount shown before Approve matches the preview | ✅ Pass | Tested by the tester on Android |
| AC-A2-08 | Unstake below the chain minimum is refused, and the message names the minimum | ✅ Pass | Tested by the tester on Android |
| AC-A2-09 | Unstake that would leave too little stake is refused, and the message says so | ✅ Pass | Tested by the tester on Android |
| AC-A2-10 | An unstake that returns no more than its network fee shows a warning on the confirmation | ✅ Pass | Tested by the tester on Android |
| AC-A2-11 | Change validator shows "Minimum to move" with every digit (0.00654, not 0.0065), shows no staking fee, and offers "Move all" when too little would be left | ✅ Pass | Tested by the tester on Android |
| AC-A2-12 | Swap TAO → alpha from root stake: the balance shown is the root stake; Max and 50% fill an amount the confirmation accepts | ✅ Pass | Tested by the tester on Android |
| AC-A2-13 | Swap with no root stake is blocked, and the message says why | ✅ Pass | Tested by the tester on Android |
| AC-A2-14 | Swap fees show the same USD value on the quote, the fee details and the confirmation | ✅ Pass | Tested by the tester on Android |
| AC-A2-15 | Send alpha past the unlocked part asks first, naming how much arrives still locked; Cancel stops it | ✅ Pass | Tested by the tester on Android |
| AC-A2-16 | Send alpha to a subnet that does not allow transfers, or below its minimum, is refused with a sentence, not a raw key | ✅ Pass | Tested by the tester on Android |
| AC-A2-17 | Claim rewards on a root position shows what the claim pays; a validator that can only be claimed one at a time shows the notice | ✅ Pass after fix | The notice shows the right amounts (1,308.83 TAO now, 826.04 TAO left, 2 validators). Its box overlapped the box above it (BUG-42.36-01), fixed by `2a5f0fcc6c` and re-checked by the tester | ![](img/BUG-42.36-01.png) |
| AC-A2-18 | A subnet validator list shows that subnet's validators, names in their own letters (not hex), and a shortened address when there is no name | ✅ Pass | Tested by the tester on Android |
| AC-A2-19 | A token turned off by hand stays off after closing and reopening the app | ✅ Pass | Tested by the tester on Android |
| AC-A2-20 | The Bittensor screens show in Vietnamese, Japanese, Russian and Chinese with no raw keys; only the four "TAO staking/unstaking fee" lines stay English, as on Extension | ✅ Pass | Tested by the tester on Android |
| AC-A3-01 | Tap Transfer twice quickly: only one confirmation opens; after Cancel the button works again | ✅ Pass | Tested by the tester on Android |
| AC-A3-02 | On Send, switch token or network quickly: Transfer stays disabled until the new fee has loaded | ✅ Pass | Tested by the tester on Android |
| AC-A3-03 | Turn a network on or off in Manage networks and leave the screen at once; come back: no row is stuck loading and it can be toggled again | ✅ Pass | Tested by the tester on Android |
| AC-A3-04 | A wallet with accounts not yet moved to unified accounts shows the move notice on the second launch; once dismissed it does not come back | ✅ Pass | Tested by the tester on Android |
| AC-A3-05 | Creating a multisig account: opening the signatory list closes the keyboard | ✅ Pass | Tested by the tester on Android |
| AC-A3-06 | The app starts normally after closing it from the app switcher, several times | ✅ Pass | Tested by the tester on Android |
| AC-A4-01 | Fresh install: the checks above hold with no earlier data | ✅ Pass | Tested by the tester on Android |
| AC-A4-02 | Upgrade from the store version 1.2.45 (534): accounts, balances, Bittensor positions, network settings and dApp connections are all still there | ✅ Pass | Tested by the tester on Android |
| AC-A4-03 | After the upgrade, the app opens the wallet without "Unable to load wallet data"; if the "Still starting" panel ever shows, "Copy details" holds no address or key | ✅ Pass | Tested by the tester on Android |

### AC results — iOS

Tested by the tester on iOS; the build version was not recorded.

| AC | Description | Result | Notes |
|---|---|---|---|
| AC-I1-01 | A pending multisig transaction shows a notification, and it is still there after a minute with the app left open | ✅ Pass | Tested by the tester on iOS |
| AC-I1-02 | The notification does not disappear and come back with a new time while the transaction is still pending | ✅ Pass | Tested by the tester on iOS |
| AC-I1-03 | The notification shows under the signatory account and under All accounts | ✅ Pass | Tested by the tester on iOS |
| AC-I1-04 | After the current signer approves, the notification reads "Multisig transaction approved", with the [account] name kept at the start of the title | ✅ Pass | Tested by the tester on iOS |
| AC-I1-05 | After the transaction is executed or cancelled, the notification reads "Transaction no longer pending" | ✅ Pass | Tested by the tester on iOS |
| AC-I1-06 | Tapping a pending notification opens History on that transaction | ✅ Pass | Tested by the tester on iOS |
| AC-I1-07 | Tapping an approved or no-longer-pending notification opens a box naming the status, with an "I understand" button, instead of opening History | ✅ Pass | Tested by the tester on iOS |
| AC-I1-08 | Tapping a notification on a network that is turned off offers to turn the network on, naming it; after turning it on, tapping again works | ✅ Pass | Tested by the tester on iOS |
| AC-I1-09 | Tapping the same notification several times quickly opens only one screen or box | ✅ Pass | Tested by the tester on iOS |
| AC-I1-10 | Other notifications (withdraw, claim, bridge) look the same as before; Mark read and Mark all read still work | ✅ Pass | Tested by the tester on iOS |
| AC-I1-11 | Moonbeam shows as no longer supported (turned off in this chain list) | ✅ Pass | Tested by the tester on iOS |
| AC-I1-12 | Moonriver shows as no longer supported | ✅ Pass | Tested by the tester on iOS |
| AC-I1-13 | Centrifuge shows as no longer supported | ✅ Pass | Tested by the tester on iOS |
| AC-I1-14 | Interlay shows as no longer supported | ✅ Pass | Tested by the tester on iOS |
| AC-I1-15 | Kaia can be found and turned on in Manage networks (new in this chain list) | ✅ Pass | Tested by the tester on iOS |
| AC-I1-16 | Berachain can be found and turned on | ✅ Pass | Tested by the tester on iOS |
| AC-I1-17 | Ronin can be found and turned on | ✅ Pass | Tested by the tester on iOS |
| AC-I1-18 | XGRChain can be found and turned on | ✅ Pass | Tested by the tester on iOS |
| AC-I2-01 | Bittensor pool cards in Earning read "Up to X%" (or "—" when there is no figure), and the old "Emission" and "Max APY" labels are gone | ✅ Pass | Tested by the tester on iOS |
| AC-I2-02 | A subnet pool's detail reads "Earn up to X% APR in α from …", and root's reads its own APR in TAO | ✅ Pass | Tested by the tester on iOS |
| AC-I2-03 | A subnet position's detail shows its APR and says the rewards are added to the stake every epoch | ✅ Pass | Tested by the tester on iOS |
| AC-I2-04 | A root position's detail shows its validators' APR, marked "in TAO, before the claim fee" | ✅ Pass | Tested by the tester on iOS |
| AC-I2-05 | No Bittensor screen states a fixed number of days for unstaking; an unstaking period of 0 reads "Immediately" | ✅ Pass | Tested by the tester on iOS |
| AC-I2-06 | One alpha position shows the same amount, TAO value and USD value in Tokens, Earning and Swap, and the same numbers as the Extension v1.3.92 for the same account | ✅ Pass | Tested by the tester on iOS |
| AC-I2-07 | Stake: the confirmation shows the TAO staking fee note as the last line, and the amount shown before Approve matches the preview | ✅ Pass | Tested by the tester on iOS |
| AC-I2-08 | Unstake below the chain minimum is refused, and the message names the minimum | ✅ Pass | Tested by the tester on iOS |
| AC-I2-09 | Unstake that would leave too little stake is refused, and the message says so | ✅ Pass | Tested by the tester on iOS |
| AC-I2-10 | An unstake that returns no more than its network fee shows a warning on the confirmation | ✅ Pass | Tested by the tester on iOS |
| AC-I2-11 | Change validator shows "Minimum to move" with every digit (0.00654, not 0.0065), shows no staking fee, and offers "Move all" when too little would be left | ✅ Pass | Tested by the tester on iOS |
| AC-I2-12 | Swap TAO → alpha from root stake: the balance shown is the root stake; Max and 50% fill an amount the confirmation accepts | ✅ Pass | Tested by the tester on iOS |
| AC-I2-13 | Swap with no root stake is blocked, and the message says why | ✅ Pass | Tested by the tester on iOS |
| AC-I2-14 | Swap fees show the same USD value on the quote, the fee details and the confirmation | ✅ Pass | Tested by the tester on iOS |
| AC-I2-15 | Send alpha past the unlocked part asks first, naming how much arrives still locked; Cancel stops it | ✅ Pass | Tested by the tester on iOS |
| AC-I2-16 | Send alpha to a subnet that does not allow transfers, or below its minimum, is refused with a sentence, not a raw key | ✅ Pass | Tested by the tester on iOS |
| AC-I2-17 | Claim rewards on a root position shows what the claim pays; a validator that can only be claimed one at a time shows the notice | ✅ Pass | Tested by the tester on iOS |
| AC-I2-18 | A subnet validator list shows that subnet's validators, names in their own letters (not hex), and a shortened address when there is no name | ✅ Pass | Tested by the tester on iOS |
| AC-I2-19 | A token turned off by hand stays off after closing and reopening the app | ✅ Pass | Tested by the tester on iOS |
| AC-I2-20 | The Bittensor screens show in Vietnamese, Japanese, Russian and Chinese with no raw keys; only the four "TAO staking/unstaking fee" lines stay English, as on Extension | ✅ Pass | Tested by the tester on iOS |
| AC-I3-01 | Tap Transfer twice quickly: only one confirmation opens; after Cancel the button works again | ✅ Pass | Tested by the tester on iOS |
| AC-I3-02 | On Send, switch token or network quickly: Transfer stays disabled until the new fee has loaded | ✅ Pass | Tested by the tester on iOS |
| AC-I3-03 | Turn a network on or off in Manage networks and leave the screen at once; come back: no row is stuck loading and it can be toggled again | ✅ Pass | Tested by the tester on iOS |
| AC-I3-04 | A wallet with accounts not yet moved to unified accounts shows the move notice on the second launch; once dismissed it does not come back | ✅ Pass | Tested by the tester on iOS |
| AC-I3-05 | Creating a multisig account: opening the signatory list closes the keyboard | ✅ Pass | Tested by the tester on iOS |
| AC-I3-06 | The app starts normally after closing it from the app switcher, several times | ✅ Pass | Tested by the tester on iOS |
| AC-I4-01 | Fresh install: the checks above hold with no earlier data | ✅ Pass | Tested by the tester on iOS |
| AC-I4-02 | Upgrade from the store version 1.2.45 (534): accounts, balances, Bittensor positions, network settings and dApp connections are all still there | ✅ Pass | Tested by the tester on iOS |
| AC-I4-03 | After the upgrade, the app opens the wallet without "Unable to load wallet data"; if the "Still starting" panel ever shows, "Copy details" holds no address or key | ✅ Pass | Tested by the tester on iOS |

### Bugs

| ID | Title | Steps to reproduce | Actual | Expected | Severity | Status | Screenshot |
|---|---|---|---|---|---|---|---|
| BUG-42.36-01 | Claim rewards (Bittensor): the "Claimed one validator at a time" box overlaps the box above it | 1. On the PR build on Android, use an account with root stake on Bittensor whose rewards sit on more than one validator.<br>2. Open the position and press Claim rewards. The Claim rewards screen opens with the Network / Reward amount box and the "Claimed one validator at a time" notice under it. | The notice box has no gap above it and runs into the bottom of the Network / Reward amount box, so the two boxes look stuck together. | The notice sits under the Network / Reward amount box with the same gap as other boxes on the screen. | P3 | fixed — `2a5f0fcc6c` on PR #2061 (12-29) adds a gap above the box; re-checked by the tester on Android | ![](img/BUG-42.36-01.png) |

## Summary

Session done. US-42.36 ran on Mobile PR #2061: 94 of 94 checks pass, 47 on Android and 47 on iOS, tested by the tester on the phones. One bug found and fixed the same day: BUG-42.36-01 (P3, Android, the claim notice box overlapped the box above it), fixed by `2a5f0fcc6c` and re-checked.
