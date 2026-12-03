// Copyright 2019-2022 @subwallet/extension-base authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { _ChainAsset, _ChainInfo } from '@subwallet/chain-list/types';
import { BalanceError } from '@subwallet/extension-base/background/errors/BalanceError';
import { AmountData, APIItemState, AssetSetting, BalanceErrorType, DetectBalanceCache, ExtrinsicType } from '@subwallet/extension-base/background/KoniTypes';
import { ALL_ACCOUNT_KEY } from '@subwallet/extension-base/constants';
import { _isXcmWithinSameConsensus } from '@subwallet/extension-base/core/substrate/xcm-parser';
import KoniState from '@subwallet/extension-base/koni/background/handlers/State';
import { getAcrossbridgeTransferProcessFromEvm, getDefaultTransferProcess, getSnowbridgeTransferProcessFromEvm, RequestOptimalTransferProcess } from '@subwallet/extension-base/services/balance-service/helpers/process';
import { ServiceStatus, StoppableServiceInterface } from '@subwallet/extension-base/services/base/types';
import { _getAssetNetuid, _getChainNativeTokenSlug, _isChainSubstrateCompatible, _isCustomAsset, _isCustomChain, _isNativeToken, _isPureEvmChain } from '@subwallet/extension-base/services/chain-service/utils';
import { TaoStakeInfo } from '@subwallet/extension-base/services/earning-service/handlers/native-staking/tao';
import { EventItem, EventType } from '@subwallet/extension-base/services/event-service/types';
import { SWTransactionBase } from '@subwallet/extension-base/services/transaction-service/types';
import DetectAccountBalanceStore from '@subwallet/extension-base/stores/DetectAccountBalance';
import { BalanceItem, BalanceJson, BalanceType, BondingSubmitParams, CommonOptimalTransferPath } from '@subwallet/extension-base/types';
import { addLazy, createPromiseHandler, filterAlphaAssetsByChain, getShownAlphaStakes, getTaoPerAlphaMap, isAccountAll, PromiseHandler, readAlphaPrices, readOptional, waitTimeout } from '@subwallet/extension-base/utils';
import { getKeypairTypeByAddress } from '@subwallet/keyring';
import { AllSubstrateKeypairTypes, EthereumKeypairTypes } from '@subwallet/keyring/types';
import keyring from '@subwallet/ui-keyring';
import subwalletApiSdk from '@subwallet-monorepos/subwallet-services-sdk';
import BigN from 'bignumber.js';
import { t } from 'i18next';
import { BehaviorSubject } from 'rxjs';

import { noop } from '@polkadot/util';

import { _BALANCE_CHAIN_GROUP } from '../chain-service/constants';
import { CreateXcmExtrinsicProps } from './transfer/xcm';
import { _isAcrossChainBridge, getAcrossQuote } from './transfer/xcm/acrossBridge';
import { BalanceMapImpl } from './BalanceMapImpl';
import { subscribeBalance } from './helpers';

/**
 * Detecting which tokens hold a balance is a nicety on top of enabling a
 * chain, so it gets a hard ceiling: past this the chain is enabled anyway.
 */
const BALANCE_DETECTION_TIMEOUT = 30 * 1000;

/**
 * Balance service
 * @class
*/
export class BalanceService implements StoppableServiceInterface {
  private state: KoniState;
  private balanceMap: BalanceMapImpl;
  private balanceUpdateCache: BalanceItem[] = [];

  startPromiseHandler: PromiseHandler<void> = createPromiseHandler();
  stopPromiseHandler: PromiseHandler<void> = createPromiseHandler();
  status: ServiceStatus = ServiceStatus.NOT_INITIALIZED;

  private isReload = false;
  private requireOptimizeTokenList = false;
  // Whether each Bittensor chain was on at its last `chain.updateState`, which an RPC or block explorer edit sends too
  private bittensorChainActive: Record<string, boolean> = {};

  get isStarted (): boolean {
    return this.status === ServiceStatus.STARTED;
  }

  private readonly detectAccountBalanceStore = new DetectAccountBalanceStore();
  private readonly balanceDetectSubject: BehaviorSubject<DetectBalanceCache> = new BehaviorSubject<DetectBalanceCache>({});
  private readonly intervalTime = 3 * 60 * 1000; // scan balance every 3 mins
  private readonly cacheTime = 15 * 60 * 1000; // cache time 15 mins to run again

  /**
   * @constructor
   * @param {KoniState} state - The state of extension.
   */
  constructor (state: KoniState) {
    this.state = state;
    this.balanceMap = new BalanceMapImpl(state);
  }

  /** Init service */
  async init (): Promise<void> {
    this.status = ServiceStatus.INITIALIZING;
    await this.state.eventService.waitChainReady;
    await this.state.eventService.waitAccountReady;

    // Load data from db to balanceSubject
    await this.loadData();

    this.status = ServiceStatus.INITIALIZED;

    // Start service
    // await this.start(); // Commented out to avoid auto start when app not fully initialized

    _BALANCE_CHAIN_GROUP.bittensor.forEach((chain) => {
      this.bittensorChainActive[chain] = !!this.state.chainService.getChainStateByKey(chain)?.active;
    });

    // Handle events
    this.state.eventService.onLazy(this.handleEvents.bind(this));
  }

  /** Restore balance map */
  async loadData () {
    const backupBalanceData = await this.state.dbService.getStoredBalance();

    this.balanceMap.updateBalanceItems(backupBalanceData, ALL_ACCOUNT_KEY);
  }

  /** Start service */
  async start (): Promise<void> {
    if (this.status === ServiceStatus.STOPPING) {
      await this.waitForStopped();
    }

    if (this.status === ServiceStatus.STARTED || this.status === ServiceStatus.STARTING) {
      return await this.waitForStarted();
    }

    this.status = ServiceStatus.STARTING;

    await this.startScanBalance();

    // One chain read covers every account, so this runs on every start rather than on the 15-minute scan cache;
    // only tokens never set, so a token the user turned off stays off
    this.autoEnableBittensorAlphaTokens(keyring.getPairs().map((account) => account.address), true).catch(console.error);

    // Run subscribe balance
    await this.runSubscribeBalances();

    // Update status
    this.stopPromiseHandler = createPromiseHandler();
    this.status = ServiceStatus.STARTED;
    this.startPromiseHandler.resolve();

    if (this.requireOptimizeTokenList) {
      await this.optimizeEnableTokens();
      this.requireOptimizeTokenList = false;
    }
  }

  /** Stop service */
  async stop (): Promise<void> {
    if (this.status === ServiceStatus.STARTING) {
      await this.waitForStarted();
    }

    if (this.status === ServiceStatus.STOPPED || this.status === ServiceStatus.STOPPING) {
      return await this.waitForStopped();
    }

    this.runUnsubscribeBalances();
    this.stopScanBalance();

    // Update status
    this.startPromiseHandler = createPromiseHandler();
    this.status = ServiceStatus.STOPPING;
    this.stopPromiseHandler.resolve();
  }

  /** Wait service start */
  waitForStarted (): Promise<void> {
    return this.startPromiseHandler.promise;
  }

  /** Wait service stop */
  waitForStopped (): Promise<void> {
    return this.stopPromiseHandler.promise;
  }

  /**
   *  Handle when data change
   *  */
  handleEvents (events: EventItem<EventType>[], eventTypes: EventType[]) {
    const removedAddresses: string[] = [];
    let needReload = false;

    let lazyTime = 2000;

    // Account changed or chain changed (active or inactive)
    if (eventTypes.includes('account.updateCurrent') || eventTypes.includes('account.add') || eventTypes.includes('chain.updateState') || eventTypes.includes('asset.updateState')) {
      needReload = true;

      if (eventTypes.includes('account.updateCurrent')) {
        lazyTime = 1000;
      }
    }

    // Per Bittensor chain: the accounts that staked into a subnet, and those subnets
    const subnetStakes: Record<string, { addresses: string[], netuids: number[] }> = {};
    const turnedOnChains: string[] = [];

    events.forEach((event) => {
      if (event.type === 'account.remove' || event.type === 'accountProxy.remove') {
        removedAddresses.push(event.data[0] as string);
        lazyTime = 1000;
      }

      if (event.type === 'transaction.done') {
        const transaction = event.data[0] as SWTransactionBase;

        // A subnet stake turns its alpha token on, as a swap does (EXT-39): only that subnet's, as the user may have
        // hidden the others. Root (netuid 0) stakes TAO and has no alpha token
        if (_BALANCE_CHAIN_GROUP.bittensor.includes(transaction.chain) && [ExtrinsicType.STAKING_BOND, ExtrinsicType.JOIN_YIELD_POOL].includes(transaction.extrinsicType)) {
          const netuid = (transaction.data as Partial<BondingSubmitParams> | undefined)?.subnetData?.netuid;

          if (netuid) {
            const stakes = subnetStakes[transaction.chain] || { addresses: [], netuids: [] };

            stakes.addresses.push(transaction.address);
            stakes.netuids.push(netuid);
            subnetStakes[transaction.chain] = stakes;
          }
        }
      }

      // Turning Bittensor on brings back only its native and priority tokens: add the subnets staked into. Only on
      // turning it on — an RPC or block explorer edit on a chain already on would bring back the tokens the user hid
      if (event.type === 'chain.updateState' && _BALANCE_CHAIN_GROUP.bittensor.includes(event.data[0] as string)) {
        const chain = event.data[0] as string;
        const active = !!this.state.chainService.getChainStateByKey(chain)?.active;
        const turnedOn = active && !this.bittensorChainActive[chain];

        this.bittensorChainActive[chain] = active;

        if (turnedOn) {
          turnedOnChains.push(chain);
        }
      }
    });

    // Only the chain turned on: the other one's hidden tokens stay hidden. It brings back every subnet staked into,
    // which covers a stake on it
    [...new Set(turnedOnChains)].forEach((chain) => {
      this.autoEnableBittensorAlphaTokens(keyring.getPairs().map((account) => account.address), false, [chain]).catch(console.error);
    });

    Object.entries(subnetStakes).filter(([chain]) => !turnedOnChains.includes(chain)).forEach(([chain, { addresses, netuids }]) => {
      this.autoEnableBittensorAlphaTokens([...new Set(addresses)], false, [chain], netuids).catch(console.error);
    });

    if (removedAddresses.length > 0) {
      this.balanceMap.removeBalanceItems([...removedAddresses, ALL_ACCOUNT_KEY]); // Add all account key to recalculate all account balances
      needReload = true;
    }

    if (needReload) {
      addLazy('reloadBalanceByEvents', () => {
        if (!this.isReload && this.isStarted) {
          this.runSubscribeBalances().catch(console.error);
        }
      }, lazyTime, undefined, true);
    }
  }

  public getBalanceDetectCache (update: (value: DetectBalanceCache) => void): void {
    this.detectAccountBalanceStore.get('DetectBalanceCache', (value) => {
      update(value);
    });
  }

  public setBalanceDetectCache (addresses: string[]): void {
    this.detectAccountBalanceStore.get('DetectBalanceCache', (value) => {
      const rs = { ...value };

      for (const address of addresses) {
        rs[address] = Date.now();
      }

      this.detectAccountBalanceStore.set('DetectBalanceCache', rs);
    });
  }

  /** Subscribe token free balance of an address on chain */
  public async subscribeBalance (
    address: string,
    chain: string,
    tokenSlug: string | undefined,
    balanceType: BalanceType = BalanceType.TRANSFERABLE,
    extrinsicType?: ExtrinsicType,
    callback?: (rs: AmountData) => void
  ): Promise<[() => void, AmountData]> {
    const chainInfo = this.state.chainService.getChainInfoByKey(chain);
    const chainState = this.state.chainService.getChainStateByKey(chain);

    if (!chainInfo || !chainState || !chainState.active) {
      return Promise.reject(new BalanceError(BalanceErrorType.NETWORK_ERROR, t('bg.BALANCE.services.service.balance.chainInactiveEnableNetwork', { replace: { chain: chainInfo.name } })));
    }

    const tSlug = tokenSlug || _getChainNativeTokenSlug(chainInfo);
    const tokenInfo = this.state.chainService.getAssetBySlug(tSlug);

    if (!tokenInfo) {
      return Promise.reject(new BalanceError(BalanceErrorType.TOKEN_ERROR, t('bg.BALANCE.services.service.balance.transferNotAvailableForToken', { replace: { slug: tSlug } })));
    }

    return new Promise((resolve, reject) => {
      let hasError = true;

      const assetMap = this.state.chainService.getAssetRegistry();
      const chainInfoMap = this.state.chainService.getChainInfoMap();
      const evmApiMap = this.state.chainService.getEvmApiMap();
      const substrateApiMap = this.state.chainService.getSubstrateApiMap();
      const tonApiMap = this.state.chainService.getTonApiMap();
      const cardanoApiMap = this.state.chainService.getCardanoApiMap();
      const bitcoinApiMap = this.state.chainService.getBitcoinApiMap();

      let unsub = noop;

      unsub = subscribeBalance([address], [chain], [tSlug], assetMap, chainInfoMap, substrateApiMap, evmApiMap, tonApiMap, cardanoApiMap, bitcoinApiMap, (result) => {
        const rs = result[0];
        let value: string;

        switch (balanceType) {
          case BalanceType.TOTAL:
            value = new BigN(rs.free).plus(new BigN(rs.locked)).toFixed();
            break;
          case BalanceType.STAKING:
            value = rs.lockedDetails?.staking || '0';
            break;

          case BalanceType.TOTAL_MINUS_RESERVED:
            if (_BALANCE_CHAIN_GROUP.notSupportGetBalanceByType.includes(chainInfo.slug)) {
              // TODO: Currently Vara and Avail staking from nomination pools is not fully supported.
              // Return `free` to avoid incorrect TOTAL_MINUS_RESERVED calculation.
              // Improve later when full staking breakdown is available.
              value = rs.free;
            } else {
              value = new BigN(rs.free)
                .plus(new BigN(rs.locked))
                .minus(
                  BigN.max(
                    new BigN(rs.lockedDetails?.reserved || 0),
                    new BigN(rs.lockedDetails?.staking || 0)
                  )
                )
                .toFixed();
            }

            break;
          default:
            value = rs.free;
        }

        if (rs.tokenSlug === tSlug && rs.state !== APIItemState.PENDING) {
          hasError = false;
          const balance: AmountData = {
            value,
            decimals: tokenInfo.decimals || 0,
            symbol: tokenInfo.symbol,
            metadata: rs.metadata
          };

          if (callback) {
            callback(balance);
          } else {
            // Auto unsubscribe if no callback
            unsub?.();
          }

          resolve([unsub, balance]);
        }
      }, extrinsicType);

      setTimeout(() => {
        if (hasError) {
          unsub?.();
          reject(new Error(t('bg.BALANCE.services.service.balance.failedToGetBalance')));
        }
      }, 9999);
    });
  }

  public async subscribeTransferableBalance (address: string, chain: string, tokenSlug: string | undefined, extrinsicType?: ExtrinsicType, callback?: (rs: AmountData) => void): Promise<[() => void, AmountData]> {
    return this.subscribeBalance(address, chain, tokenSlug, BalanceType.TRANSFERABLE, extrinsicType, callback);
  }

  public async subscribeTotalBalance (address: string, chain: string, tokenSlug: string | undefined, extrinsicType?: ExtrinsicType, callback?: (rs: AmountData) => void): Promise<[() => void, AmountData]> {
    return this.subscribeBalance(address, chain, tokenSlug, BalanceType.TOTAL, extrinsicType, callback);
  }

  public async subscribeBalanceByType (address: string, chain: string, tokenSlug: string | undefined, balanceType: BalanceType = BalanceType.TRANSFERABLE, extrinsicType?: ExtrinsicType, callback?: (rs: AmountData) => void): Promise<[() => void, AmountData]> {
    return this.subscribeBalance(address, chain, tokenSlug, balanceType, extrinsicType, callback);
  }

  /**
   * @public
   * @async
   * @function getTransferableBalance
   * @desc Fetch free balance on chain
   * @param {string} address - Address
   * @param {string} chain - Slug of chain
   * @param {string} [tokenSlug] - Slug of token
   * @param extrinsicType - Customize transferable based on context
   * @return {Promise<AmountData>} - Free token balance of address on chain
   */
  public async getTransferableBalance (address: string, chain: string, tokenSlug?: string, extrinsicType?: ExtrinsicType): Promise<AmountData> {
    const [, balance] = await this.subscribeTransferableBalance(address, chain, tokenSlug, extrinsicType);

    return balance;
  }

  public async getTotalBalance (address: string, chain: string, tokenSlug?: string, extrinsicType?: ExtrinsicType): Promise<AmountData> {
    const [, balance] = await this.subscribeTotalBalance(address, chain, tokenSlug, extrinsicType);

    return balance;
  }

  public async getBalanceByType (address: string, chain: string, tokenSlug?: string, balanceType: BalanceType = BalanceType.TRANSFERABLE, extrinsicType?: ExtrinsicType) {
    const [, balance] = await this.subscribeBalanceByType(address, chain, tokenSlug, balanceType, extrinsicType);

    return balance;
  }

  /** Remove balance from the subject object by addresses */
  public removeBalanceByAddresses (addresses: string[]) {
    this.balanceMap.removeBalanceItems([...addresses, ALL_ACCOUNT_KEY]);
  }

  /** Remove inactive asset from the balance map */
  public async removeInactiveChainBalances () {
    const assetSettings = await this.state.chainService.getAssetSettings();

    this.balanceMap.removeBalanceItemByFilter((item) => {
      return !assetSettings[item.tokenSlug];
    });
  }

  public async getBalance (reset?: boolean) {
    await this.removeInactiveChainBalances();

    return { details: this.balanceMap.map, reset } as BalanceJson;
  }

  /** Get stored balance from db */
  public async getStoredBalance (address: string) {
    return await this.state.dbService.stores.balance.getBalanceMapByAddresses(address);
  }

  public async getTokensHasBalance (address: string, chain: string, tokenSlug?: string): Promise<Record<string, BalanceItem>> {
    const balanceItems = await this.state.dbService.stores.balance.getBalanceHasAmount(address, chain);
    const tokenHasBalanceInfoMap: Record<string, BalanceItem> = {};

    balanceItems.forEach((balanceItem) => {
      tokenHasBalanceInfoMap[balanceItem.tokenSlug] = balanceItem;
    });

    if (tokenSlug) {
      return {
        [tokenSlug]: tokenHasBalanceInfoMap[tokenSlug]
      };
    }

    return tokenHasBalanceInfoMap;
  }

  public async handleResetBalance (forceRefresh?: boolean) {
    if (forceRefresh) {
      this.balanceMap.setData({});
      await this.state.dbService.stores.balance.clear();
    } else {
      await Promise.all([this.removeInactiveChainBalances()]);
    }
  }

  /**
   * Update value for balance map
   * Note: items must be same tokenSlug */
  public setBalanceItem (items: BalanceItem[]) {
    if (items.length) {
      const nowTime = new Date().getTime();

      for (const item of items) {
        const balance: BalanceItem = { timestamp: nowTime, ...item };

        this.balanceUpdateCache.push(balance);
      }

      addLazy('updateBalanceStore', () => {
        const proxyId = this.state.keyringService.context.currentAccount.proxyId;
        const isUnifiedAccount = this.state.keyringService.context.isUnifiedAccount(proxyId);
        const isAll = isAccountAll(proxyId);

        this.balanceMap.updateBalanceItems(this.balanceUpdateCache, isUnifiedAccount || isAll ? proxyId : undefined);

        if (isUnifiedAccount || isAll) {
          this.balanceUpdateCache = [...this.balanceUpdateCache, ...Object.values(this.balanceMap.map[proxyId])];
        }

        this.updateBalanceStore(this.balanceUpdateCache);
        this.balanceUpdateCache = [];
      }, 300, 1800);
    }
  }

  /**
   * Store balance map to db
   * */
  private updateBalanceStore (items: BalanceItem[]) {
    this.state.dbService.updateBulkBalanceStore(items).catch(console.warn);
  }

  /**
   * Subscribe balance map with subject object
   * */
  public subscribeBalanceMap () {
    return this.balanceMap.mapSubject;
  }

  /** Subscribe area */

  private _unsubscribeBalance: VoidFunction | undefined;

  /** Subscribe balance subscription */
  async runSubscribeBalances () {
    await Promise.all([this.state.eventService.waitKeyringReady, this.state.eventService.waitChainReady]);
    this.runUnsubscribeBalances();

    const addresses = this.state.keyringService.context.getDecodedAddresses();

    if (!addresses.length) {
      return;
    }

    // Reset balance before subscribe
    await this.handleResetBalance();

    let cancel = false;
    const assetMap = this.state.chainService.getAssetRegistry();
    const chainInfoMap = this.state.chainService.getChainInfoMap();
    const evmApiMap = this.state.chainService.getEvmApiMap();
    const substrateApiMap = this.state.chainService.getSubstrateApiMap();
    const tonApiMap = this.state.chainService.getTonApiMap();
    const cardanoApiMap = this.state.chainService.getCardanoApiMap();
    const bitcoinApiMap = this.state.chainService.getBitcoinApiMap();
    const activeChainSlugs = Object.keys(this.state.getActiveChainInfoMap());
    const assetState = this.state.chainService.subscribeAssetSettings().value;
    const assets: string[] = Object.values(assetMap)
      .filter((asset) => {
        return activeChainSlugs.includes(asset.originChain) && assetState[asset.slug]?.visible;
      })
      .map((asset) => asset.slug);

    const unsub = subscribeBalance(addresses, activeChainSlugs, assets, assetMap, chainInfoMap, substrateApiMap, evmApiMap, tonApiMap, cardanoApiMap, bitcoinApiMap, (result) => {
      !cancel && this.setBalanceItem(result);
    }, ExtrinsicType.TRANSFER_BALANCE);

    const unsub2 = this.state.subscribeMantaPayBalance();

    this._unsubscribeBalance = () => {
      cancel = true;
      unsub && unsub();
      unsub2 && unsub2();
    };
  }

  async refreshBalanceForAddress (address: string, chain: string, asset: string, extrinsicType?: ExtrinsicType) {
    // Check if address and chain are valid
    const chainInfoMap = this.state.chainService.getChainInfoMap();

    if (!chainInfoMap[chain]) {
      console.warn(`Chain ${chain} is not supported`);

      return;
    }

    // Get necessary data
    const assetMap = this.state.chainService.getAssetRegistry();
    const evmApiMap = this.state.chainService.getEvmApiMap();
    const substrateApiMap = this.state.chainService.getSubstrateApiMap();
    const tonApiMap = this.state.chainService.getTonApiMap();
    const cardanoApiMap = this.state.chainService.getCardanoApiMap();
    const bitcoinApiMap = this.state.chainService.getBitcoinApiMap();

    return new Promise<void>((resolve) => {
      const unsub = subscribeBalance(
        [address],
        [chain],
        [asset],
        assetMap,
        chainInfoMap,
        substrateApiMap,
        evmApiMap,
        tonApiMap,
        cardanoApiMap,
        bitcoinApiMap,
        (result) => {
          this.setBalanceItem(result);
          unsub();
          resolve();
        },
        extrinsicType || ExtrinsicType.TRANSFER_BALANCE
      );
    });
  }

  /** Unsubscribe balance subscription */
  runUnsubscribeBalances () {
    this._unsubscribeBalance && this._unsubscribeBalance();
    this._unsubscribeBalance = undefined;
  }

  /** Reload balance subscription */
  async reloadBalance () {
    this.isReload = true;
    await this.handleResetBalance(true);
    await this.runSubscribeBalances();

    await waitTimeout(1800);
    this.isReload = false;
  }

  /** Subscribe area */

  public async autoEnableChains (addresses: string[]) {
    this.setBalanceDetectCache(addresses);
    const assetMap = this.state.chainService.getAssetRegistry();
    const promiseList = addresses.map((address) => {
      const type = getKeypairTypeByAddress(address);
      const typeValid = [...AllSubstrateKeypairTypes, ...EthereumKeypairTypes].includes(type);

      if (typeValid) {
        return this.state.subscanService.getMultiChainBalance(address)
          .catch((e) => {
            console.error(e);

            return null;
          });
      } else {
        return null;
      }
    });

    const evmPromiseList = addresses.map((address) => {
      const type = getKeypairTypeByAddress(address);
      const typeValid = [...EthereumKeypairTypes].includes(type);

      if (typeValid) {
        return subwalletApiSdk.balanceDetectionApi.getSwEvmTokenBalance(address)
          .catch((e) => {
            console.error(e);

            return null;
          });
      } else {
        return null;
      }
    });

    const needEnableChains: string[] = [];
    const needActiveTokens: string[] = [];
    const balanceDataList = await Promise.all(promiseList);
    const evmBalanceDataList = await Promise.all(evmPromiseList);
    const currentAssetSettings = await this.state.chainService.getAssetSettings();
    const chainInfoMap = this.state.chainService.getChainInfoMap();
    const detectBalanceChainSlugMap = this.state.chainService.detectBalanceChainSlugMap;

    for (const balanceData of balanceDataList) {
      if (balanceData) {
        for (const balanceDatum of balanceData) {
          const { balance, bonded, category, locked, network, symbol } = balanceDatum;
          const chain = detectBalanceChainSlugMap[network];
          const chainInfo = chain ? chainInfoMap[chain] : null;
          const chainState = this.state.chainService.getChainStateByKey(chain);
          const balanceIsEmpty = (!balance || balance === '0') && (!locked || locked === '0') && (!bonded || bonded === '0');
          const tokenKey = `${chain}-${category === 'native' ? 'NATIVE' : 'LOCAL'}-${symbol.toUpperCase()}`;
          const existedKey = Object.keys(assetMap).find((v) => v.toLowerCase() === tokenKey.toLowerCase());

          // Cancel if chain is not supported or is testnet
          if (!chainInfo || chainInfo.isTestnet) {
            continue;
          }

          // Cancel is balance is 0
          if (balanceIsEmpty) {
            continue;
          }

          // Cancel is chain is turned off by user
          if (chainState && chainState.manualTurnOff) {
            continue;
          }

          // const a = this.state.chainService.getChainStateByKey(chain);

          if (existedKey && !currentAssetSettings[existedKey]?.visible) {
            needEnableChains.push(chain);
            needActiveTokens.push(existedKey);
            currentAssetSettings[existedKey] = { visible: true };
          }
        }
      }
    }

    for (const balanceData of evmBalanceDataList) {
      if (balanceData) {
        for (const tokenSlug of balanceData) {
          const chainSlug = tokenSlug.split('-')[0];
          const chainState = this.state.chainService.getChainStateByKey(chainSlug);

          if (chainState?.manualTurnOff) {
            continue;
          }

          const existedKey = Object.keys(assetMap).find((v) => v.toLowerCase() === tokenSlug.toLowerCase());

          if (existedKey && !currentAssetSettings[existedKey]?.visible) {
            needEnableChains.push(chainSlug);
            needActiveTokens.push(existedKey);
            currentAssetSettings[existedKey] = { visible: true };
          }
        }
      }
    }

    if (needActiveTokens.length) {
      await this.state.chainService.enableChains(needEnableChains);
      this.state.chainService.setAssetSettings({ ...currentAssetSettings });
    }
  }

  /**
   * Turns on the alpha token of every subnet an account holds a position on that Earning shows (EXT-39).
   * Only visible tokens are read, and a stake through Earning — unlike a swap — turns nothing on, so it
   * would drop out of the Assets total. Subscan, behind `autoEnableChains`, does not cover Bittensor, so
   * this reads the chain. Runs on start for tokens never set (`onlyUnset`), for any hidden token on a Bittensor
   * chain turned on — which hides all of its tokens when turned off — and, after a subnet stake, for the token of
   * that subnet (`netuids`) alone.
   */
  public async autoEnableBittensorAlphaTokens (addresses: string[], onlyUnset = false, chains: string[] = _BALANCE_CHAIN_GROUP.bittensor, netuids?: number[]) {
    const assetMap = this.state.chainService.getAssetRegistry();
    const currentAssetSettings = await this.state.chainService.getAssetSettings();
    const coldkeys = addresses.filter((address) => AllSubstrateKeypairTypes.includes(getKeypairTypeByAddress(address)));
    const enable: string[] = [];
    // A stored `visible: false` may be the user's own choice, which `onlyUnset` leaves alone
    const canEnable = (settings: Record<string, AssetSetting>, slug: string) => onlyUnset ? !settings[slug] : !settings[slug]?.visible;

    if (!coldkeys.length) {
      return;
    }

    for (const chain of chains) {
      const chainState = this.state.chainService.getChainStateByKey(chain);
      const hidden = Object.values(filterAlphaAssetsByChain(assetMap, chain))
        .filter((asset) => canEnable(currentAssetSettings, asset.slug) && (!netuids || netuids.includes(_getAssetNetuid(asset))));

      // The stake read needs the chain on; `manualTurnOff` stays set after the user turns it back on, so it is not checked
      if (!chainState?.active || !hidden.length) {
        continue;
      }

      try {
        const substrateApi = await this.state.chainService.getSubstrateApi(chain).isReady;
        const [stakeCodec, prices] = await Promise.all([
          substrateApi.api.call.stakeInfoRuntimeApi.getStakeInfoForColdkeys(coldkeys),
          readOptional(() => readAlphaPrices(substrateApi.api))
        ]);
        // The subnets Earning shows a position on: a 1-rao leftover from an unstake does not count; without prices, any stake
        const shown = getShownAlphaStakes(stakeCodec.toPrimitive() as Array<[string, TaoStakeInfo[]]>, prices ? getTaoPerAlphaMap(prices) : undefined);
        const stakedNetuids = new Set(shown.flatMap((byNetuid) => Object.keys(byNetuid).map(Number)));

        hidden.forEach((asset) => {
          if (stakedNetuids.has(_getAssetNetuid(asset))) {
            enable.push(asset.slug);
          }
        });
      } catch (e) {
        console.error(e);
      }
    }

    if (enable.length) {
      // Re-read: `autoEnableChains` may have written while the chain was read, and its changes must stay. A copy, read
      // and written with no await between: `setAssetSettings` emits `asset.updateState`, which subscribes the token's
      // balance, only for what differs from the stored settings, so a change made in place would subscribe nothing
      const latestAssetSettings = { ...this.state.chainService.subscribeAssetSettings().value };

      enable.filter((slug) => canEnable(latestAssetSettings, slug)).forEach((slug) => {
        latestAssetSettings[slug] = { visible: true };
      });

      this.state.chainService.setAssetSettings(latestAssetSettings);
    }
  }

  private _intervalScan: NodeJS.Timer | undefined;
  private _unsubscribeBalanceDetectCache: VoidFunction | undefined;
  private startBalanceDetectCache: PromiseHandler<void> | undefined;

  private async startScanBalance () {
    await Promise.all([this.state.eventService.waitAccountReady, this.state.eventService.waitChainReady]);
    this.stopScanBalance();
    this.startBalanceDetectCache = createPromiseHandler<void>();

    const updateBalanceDetectCache = (value: DetectBalanceCache) => {
      this.startBalanceDetectCache?.resolve();
      this.balanceDetectSubject.next(value || {});
    };

    this.getBalanceDetectCache(updateBalanceDetectCache);
    const subscription = this.detectAccountBalanceStore.getSubject().subscribe({ next: updateBalanceDetectCache });

    this._unsubscribeBalanceDetectCache = subscription.unsubscribe;

    const scanBalance = () => {
      const addresses = keyring.getPairs().map((account) => account.address);
      const cache = this.balanceDetectSubject.value;

      const now = Date.now();
      const needDetectAddresses: string[] = [];

      for (const address of addresses) {
        if (!cache[address] || now - cache[address] > this.cacheTime) {
          needDetectAddresses.push(address);
        }
      }

      if (needDetectAddresses.length) {
        this.autoEnableChains(needDetectAddresses).finally(noop);
      }
    };

    await this.startBalanceDetectCache?.promise;

    scanBalance();
    this._intervalScan = setInterval(scanBalance, this.intervalTime);
  }

  private stopScanBalance () {
    this._intervalScan && clearInterval(this._intervalScan);
    this._unsubscribeBalanceDetectCache && this._unsubscribeBalanceDetectCache();
    this._intervalScan = undefined;
    this._unsubscribeBalanceDetectCache = undefined;
    this.startBalanceDetectCache = undefined;
  }

  // process
  public async getOptimalTransferProcess (params: RequestOptimalTransferProcess): Promise<CommonOptimalTransferPath> {
    const originChainInfo = this.state.chainService.getChainInfoByKey(params.originChain);

    if (!params.destChain) { // normal transfers
      return getDefaultTransferProcess();
    }

    const destChainInfo = this.state.chainService.getChainInfoByKey(params.destChain);
    const evmApi = this.state.chainService.getEvmApi(originChainInfo.slug);

    // xcm
    if (!_isXcmWithinSameConsensus(originChainInfo, destChainInfo) && _isPureEvmChain(originChainInfo)) {
      const tokenInfo = this.state.chainService.getAssetBySlug(params.tokenSlug);

      return getSnowbridgeTransferProcessFromEvm(params.address, evmApi, tokenInfo, params.amount);
    }

    // Across Bridge
    if (_isAcrossChainBridge(originChainInfo.slug, destChainInfo.slug)) {
      const tokenInfo = this.state.chainService.getAssetBySlug(params.tokenSlug);

      if (!_isNativeToken(tokenInfo)) {
        const chainInfoMap = this.state.getChainInfoMap();
        const originTokenInfo = this.state.getAssetBySlug(params.tokenSlug);
        const destinationTokenInfo = this.state.getXcmEqualAssetByChain(params.destChain, params.tokenSlug);

        if (!destinationTokenInfo) {
          throw new Error('Destination token info not found');
        }

        const inputData = {
          destinationTokenInfo,
          originTokenInfo,
          sendingValue: params.amount,
          sender: params.address,
          recipient: params.address,
          destinationChain: chainInfoMap[destinationTokenInfo.originChain],
          originChain: chainInfoMap[originTokenInfo.originChain]
        } as CreateXcmExtrinsicProps;

        const data = await getAcrossQuote(inputData);

        if (!data) {
          throw new Error('Failed to fetch Across Bridge Data. Please try again later');
        }

        return getAcrossbridgeTransferProcessFromEvm(data.to, params.address, originTokenInfo, evmApi, params.amount);
      }
    }

    return getDefaultTransferProcess();
  }

  // only evm addresses
  public async evmDetectBalanceToken (addresses: string[]) {
    const assetMap = this.state.chainService.getAssetRegistry();
    const evmPromiseList = addresses.map((address) => {
      return subwalletApiSdk.balanceDetectionApi.getSwEvmTokenBalance(address)
        .catch((e) => {
          console.error(e);

          return null;
        });
    });

    const needActiveTokens: string[] = [];
    const evmBalanceDataList = await Promise.all(evmPromiseList);

    for (const balanceData of evmBalanceDataList) {
      if (balanceData) {
        for (const tokenSlug of balanceData) {
          const chainSlug = tokenSlug.split('-')[0];
          const chainState = this.state.chainService.getChainStateByKey(chainSlug);
          const existedKey = Object.keys(assetMap).find((v) => v.toLowerCase() === tokenSlug.toLowerCase());

          // Cancel is chain is turned off by user
          if (chainState && chainState.manualTurnOff) {
            continue;
          }

          if (existedKey) {
            needActiveTokens.push(existedKey);
          }
        }
      }
    }

    return needActiveTokens;
  }

  // only for substrate addresses
  public async substrateDetectBalanceToken (addresses: string[]) {
    const assetMap = this.state.chainService.getAssetRegistry();
    const promiseList = addresses.map((address) => {
      return this.state.subscanService.getMultiChainBalance(address)
        .catch((e) => {
          console.error(e);

          return null;
        });
    });

    const needActiveTokens: string[] = [];
    const balanceDataList = await Promise.all(promiseList);
    const chainInfoMap = this.state.chainService.getChainInfoMap();
    const detectBalanceChainSlugMap = this.state.chainService.detectBalanceChainSlugMap;

    for (const balanceData of balanceDataList) {
      if (balanceData) {
        for (const balanceDatum of balanceData) {
          const { balance, bonded, category, locked, network, symbol } = balanceDatum;
          const chain = detectBalanceChainSlugMap[network];
          const chainState = this.state.chainService.getChainStateByKey(chain);
          const chainInfo = chain ? chainInfoMap[chain] : null;
          const balanceIsEmpty = (!balance || balance === '0') && (!locked || locked === '0') && (!bonded || bonded === '0');
          const tokenKey = `${chain}-${category === 'native' ? 'NATIVE' : 'LOCAL'}-${symbol.toUpperCase()}`;
          const existedKey = Object.keys(assetMap).find((v) => v.toLowerCase() === tokenKey.toLowerCase());

          // Cancel if chain is not supported or is testnet
          if (!chainInfo || chainInfo.isTestnet) {
            continue;
          }

          // Cancel is balance is 0
          if (balanceIsEmpty) {
            continue;
          }

          // Cancel is chain is turned off by user
          if (chainState && chainState.manualTurnOff) {
            continue;
          }

          if (existedKey) {
            needActiveTokens.push(existedKey);
          }
        }
      }
    }

    return needActiveTokens;
  }

  public async evmDetectBalanceChain () {
    const blockscoutChain = await subwalletApiSdk.balanceDetectionApi.getBlockscoutChainData();
    const blockscoutChainId = Object.keys(blockscoutChain);

    const evmDetectChain = Object.values(this.state.chainService.getChainInfoMap())
      .filter((info) => !!info.evmInfo?.evmChainId && blockscoutChainId.includes(info.evmInfo?.evmChainId.toString()))
      .map((chainInfo) => chainInfo.slug);

    return evmDetectChain;
  }

  public substrateDetectBalanceChain () {
    const substrateDetectChain = Object.values(this.state.chainService.getChainInfoMap())
      .filter((info) => !!info.substrateInfo && !!info.extraInfo?.chainBalanceSlug)
      .map((chainInfo) => chainInfo.slug);

    return substrateDetectChain;
  }

  /** optimize token area **/

  public enableOptimizeTokenPromise (): void {
    this.requireOptimizeTokenList = true;
  }

  public async optimizeEnableTokens () {
    try {
      const assetSettings = await this.state.chainService.getAssetSettings();
      const assetMap = this.state.chainService.getAssetRegistry();

      const addresses = keyring.getPairs().map((account) => account.address);
      const evmAddresses = addresses.filter((address) => [...EthereumKeypairTypes].includes(getKeypairTypeByAddress(address)));
      const substrateAddresses = addresses.filter((address) => [...AllSubstrateKeypairTypes].includes(getKeypairTypeByAddress(address)));

      const [nonZeroBalanceEvmToken, nonZeroBalanceSubstrateToken] = await Promise.all([
        this.evmDetectBalanceToken(evmAddresses),
        this.substrateDetectBalanceToken(substrateAddresses)
      ]);

      const substrateDetectChain = this.substrateDetectBalanceChain();
      const evmDetectChain = await this.evmDetectBalanceChain();

      const updatedSettings = structuredClone(assetSettings);

      Object.entries(assetSettings).forEach(([tokenSlug, setting]) => {
        const isNonZeroBalanceToken = nonZeroBalanceEvmToken.includes(tokenSlug) || nonZeroBalanceSubstrateToken.includes(tokenSlug);
        const assetInfo = assetMap[tokenSlug];
        const isEvmDetectChain = evmDetectChain.includes(assetInfo.originChain);
        const isSubstrateDetectChain = substrateDetectChain.includes(assetInfo.originChain);

        if (isNonZeroBalanceToken && !setting.visible) {
          // enable non-zero balance tokens
          updatedSettings[tokenSlug] = {
            visible: true
          };
        } else if (!isNonZeroBalanceToken && setting.visible && !_isNativeToken(assetInfo) && !_isCustomAsset(tokenSlug) && (isEvmDetectChain || isSubstrateDetectChain)) {
          // hide tokens with zero balance that aren't native or custom
          updatedSettings[tokenSlug] = {
            visible: false
          };
        }
      });

      this.state.chainService.setAssetSettings(updatedSettings);
    } catch (e) {
      console.error(e);
    }
  }

  /** Return token slugs with balance in evm chain - only work with evm addresses & pure evm chains  **/
  public async getEvmTokensBalanceByChain (address: string, chainSlug: string): Promise<string[]> {
    const tokenBalanceSlugs = await subwalletApiSdk.balanceDetectionApi.getSwEvmTokenBalanceByChain(address, chainSlug);

    return tokenBalanceSlugs;
  }

  /** Return token slugs with balance in substrate chain - only work with substrate chains that have subscanSlug **/
  public async getSubstrateTokensBalanceByChain (address: string, chainSlug: string, assetsByChain: Record<string, _ChainAsset>): Promise<string[]> {
    const tokenBalanceSlugs: string[] = [];

    // Do not block chain enabling flow when balance detection fails.
    const balanceData = await this.state.subscanService.getMultiChainBalance(address)
      .catch((e) => {
        console.error(e);

        return [];
      });

    if (!balanceData) {
      return [];
    }

    for (const datum of balanceData) {
      const { balance, bonded, category, locked, network, symbol } = datum;
      const chain = this.state.chainService.detectBalanceChainSlugMap[network];

      if (chain !== chainSlug) {
        continue;
      }

      const isBalanceEmpty = (!balance || balance === '0') && (!locked || locked === '0') && (!bonded || bonded === '0');

      if (isBalanceEmpty) {
        continue;
      }

      const tokenKey = `${chain}-${category === 'native' ? 'NATIVE' : 'LOCAL'}-${symbol.toUpperCase()}`;
      const existedKey = Object.keys(assetsByChain).find((v) => v.toLowerCase() === tokenKey.toLowerCase());

      if (existedKey) {
        tokenBalanceSlugs.push(existedKey);
      }
    }

    return tokenBalanceSlugs;
  }

  public getCurrentAccountAddressByChain (chainInfo: _ChainInfo): string | undefined {
    const proxyId = this.state.keyringService.context.currentAccount.proxyId;
    const addresses = this.state.keyringService.context.addressesByProxyId(proxyId);

    if (_isPureEvmChain(chainInfo)) {
      const evmAddress = addresses.find((address) => {
        const type = getKeypairTypeByAddress(address);

        return [...EthereumKeypairTypes].includes(type);
      });

      if (evmAddress) {
        return evmAddress;
      }
    }

    if (_isChainSubstrateCompatible(chainInfo)) {
      const substrateAddress = addresses.find((address) => {
        const type = getKeypairTypeByAddress(address);

        return [...AllSubstrateKeypairTypes, ...EthereumKeypairTypes].includes(type);
      });

      if (substrateAddress) {
        return substrateAddress;
      }
    }

    return undefined;
  }

  /** re-detect balance & enable custom, priority tokens when enabling chain again **/
  public async updatePriorityAssetsByChain (chainSlug: string, visible: boolean) {
    const currentAssetSettings = await this.state.chainService.getAssetSettings();
    const assetsByChain = this.state.chainService.getFungibleTokensByChain(chainSlug);
    const priorityTokensMap = this.state.chainService.value.priorityTokens || {};
    const chainInfo = this.state.chainService.getChainInfoByKey(chainSlug);

    const address = this.getCurrentAccountAddressByChain(chainInfo);

    const tokenSlugsWithBalance: string[] = [];

    if (address && !_isCustomChain(chainInfo.slug)) {
      const detectBalance = async (): Promise<string[]> => {
        if (_isPureEvmChain(chainInfo)) {
          return await this.getEvmTokensBalanceByChain(address, chainSlug);
        }

        if (_isChainSubstrateCompatible(chainInfo)) {
          return await this.getSubstrateTokensBalanceByChain(address, chainSlug, assetsByChain);
        }

        return [];
      };

      // Neither a failure nor a stalled request may keep the caller waiting:
      // this runs inside the enable-chain flow, and the UI blocks on it.
      const detected = await Promise.race([
        detectBalance().catch((e) => {
          console.error(e);

          return [] as string[];
        }),
        waitTimeout(BALANCE_DETECTION_TIMEOUT).then(() => [] as string[])
      ]);

      tokenSlugsWithBalance.push(...(detected || []));
    }

    tokenSlugsWithBalance.forEach((tokenSlug) => {
      currentAssetSettings[tokenSlug] = { visible: true };
    });

    const priorityTokensList = priorityTokensMap.token && typeof priorityTokensMap.token === 'object'
      ? Object.keys(priorityTokensMap.token)
      : [];

    for (const asset of Object.values(assetsByChain)) {
      if (visible) {
        const isPriorityToken = priorityTokensList.includes(asset.slug) || _isCustomAsset(asset.slug);

        if (isPriorityToken || _isNativeToken(asset)) {
          currentAssetSettings[asset.slug] = { visible: true };
        }
      } else {
        currentAssetSettings[asset.slug] = { visible: false };
      }
    }

    this.state.chainService.setAssetSettings(currentAssetSettings);
  }
}
