// Copyright 2019-2022 @subwallet/extension-koni authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { ActiveCronAndSubscriptionMap, CronServiceType, MobileData, RequestCronAndSubscriptionAction, RequestInitCronAndSubscription, SubscriptionServiceType } from '@subwallet/extension-base/background/KoniTypes';
import { MessageTypes, RequestTypes, ResponseType } from '@subwallet/extension-base/background/types';
import { SWHandler } from '@subwallet/extension-base/koni/background/handlers/index';
import KoniState from '@subwallet/extension-base/koni/background/handlers/State';
import { SWStorage } from '@subwallet/extension-base/storage';
import { isSupportWindow, listMerge } from '@subwallet/extension-base/utils';
import { createPromiseHandler } from '@subwallet/extension-base/utils/promise';
import { DexieExportJsonStructure } from 'dexie-export-import';

export function isLocalStorageReset (): boolean {
  if (isSupportWindow && window?.localStorage) {
    return !window.localStorage.getItem('keyring:subwallet');
  } else {
    return false;
  }
}

// A failed read is not evidence of an empty database. Importing over a live
// database clears tables. Retry the read once, then let the host remount the page.
export async function isIndexedDBReset (): Promise<boolean> {
  for (let attempt = 0; ; attempt++) {
    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
      const count = await Promise.race([
        SWHandler.instance.state.dbService.stores.migration.table.count(),
        new Promise<never>((_resolve, reject) => {
          timeout = setTimeout(() => reject(new Error('Database check timed out')), 8000);
        })
      ]);

      return count < 1;
    } catch (error) {
      if (attempt > 0) {
        throw error;
      }
    } finally {
      clearTimeout(timeout);
    }
  }
}

export async function isWebRunnerDataReset (): Promise<boolean> {
  return isLocalStorageReset() || await isIndexedDBReset();
}

const swStorage = SWStorage.instance;

const DEFAULT_SERVICE_MAP = {
  subscription: {
    chainRegistry: true,
    balance: true,
    crowdloan: true,
    staking: true
  },
  cron: {
    price: true,
    nft: true,
    staking: true,
    history: true,
    recoverApi: true,
    checkApiStatus: true
  }
};

export default class Mobile {
  private state: KoniState;
  private restoreHandler = createPromiseHandler<void>();
  private lastRestoreData: { indexedDB?: DexieExportJsonStructure } = {};
  private restoreTargets?: { storage: boolean; indexedDB: boolean };

  constructor (state: KoniState) {
    this.state = state;

    // The handler is constructed lazily. Keep the last good DB for the backup
    // merge, without exporting the database on every healthy cold start.
    (async () => {
      if (!(await isIndexedDBReset())) {
        this.lastRestoreData.indexedDB = await state.dbService.getExportJson();
      }
    })().catch(console.error);
  }

  public ping (): string {
    return 'mobile:ping';
  }

  public initCronAndSubscription (
    { cron: { activeServices: activeCronServices, intervalMap: cronIntervalMap },
      subscription: { activeServices: activeSubscriptionServices } }: RequestInitCronAndSubscription): ActiveCronAndSubscriptionMap {
    console.log('initCronAndSubscription');

    return {
      subscription: {
        chainRegistry: true,
        balance: true,
        crowdloan: true,
        staking: true
      },
      cron: {
        price: true,
        nft: true,
        staking: true,
        history: true,
        recoverApi: true,
        checkApiStatus: true
      }
    };
  }

  public subscribeActiveCronAndSubscriptionServiceMap (id: string, port: chrome.runtime.Port): ActiveCronAndSubscriptionMap {
    return DEFAULT_SERVICE_MAP;
  }

  public startCronAndSubscriptionServices ({ cronServices, subscriptionServices }: RequestCronAndSubscriptionAction): void {
    console.log('startCronAndSubscriptionServices');
  }

  public stopCronAndSubscriptionServices ({ cronServices, subscriptionServices }: RequestCronAndSubscriptionAction): void {
    console.log('stopCronAndSubscriptionServices');
  }

  public restartCronAndSubscriptionServices ({ cronServices, subscriptionServices }: RequestCronAndSubscriptionAction): void {
    console.log('restartCronAndSubscriptionServices');
  }

  public startCronServices (services: CronServiceType[]): void {
    console.log('startCronServices');
  }

  public stopCronServices (services: CronServiceType[]): void {
    console.log('stopCronServices');
  }

  public restartCronServices (services: CronServiceType[]): void {
    console.log('restartCronServices');
  }

  public startSubscriptionServices (services: SubscriptionServiceType[]): void {
    console.log('startSubscriptionServices');
  }

  public stopSubscriptionServices (services: SubscriptionServiceType[]): void {
    console.log('stopSubscriptionServices');
  }

  public restartSubscriptionServices (services: SubscriptionServiceType[]): void {
    console.log('restartSubscriptionServices');
  }

  private async _getLocalStorageExportData (): Promise<string> {
    await swStorage.waitReady;
    const storage = await swStorage.copy();

    return Promise.resolve(JSON.stringify(storage));
  }

  private async _getDexieExportData (): Promise<string> {
    const indexedDB = await this.state.dbService.exportDB();

    if (await isIndexedDBReset() && this.lastRestoreData.indexedDB) {
      // Merge with latest restore DexieData
      const exportData = await this.state.dbService.getExportJson();
      const exportTables = exportData?.data.data;
      const existedData = this.lastRestoreData.indexedDB;
      const existedTableMap = Object.fromEntries(existedData.data.data.map((table) => [table.tableName, table]));

      if (exportTables?.length > 0) {
        exportTables.forEach(({ inbound, rows, tableName }) => {
          const latestTable = existedTableMap[tableName];

          // chain & asset & campaign
          if (tableName === 'chain' || tableName === 'asset' || tableName === 'campaign') {
            latestTable.rows = listMerge('slug', latestTable.rows, rows);

            // Todo: Campaign still doesn't work
          } else if (tableName === 'migrations') {
            latestTable.rows = listMerge('key', latestTable.rows, rows);
          } else if (tableName === 'transactions') {
            latestTable.rows = listMerge(['chain', 'address', 'extrinsicHash'], latestTable.rows, rows);
          }
        });
      }

      return JSON.stringify(existedData);
    }

    return indexedDB;
  }

  public async mobileBackup (): Promise<MobileData> {
    const storage = await this._getLocalStorageExportData();
    const indexedDB = await this._getDexieExportData();

    return {
      storage,
      indexedDB
    };
  }

  public async mobileRestore ({ indexedDB, storage }: Partial<MobileData>): Promise<void> {
    const targets = this.restoreTargets;

    if (!targets) {
      throw new Error('No pending restore');
    }

    this.restoreTargets = undefined;

    try {
      // Older hosts send both backups even when only one store was reset.
      if (targets.storage && storage) {
        const data = JSON.parse(storage) as Record<string, string>;
        const keyring = 'keyring:subwallet';

        if (!data || Array.isArray(data) || typeof data !== 'object' || Object.values(data).some((value) => typeof value !== 'string')) {
          throw new Error('Invalid storage backup');
        }

        // Only commit the marker after all accounts are persisted. A failed
        // write must leave the next page able to request the same backup.
        for (const [key, value] of Object.entries(data)) {
          if (key !== keyring) {
            await swStorage.setItem(key, value);
          }
        }

        if (data[keyring]) {
          await swStorage.setItem(keyring, data[keyring]);
        }
      }

      if (targets.indexedDB && indexedDB) {
        await this.restoreDatabase(indexedDB);
      }

      this.restoreHandler.resolve();
    } catch (error) {
      // Settle both the bootstrap barrier and the host RPC. Never echo a JSON
      // parse error containing wallet data across the bridge.
      const failure = new Error(error instanceof Error && error.name === 'QuotaExceededError'
        ? 'Storage quota exceeded'
        : 'Restore failed');

      this.restoreHandler.reject(failure);
      throw failure;
    }
  }

  // Accounts live in storage; the database holds what the runner can fetch again. A database
  // backup that cannot be read or imported must not keep the wallet closed, so the runner boots
  // on the database it has, as it did before restores were scoped.
  private async restoreDatabase (indexedDB: string): Promise<void> {
    let snapshot: DexieExportJsonStructure;

    try {
      snapshot = JSON.parse(indexedDB) as DexieExportJsonStructure;
    } catch {
      // The parse error is not logged: it can quote wallet data.
      console.warn('[Mobile] Database backup is unreadable, starting without it');

      return;
    }

    if (await this.state.dbService.importDB(indexedDB)) {
      this.lastRestoreData.indexedDB = snapshot;
    } else {
      console.warn('[Mobile] Database backup could not be imported, starting without it');
    }
  }

  public waitRestore (targets: { storage: boolean; indexedDB: boolean }): Promise<void> {
    this.restoreTargets = targets;

    return this.restoreHandler.promise;
  }

  // eslint-disable-next-line @typescript-eslint/require-await
  public async handle<TMessageType extends MessageTypes> (
    id: string,
    type: TMessageType,
    request: RequestTypes[TMessageType],
    port: chrome.runtime.Port): Promise<ResponseType<TMessageType>> {
    switch (type) {
      case 'mobile(ping)':
        return this.ping();
      case 'mobile(cronAndSubscription.init)':
        return this.initCronAndSubscription(request as RequestInitCronAndSubscription);
      case 'mobile(cronAndSubscription.activeService.subscribe)':
        return this.subscribeActiveCronAndSubscriptionServiceMap(id, port);
      case 'mobile(cronAndSubscription.start)':
        return this.startCronAndSubscriptionServices(request as RequestCronAndSubscriptionAction);
      case 'mobile(cronAndSubscription.stop)':
        return this.stopCronAndSubscriptionServices(request as RequestCronAndSubscriptionAction);
      case 'mobile(cronAndSubscription.restart)':
        return this.restartCronAndSubscriptionServices(request as RequestCronAndSubscriptionAction);
      case 'mobile(cron.start)':
        return this.startCronServices(request as CronServiceType[]);
      case 'mobile(cron.stop)':
        return this.stopCronServices(request as CronServiceType[]);
      case 'mobile(cron.restart)':
        return this.restartCronServices(request as CronServiceType[]);
      case 'mobile(subscription.start)':
        return this.startSubscriptionServices(request as SubscriptionServiceType[]);
      case 'mobile(subscription.stop)':
        return this.stopSubscriptionServices(request as SubscriptionServiceType[]);
      case 'mobile(subscription.restart)':
        return this.restartSubscriptionServices(request as SubscriptionServiceType[]);
      case 'mobile(storage.restore)':
        return this.mobileRestore(request as MobileData);
      case 'mobile(storage.backup)':
        return this.mobileBackup();
      default:
        throw new Error(`Unable to handle message of type ${type}`);
    }
  }
}
