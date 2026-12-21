// Copyright 2019-2022 @subwallet/extension-base authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { retryCardanoTxStatus } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/utils';
import { fetchFromBackendService } from '@subwallet/extension-base/utils';

import { CardanoApi } from './CardanoApi';

// The real modules pull in most of extension-base, which jest cannot load: only what CardanoApi uses
jest.mock('@subwallet/extension-base/utils', () => ({
  createPromiseHandler: () => ({ promise: new Promise(() => undefined), resolve: () => undefined, reject: () => undefined }),
  fetchFromBackendService: jest.fn()
}));
jest.mock('@subwallet/extension-base/services/chain-service/types', () => ({
  _ChainConnectionStatus: { CONNECTED: 'CONNECTED', CONNECTING: 'CONNECTING', DISCONNECTED: 'DISCONNECTED' }
}));
jest.mock('@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/utils', () => ({
  cborToBytes: (hex: string) => hex,
  retryCardanoTxStatus: jest.fn()
}));

interface FakeResponse { status: number, ok: boolean, json: () => Promise<unknown>, text: () => Promise<string> }

const respond = (status: number, body: unknown) => ({
  status,
  ok: status >= 200 && status < 300,
  json: () => Promise.resolve(body),
  text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body))
} as FakeResponse as unknown as Response);

const respondNotJson = (status: number) => ({
  status,
  ok: status >= 200 && status < 300,
  json: () => Promise.reject(new SyntaxError('Unexpected token <')),
  text: () => Promise.resolve('<html></html>')
} as FakeResponse as unknown as Response);

/** Blockfrost's, as the backend answers for an address never used or a transaction in no block */
const NOT_FOUND = { status_code: 404, error: 'Not Found', message: 'The requested component has not been found.' };
/** Nest's own, for a route the backend lacks */
const ROUTE_NOT_FOUND = { statusCode: 404, error: 'Not Found', message: 'Cannot GET /api/cardano/mainnet/addresses' };

const ADDRESS = 'addr1qxck';
const BALANCE_PATH = `/addresses/${ADDRESS}`;
const ADA = [{ unit: 'lovelace', quantity: '5000000' }];
const UTXOS = [{ address: ADDRESS, tx_hash: 'aa', output_index: 0, amount: ADA }];
const TX_HASH = 'ab'.repeat(32);

/** `count` UTxOs, each of its own transaction */
const utxosOf = (count: number) => Array.from({ length: count }, (_, index) => ({ ...UTXOS[0], tx_hash: index.toString(16).padStart(64, '0') }));

/** Answers of the backend that read nothing */
const FAILURES: [string, () => Promise<Response>][] = [
  ['offline', () => Promise.reject(new Error('offline'))],
  ['the backend fails', () => Promise.resolve(respond(502, { status_code: 502, error: 'Bad Gateway', message: 'Koios is unavailable' }))],
  ['Koios limits it', () => Promise.resolve(respond(429, { status_code: 429, error: 'Too Many Requests', message: 'Rate limited' }))],
  ['a 404 not of an address', () => Promise.resolve(respond(404, ROUTE_NOT_FOUND))],
  ['a body not JSON', () => Promise.resolve(respondNotJson(200))],
  ['a body of an error', () => Promise.resolve(respond(200, { status_code: 200 }))]
];

const fetchMock = fetchFromBackendService as jest.MockedFunction<typeof fetchFromBackendService>;
const retryMock = retryCardanoTxStatus as jest.MockedFunction<typeof retryCardanoTxStatus>;

/** A request that answers only when released */
function holdNextRequest () {
  let release: (response: Response) => void = () => undefined;

  fetchMock.mockImplementationOnce(() => new Promise((resolve) => {
    release = resolve;
  }));

  return (response: Response) => release(response);
}

describe('CardanoApi reads', () => {
  let api: CardanoApi;

  const paths = () => fetchMock.mock.calls.map(([, path]) => path);
  const headers = () => fetchMock.mock.calls.map(([, , options]) => options.headers);

  beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    fetchMock.mockReset();
    retryMock.mockReset();
    api = new CardanoApi('cardano', 'proxy', { isTestnet: false, providerName: 'test' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('shares a read among the callers while it is in flight, and keeps none after', async () => {
    fetchMock.mockResolvedValue(respond(200, { amount: ADA }));

    expect(await Promise.all([api.getBalanceMap(ADDRESS), api.getBalanceMap(ADDRESS)])).toEqual([ADA, ADA]);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await api.getBalanceMap(ADDRESS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares a read only for the same address and page', async () => {
    fetchMock.mockResolvedValue(respond(200, UTXOS));

    await Promise.all([api.getUtxos(ADDRESS, 1, 100), api.getUtxos(ADDRESS, 2, 100), api.getUtxos(ADDRESS, 1, 100)]);

    expect(paths()).toEqual([`${BALANCE_PATH}/utxos?page=1&count=100`, `${BALANCE_PATH}/utxos?page=2&count=100`]);
  });

  it('asks the backend for a read at most 5 s old only when fresh', async () => {
    fetchMock.mockImplementation((_route, path) => Promise.resolve(respond(200, path === BALANCE_PATH ? { amount: ADA } : UTXOS)));

    await api.getUtxos(ADDRESS, 1, 100);
    await api.getUtxos(ADDRESS, 1, 100, true);
    await api.getBalanceMap(ADDRESS);
    await api.getBalanceMap(ADDRESS, true);

    expect(headers()).toEqual([undefined, { 'Cache-Control': 'max-age=5' }, undefined, { 'Cache-Control': 'max-age=5' }]);
  });

  it('does not let a fresh caller join a read that is not fresh', async () => {
    const release = holdNextRequest();
    const stale = api.getUtxos(ADDRESS, 1, 100);

    fetchMock.mockResolvedValue(respond(200, UTXOS));
    await api.getUtxos(ADDRESS, 1, 100, true);
    release(respond(200, []));

    expect(await stale).toEqual([]);
    expect(headers()).toEqual([undefined, { 'Cache-Control': 'max-age=5' }]);
  });

  it('lets any caller join a fresh read, also one that took the place of a read that was not', async () => {
    const releaseStale = holdNextRequest();
    const stale = api.getBalanceMap(ADDRESS);
    const releaseFresh = holdNextRequest();
    const fresh = api.getBalanceMap(ADDRESS, true);

    // Joins the fresh read, which the one in flight before, settling first, does not take away
    releaseStale(respond(200, { amount: [] }));
    await stale;

    const joining = [api.getBalanceMap(ADDRESS), api.getBalanceMap(ADDRESS, true)];

    releaseFresh(respond(200, { amount: ADA }));

    expect(await Promise.all([fresh, ...joining])).toEqual([ADA, ADA, ADA]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shares no failed balance read', async () => {
    fetchMock
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue(respond(200, { amount: ADA }));

    await expect(api.getBalanceMap(ADDRESS)).rejects.toThrow('offline');
    expect(await api.getBalanceMap(ADDRESS)).toEqual(ADA);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reads an address never used as empty', async () => {
    fetchMock.mockResolvedValue(respond(404, NOT_FOUND));

    expect(await api.getBalanceMap(ADDRESS)).toEqual([]);
    expect(await api.getUtxos(ADDRESS, 1, 100)).toEqual([]);
    expect(await api.getAllUtxos(ADDRESS)).toEqual([]);
  });

  it.each(FAILURES)('throws for a balance not read (%s): it is not 0', async (_, answer) => {
    fetchMock.mockImplementation(answer);

    await expect(api.getBalanceMap(ADDRESS)).rejects.toThrow();
  });

  it.each(FAILURES)('throws for UTxOs not read (%s): an empty page would pass for the last', async (_, answer) => {
    fetchMock.mockImplementation(answer);

    await expect(api.getUtxos(ADDRESS, 2, 100)).rejects.toThrow();
  });

  it('throws for all the UTxOs when a page of them is not read', async () => {
    fetchMock
      .mockResolvedValueOnce(respond(200, utxosOf(100)))
      .mockResolvedValueOnce(respond(429, { status_code: 429 }));

    await expect(api.getAllUtxos(ADDRESS)).rejects.toThrow();
  });

  describe('pages of UTxOs', () => {
    /** The backend, holding `count` UTxOs for the address */
    const serve = (count: number) => {
      const all = utxosOf(count);

      fetchMock.mockImplementation((_route, path) => {
        const [, page, size] = (/page=(\d+)&count=(\d+)/.exec(path) ?? []).map(Number);

        return Promise.resolve(respond(200, all.slice((page - 1) * size, page * size)));
      });

      return all;
    };

    const backendPages = (pages: number[]) => pages.map((page) => `${BALANCE_PATH}/utxos?page=${page}&count=100`);

    it('reads all, a page after another, to the first short of 100', async () => {
      const all = serve(250);

      expect(await api.getAllUtxos(ADDRESS)).toEqual(all);
      expect(paths()).toEqual(backendPages([1, 2, 3]));
    });

    it('reads one more page after a last one full', async () => {
      const all = serve(200);

      expect(await api.getAllUtxos(ADDRESS)).toEqual(all);
      expect(paths()).toEqual(backendPages([1, 2, 3]));
    });

    it.each([
      [0, 20, [1], 0, 20],
      [3, 20, [1], 60, 80],
      [4, 30, [2], 120, 150],
      [1, 150, [2, 3], 150, 250],
      [0, 250, [1, 2, 3], 0, 250],
      [9, 100, [10], 900, 1000]
    ])('cuts CIP-30 page %i of %i UTxOs from the backend\'s pages %j', async (page, limit, pages, from, to) => {
      const all = serve(250);

      expect(await api.getUtxoPage(ADDRESS, page, limit)).toEqual(all.slice(from, to));
      expect(paths()).toEqual(backendPages(pages));
    });
  });

  it('shares a failed UTxO read with those in flight, not after', async () => {
    fetchMock
      .mockResolvedValueOnce(respond(502, { status_code: 502 }))
      .mockResolvedValue(respond(200, UTXOS));

    const failed = await Promise.allSettled([api.getUtxos(ADDRESS, 1, 100), api.getUtxos(ADDRESS, 1, 100)]);

    expect(failed.map(({ status }) => status)).toEqual(['rejected', 'rejected']);
    expect(await api.getUtxos(ADDRESS, 1, 100)).toEqual(UTXOS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reads the outputs of a transaction, none of one in no block yet, and throws for those not read', async () => {
    const txUtxos = { hash: TX_HASH, inputs: [], outputs: UTXOS };

    fetchMock
      .mockResolvedValueOnce(respond(200, txUtxos))
      .mockResolvedValueOnce(respond(404, NOT_FOUND))
      .mockResolvedValueOnce(respond(502, { status_code: 502 }))
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(respond(404, ROUTE_NOT_FOUND))
      .mockResolvedValueOnce(respond(200, { hash: TX_HASH }));

    expect(await api.getSpecificUtxo(TX_HASH)).toEqual(txUtxos);
    expect(await api.getSpecificUtxo(TX_HASH)).toBeUndefined();

    for (let i = 0; i < 4; i++) {
      await expect(api.getSpecificUtxo(TX_HASH)).rejects.toThrow();
    }

    expect(paths()).toEqual(Array(6).fill(`/txs/${TX_HASH}/utxos`));
  });

  it('checks the status of a submitted transaction a block after the submit', async () => {
    jest.useFakeTimers();
    retryMock.mockResolvedValue(true);

    const status = api.getStatusByTxHash(TX_HASH, 60_000);

    jest.advanceTimersByTime(19_999);
    await Promise.resolve();
    expect(retryMock).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(await status).toBe(true);
    expect(retryMock).toHaveBeenCalledWith(expect.any(Function), { retries: 2, delay: 30_000 });
  });
});
