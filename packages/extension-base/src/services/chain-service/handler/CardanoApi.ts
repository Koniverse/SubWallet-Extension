// Copyright 2019-2022 @subwallet/extension-base authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { CardanoAddressBalance, CardanoBalanceItem, CardanoUtxosItem, TransactionUtxosItem } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/types';
import { cborToBytes, retryCardanoTxStatus } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/utils';
import { _ApiOptions } from '@subwallet/extension-base/services/chain-service/handler/types';
import { _CardanoApi, _ChainConnectionStatus } from '@subwallet/extension-base/services/chain-service/types';
import { createPromiseHandler, fetchFromBackendService, PromiseHandler } from '@subwallet/extension-base/utils';
import { BehaviorSubject } from 'rxjs';

import { hexAddPrefix, isArray, isHex } from '@polkadot/util';

/** A submitted transaction is in no block sooner: checking its status before only spends a request */
const CARDANO_FIRST_STATUS_CHECK_DELAY = 20000;

/** The SubWallet backend's Cardano routes: Blockfrost's paths and response format, served from Koios */
const CARDANO_BACKEND_ROUTE = '/cardano';

/**
 * The backend shares its address reads for a block's time too. A fresh read asks it for one at most this old (in
 * seconds): the first page gets a new one, the next pages, asked right after, come from that same read.
 */
const CARDANO_FRESH_READ_MAX_AGE = 5;

/** The most UTxOs in a page of the backend's, as in Blockfrost's: it refuses a larger count */
export const CARDANO_UTXO_PAGE_SIZE = 100;

interface InFlightRead<T> {
  promise: Promise<T>;
  /** Asked for with `max-age`: a read without it may come back as old as the backend keeps one */
  isFresh: boolean;
}

/**
 * The backend's answer for an address never used, or a transaction in no block (yet): Blockfrost's 404 body. A 404
 * of anything else (a route the backend lacks, a proxy's page) is an error, not "nothing there"
 */
function isBlockfrostNotFound (response: Response, body: unknown): boolean {
  return response.status === 404 && (body as { status_code?: unknown } | null)?.status_code === 404;
}

/** The response body as JSON, or undefined for one that isn't */
async function readJson (response: Response): Promise<unknown> {
  try {
    return await response.json() as unknown;
  } catch (e) {
    return undefined;
  }
}

// export const API_KEY = {
//   mainnet: process.env.BLOCKFROST_API_KEY_MAIN || '',
//   testnet: process.env.BLOCKFROST_API_KEY_PREP || ''
// };

export class CardanoApi implements _CardanoApi {
  chainSlug: string;
  // private api: BlockFrostAPI;
  apiUrl: string;
  apiError?: string;
  apiRetry = 0;
  public readonly isApiConnectedSubject = new BehaviorSubject(false);
  public readonly connectionStatusSubject = new BehaviorSubject(_ChainConnectionStatus.DISCONNECTED);
  isApiReady = false;
  isApiReadyOnce = false;
  isReadyHandler: PromiseHandler<_CardanoApi>;
  isTestnet: boolean; // todo: add api with interface BlockFrostAPI to remove isTestnet check

  providerName: string;

  // Reads of an address in flight, shared by those asking meanwhile. None is kept after: the backend keeps them
  private readonly balanceReads = new Map<string, InFlightRead<CardanoBalanceItem[]>>();
  private readonly utxoReads = new Map<string, InFlightRead<CardanoUtxosItem[]>>();

  constructor (chainSlug: string, apiUrl: string, { isTestnet, providerName }: _ApiOptions) {
    this.chainSlug = chainSlug;
    this.apiUrl = apiUrl;
    this.isTestnet = isTestnet ?? true;
    this.providerName = providerName || 'unknown';
    // this.api = this.createProvider(isTestnet);
    this.isReadyHandler = createPromiseHandler<_CardanoApi>();
    this.connect();
  }

  get isApiConnected (): boolean {
    return this.isApiConnectedSubject.getValue();
  }

  get connectionStatus (): _ChainConnectionStatus {
    return this.connectionStatusSubject.getValue();
  }

  private fetchCardano (path: string, options: RequestInit) {
    return fetchFromBackendService(CARDANO_BACKEND_ROUTE, path, options, this.isTestnet);
  }

  /**
   * The read of `key` in flight, else a new one. A fresh caller joins only a fresh read: one asked without `max-age`
   * may come back a block old. Any other caller joins either
   */
  private readShared<T> (reads: Map<string, InFlightRead<T>>, key: string, read: () => Promise<T>, isFresh: boolean): Promise<T> {
    const inFlight = reads.get(key);

    if (inFlight && (inFlight.isFresh || !isFresh)) {
      return inFlight.promise;
    }

    const entry: InFlightRead<T> = {
      isFresh,
      // Not a fresh read that took this one's place meanwhile
      promise: read().finally(() => reads.get(key) === entry && reads.delete(key))
    };

    reads.set(key, entry);

    return entry.promise;
  }

  private readOptions (isFresh: boolean): RequestInit {
    return isFresh ? { method: 'GET', headers: { 'Cache-Control': `max-age=${CARDANO_FRESH_READ_MAX_AGE}` } } : { method: 'GET' };
  }

  private updateConnectionStatus (status: _ChainConnectionStatus): void {
    const isConnected = status === _ChainConnectionStatus.CONNECTED;

    if (isConnected !== this.isApiConnectedSubject.value) {
      this.isApiConnectedSubject.next(isConnected);
    }

    if (status !== this.connectionStatusSubject.value) {
      this.connectionStatusSubject.next(status);
    }
  }

  get isReady (): Promise<_CardanoApi> {
    return this.isReadyHandler.promise;
  }

  async updateApiUrl (apiUrl: string) {
    if (this.apiUrl === apiUrl) {
      return;
    }

    await this.disconnect();

    this.apiUrl = apiUrl;
    // this.api = this.createProvider();
  }

  async recoverConnect () {
    await this.disconnect();
    this.connect();

    await this.isReadyHandler.promise;
  }

  // private createProvider (isTestnet = true): BlockFrostAPI {
  //   const projectId = isTestnet ? API_KEY.testnet : API_KEY.mainnet;
  //
  //   return new BlockFrostAPI({
  //     projectId
  //   });
  // }

  connect (): void {
    this.updateConnectionStatus(_ChainConnectionStatus.CONNECTING);
    // There isn't a persistent network connection underlying TonClient. Cant check connection status.
    // this.isApiReadyOnce = true;
    this.onConnect();
  }

  async disconnect () {
    this.onDisconnect();
    this.updateConnectionStatus(_ChainConnectionStatus.DISCONNECTED);

    return Promise.resolve();
  }

  destroy () {
    // Todo: implement this in the future
    return this.disconnect();
  }

  onConnect (): void {
    if (!this.isApiConnected) {
      console.log(`Connected to ${this.chainSlug} at ${this.apiUrl}`);
      this.isApiReady = true;

      if (this.isApiReadyOnce) {
        this.isReadyHandler.resolve(this);
      }
    }

    this.updateConnectionStatus(_ChainConnectionStatus.CONNECTED);
  }

  onDisconnect (): void {
    this.updateConnectionStatus(_ChainConnectionStatus.DISCONNECTED);

    if (this.isApiConnected) {
      console.warn(`Disconnected from ${this.chainSlug} of ${this.apiUrl}`);
      this.isApiReady = false;
      this.isReadyHandler = createPromiseHandler<_CardanoApi>();
    }
  }

  /**
   * `isFresh` for a caller that can't use a balance read a block ago. Empty only for an address that holds nothing.
   * Throws when the backend can't answer: a balance not read is not 0
   */
  async getBalanceMap (address: string, isFresh = false): Promise<CardanoBalanceItem[]> {
    const path = `/addresses/${address}`;

    return this.readShared(this.balanceReads, address, async () => {
      const response = await this.fetchCardano(path, this.readOptions(isFresh));
      const addressBalance = await readJson(response) as CardanoAddressBalance | undefined;

      // An address never used is not found: it holds nothing
      if (isBlockfrostNotFound(response, addressBalance)) {
        return [];
      }

      const amount = addressBalance?.amount;

      if (!response.ok || !isArray(amount)) {
        throw new Error(`Failed to read the balance of ${address}: ${response.status}`);
      }

      return amount;
    }, isFresh);
  }

  /** All the address holds, read a backend page after another */
  async getAllUtxos (address: string, isFresh = false): Promise<CardanoUtxosItem[]> {
    return this.readUtxoPages(address, 1, Infinity, isFresh);
  }

  /**
   * CIP-30's page of UTxOs: of `limit`, counted from 0. Cut from the backend's pages that hold it, which hold at most
   * CARDANO_UTXO_PAGE_SIZE: a page of the backend's own would refuse a larger limit
   */
  async getUtxoPage (address: string, page: number, limit: number, isFresh = false): Promise<CardanoUtxosItem[]> {
    const start = page * limit;
    const firstPage = Math.floor(start / CARDANO_UTXO_PAGE_SIZE) + 1;
    const lastPage = Math.floor((start + limit - 1) / CARDANO_UTXO_PAGE_SIZE) + 1;
    const utxos = await this.readUtxoPages(address, firstPage, lastPage, isFresh);
    const offset = start - (firstPage - 1) * CARDANO_UTXO_PAGE_SIZE;

    return utxos.slice(offset, offset + limit);
  }

  /** The backend's pages from `firstPage` to `lastPage`, or to the last it has */
  private async readUtxoPages (address: string, firstPage: number, lastPage: number, isFresh: boolean): Promise<CardanoUtxosItem[]> {
    const utxos: CardanoUtxosItem[] = [];

    for (let page = firstPage; page <= lastPage; page++) {
      const utxoRaw = await this.getUtxos(address, page, CARDANO_UTXO_PAGE_SIZE, isFresh);

      utxos.push(...utxoRaw);

      // A page short of the limit is the last: the next would come back empty
      if (utxoRaw.length < CARDANO_UTXO_PAGE_SIZE) {
        break;
      }
    }

    return utxos;
  }

  /**
   * A page of the backend's. Empty only for an address that holds nothing. Throws when the backend can't answer: an
   * empty page would pass for the last, and the UTxOs read before it for all the address holds
   */
  async getUtxos (address: string, page: number, limit: number, isFresh = false): Promise<CardanoUtxosItem[]> {
    const path = `/addresses/${address}/utxos?page=${page}&count=${limit}`;

    return this.readShared(this.utxoReads, path, async () => {
      const response = await this.fetchCardano(path, this.readOptions(isFresh));
      const utxos = await readJson(response);

      // An address never used is not found: it holds nothing
      if (isBlockfrostNotFound(response, utxos)) {
        return [];
      }

      if (!response.ok || !isArray(utxos)) {
        throw new Error(`Failed to read the UTxOs of ${address} (page ${page}): ${response.status}`);
      }

      return utxos as CardanoUtxosItem[];
    }, isFresh);
  }

  /** Undefined for a transaction in no block (yet). Throws when the backend can't answer */
  async getSpecificUtxo (txHash: string): Promise<TransactionUtxosItem | undefined> {
    const response = await this.fetchCardano(`/txs/${txHash}/utxos`, { method: 'GET' });
    const utxo = await readJson(response) as TransactionUtxosItem | undefined;

    if (isBlockfrostNotFound(response, utxo)) {
      return undefined;
    }

    if (!response.ok || !isArray(utxo?.outputs)) {
      throw new Error(`Failed to read the outputs of ${txHash}: ${response.status}`);
    }

    return utxo;
  }

  async sendCardanoTxReturnHash (tx: string): Promise<string> {
    try {
      const path = '/tx/submit';
      const response = await this.fetchCardano(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/cbor' },
        body: cborToBytes(tx)
      });
      const hash = (await response.text()).replace(/^"|"$/g, '');

      if (isHex(hexAddPrefix(hash))) {
        return hash;
      } else {
        console.error('Error on submitting cardano tx');

        return '';
      }
    } catch (e) {
      console.error('Error on submitting cardano tx', e);

      return '';
    }
  }

  async getStatusByTxHash (txHash: string, ttl: number): Promise<boolean> {
    const cronTime = 30000;

    await new Promise((resolve) => setTimeout(resolve, CARDANO_FIRST_STATUS_CHECK_DELAY));

    return retryCardanoTxStatus(async () => {
      const path = `/txs/${txHash}`;
      const response = await this.fetchCardano(path, {
        method: 'GET'
      });

      const txInfo = await response.json() as { hash: string, block: string, index: number };

      if (txInfo.block && txInfo.hash && txInfo.index >= 0) {
        return true;
      }

      throw new Error('Transaction not found');
    }, { retries: ttl / cronTime, delay: cronTime });
  }
}
