// Copyright 2019-2022 @subwallet/extension-base
// SPDX-License-Identifier: Apache-2.0

import { _AssetType } from '@subwallet/chain-list/types';
import { APIItemState } from '@subwallet/extension-base/background/KoniTypes';
import { ASTAR_REFRESH_BALANCE_INTERVAL } from '@subwallet/extension-base/constants';
import { CardanoBalanceItem } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/types';
import { getCardanoAssetId } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/utils';
import { _CardanoApi } from '@subwallet/extension-base/services/chain-service/types';
import { BalanceItem, SusbcribeCardanoPalletBalance } from '@subwallet/extension-base/types';
import { filterAssetsByChainAndType, reformatAddress } from '@subwallet/extension-base/utils';

/** The balances read, by address. One not read is left out: its last balance stays, rather than 0 */
async function getBalanceMap (addresses: string[], cardanoApi: _CardanoApi, isTestnet: boolean): Promise<Record<string, CardanoBalanceItem[]>> {
  const addressBalanceMap: Record<string, CardanoBalanceItem[]> = {};

  // Asked together, so the backend reads them from Koios in one request
  const balances = await Promise.allSettled(addresses.map((address) => cardanoApi.getBalanceMap(isTestnet ? reformatAddress(address, 0) : address)));

  addresses.forEach((address, index) => {
    const balance = balances[index];

    if (balance.status === 'fulfilled') {
      addressBalanceMap[address] = balance.value;
    } else {
      console.error('Error while fetching cardano balance', address, balance.reason);
    }
  });

  return addressBalanceMap;
}

export function subscribeCardanoBalance (params: SusbcribeCardanoPalletBalance) {
  const { addresses, assetMap, callback, cardanoApi, chainInfo } = params;
  const chain = chainInfo.slug;
  const isTestnet = chainInfo.isTestnet;
  const tokens = filterAssetsByChainAndType(assetMap, chain, [_AssetType.NATIVE, _AssetType.CIP26]);

  function getBalance () {
    getBalanceMap(addresses, cardanoApi, isTestnet)
      .then((addressBalanceMap) => {
        const readAddresses = addresses.filter((address) => addressBalanceMap[address]);

        // None read: no update, and the next poll tries again. A one-off refresh waits for it, not taking 0
        if (!readAddresses.length) {
          return;
        }

        Object.values(tokens).forEach((tokenInfo) => {
          const id = getCardanoAssetId(tokenInfo);

          const items: BalanceItem[] = readAddresses.map((address): BalanceItem => {
            return {
              address,
              tokenSlug: tokenInfo.slug,
              free: addressBalanceMap[address].find((asset) => asset.unit === id)?.quantity || '0',
              locked: '0', // todo: research cardano lock balance
              state: APIItemState.READY
            };
          });

          callback(items);
        });
      })
      .catch((e) => console.error('Error while fetching cardano balance', e));
  }

  const interval = setInterval(getBalance, ASTAR_REFRESH_BALANCE_INTERVAL);

  getBalance();

  return () => {
    clearInterval(interval);
  };
}
