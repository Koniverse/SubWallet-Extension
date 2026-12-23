// Copyright 2019-2022 @subwallet/extension-base authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { SWHandler } from '@subwallet/extension-base/koni/background/handlers';
import { SWStorage } from '@subwallet/extension-base/storage';
import Dexie from 'dexie';

import Mobile, { isIndexedDBReset } from './Mobile';

jest.mock('@subwallet/extension-base/koni/background/handlers', () => ({
  SWHandler: {
    instance: {
      state: {
        dbService: {
          getExportJson: jest.fn().mockResolvedValue({}),
          importDB: jest.fn(),
          stores: { migration: { table: { count: jest.fn() } } }
        }
      }
    }
  }
}));
jest.mock('@subwallet/extension-base/storage', () => ({ SWStorage: { instance: { setItem: jest.fn() } } }));
jest.mock('@subwallet/extension-base/utils', () => ({ isSupportWindow: false }));

const { state } = SWHandler.instance;
const count = jest.mocked(state.dbService.stores.migration.table.count);
const write = jest.mocked(SWStorage.instance.setItem);
const importDB = jest.mocked(state.dbService.importDB);
const storage = JSON.stringify({ 'keyring:subwallet': 'marker', 'account:one': 'record' });

beforeEach(() => {
  jest.clearAllMocks();
  count.mockResolvedValue(1);
  importDB.mockResolvedValue(true);
});

afterEach(() => {
  jest.useRealTimers();
});

describe('mobile startup', () => {
  it('retries a hung probe without declaring a live database empty', async () => {
    jest.useFakeTimers();
    count.mockImplementationOnce(() => new Dexie.Promise<never>(() => undefined));
    const pending = isIndexedDBReset();

    jest.advanceTimersByTime(8000);
    await expect(pending).resolves.toBe(false);
    expect(count).toHaveBeenCalledTimes(2);
  });

  it('distinguishes read failures from an empty database', async () => {
    count.mockRejectedValue(new Error('read failed'));
    await expect(isIndexedDBReset()).rejects.toThrow('read failed');
    expect(count).toHaveBeenCalledTimes(2);
    count.mockResolvedValue(0);
    await expect(isIndexedDBReset()).resolves.toBe(true);
  });

  it('does not replay a stale wallet when only the database needs restoring', async () => {
    const mobile = new Mobile(state);
    const ready = mobile.waitRestore({ storage: false, indexedDB: true });

    await mobile.mobileRestore({ storage, indexedDB: '{}' });
    await ready;
    expect(write).not.toHaveBeenCalled();
    expect(importDB).toHaveBeenCalledWith('{}');
  });

  it('writes the marker last and leaves the existing database untouched', async () => {
    const mobile = new Mobile(state);
    const ready = mobile.waitRestore({ storage: true, indexedDB: false });

    await mobile.mobileRestore({ storage, indexedDB: 'broken' });
    await ready;
    expect(write.mock.calls).toEqual([['account:one', 'record'], ['keyring:subwallet', 'marker']]);
    expect(importDB).not.toHaveBeenCalled();
    await expect(mobile.mobileRestore({ storage })).rejects.toThrow('No pending restore');
  });

  it.each(['parse', 'write'])('rejects both startup and the RPC when the wallet backup fails to %s', async (failure) => {
    const mobile = new Mobile(state);
    const ready = mobile.waitRestore({ storage: true, indexedDB: true });

    if (failure === 'write') {
      write.mockRejectedValueOnce(new Error('full'));
    }

    const rpc = mobile.mobileRestore({ storage: failure === 'parse' ? '{' : storage, indexedDB: '{}' });

    await Promise.all([expect(ready).rejects.toThrow('Restore failed'), expect(rpc).rejects.toThrow('Restore failed')]);
    expect(write).not.toHaveBeenCalledWith('keyring:subwallet', 'marker');
    expect(importDB).not.toHaveBeenCalled();
  });

  it('reports a full device without quoting the error', async () => {
    const mobile = new Mobile(state);
    const ready = mobile.waitRestore({ storage: true, indexedDB: false });
    const quota = Object.assign(new Error('wallet data in the message'), { name: 'QuotaExceededError' });

    write.mockRejectedValueOnce(quota);
    const rpc = mobile.mobileRestore({ storage });

    await Promise.all([expect(ready).rejects.toThrow('Storage quota exceeded'), expect(rpc).rejects.toThrow('Storage quota exceeded')]);
  });

  it.each([
    ['cannot be imported', '{}'],
    ['is unreadable', '{']
  ])('still opens the wallet when the database backup %s', async (_case, indexedDB) => {
    importDB.mockResolvedValue(false);
    const mobile = new Mobile(state);
    const ready = mobile.waitRestore({ storage: true, indexedDB: true });

    await mobile.mobileRestore({ storage, indexedDB });
    await ready;
    expect(write).toHaveBeenLastCalledWith('keyring:subwallet', 'marker');
    expect(importDB).toHaveBeenCalledTimes(indexedDB === '{}' ? 1 : 0);
  });
});
