// Copyright 2019-2022 @subwallet/extension-base authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { SusbcribeCardanoPalletBalance } from '@subwallet/extension-base/types';

import { subscribeCardanoBalance } from './index';

// The real modules pull in most of extension-base, which jest cannot load: only what the subscription uses
jest.mock('@subwallet/chain-list/types', () => ({ _AssetType: { NATIVE: 'NATIVE', CIP26: 'CIP26' } }));
jest.mock('@subwallet/extension-base/background/KoniTypes', () => ({ APIItemState: { READY: 'ready' } }));
jest.mock('@subwallet/extension-base/constants', () => ({ ASTAR_REFRESH_BALANCE_INTERVAL: 60_000 }));
jest.mock('@subwallet/extension-base/utils', () => ({
  filterAssetsByChainAndType: (assetMap: unknown) => assetMap,
  reformatAddress: (address: string) => address
}));
jest.mock('@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/utils', () => ({
  getCardanoAssetId: ({ slug }: { slug: string }) => (slug === 'ada' ? 'lovelace' : slug)
}));

const ADA = [{ unit: 'lovelace', quantity: '5000000' }];

describe('subscribeCardanoBalance', () => {
  const callback = jest.fn();
  let unsubscribe: () => void = () => undefined;

  const subscribe = (getBalanceMap: (address: string) => Promise<unknown>) => {
    unsubscribe = subscribeCardanoBalance({
      addresses: ['addr_read', 'addr_failed'],
      assetMap: { ada: { slug: 'ada' } },
      callback,
      cardanoApi: { getBalanceMap },
      chainInfo: { slug: 'cardano', isTestnet: false }
    } as unknown as SusbcribeCardanoPalletBalance);
  };

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => {
    callback.mockReset();
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    unsubscribe();
    jest.restoreAllMocks();
  });

  it('updates the addresses read, and leaves one not read with its last balance, not 0', async () => {
    subscribe((address) => (address === 'addr_read' ? Promise.resolve(ADA) : Promise.reject(new Error('502'))));
    await settle();

    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith([{ address: 'addr_read', tokenSlug: 'ada', free: '5000000', locked: '0', state: 'ready' }]);
  });

  it('updates nothing when no address is read, for the next poll (or a refresh waiting) to try again', async () => {
    subscribe(() => Promise.reject(new Error('502')));
    await settle();

    expect(callback).not.toHaveBeenCalled();
  });

  it('updates an address never used to 0', async () => {
    subscribe(() => Promise.resolve([]));
    await settle();

    expect(callback).toHaveBeenCalledWith([
      { address: 'addr_read', tokenSlug: 'ada', free: '0', locked: '0', state: 'ready' },
      { address: 'addr_failed', tokenSlug: 'ada', free: '0', locked: '0', state: 'ready' }
    ]);
  });
});
