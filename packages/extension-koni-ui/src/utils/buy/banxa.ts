// Copyright 2019-2022 @subwallet/extension-koni-ui authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { CreateBuyOrderFunction } from '@subwallet/extension-koni-ui/types';
import subwalletApiSdk from '@subwallet-monorepos/subwallet-services-sdk';

// Banxa retired referral links: the SubWallet backend creates the order, and its checkout URL opens only once, within a minute
export const createBanxaOrder: CreateBuyOrderFunction = (symbol, address, network) => {
  return subwalletApiSdk.onrampBanxaApi.createCheckoutUrl({
    symbol,
    network,
    address
  });
};
