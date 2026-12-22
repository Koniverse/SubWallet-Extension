// Copyright 2019-2022 @subwallet/web-runner authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { SWHandler } from '@subwallet/extension-base/koni/background/handlers';
import { isIndexedDBReset, isLocalStorageReset } from '@subwallet/extension-base/koni/background/handlers/Mobile';

import { responseMessage } from './messageHandle';

export async function checkRestore (): Promise<void> {
  try {
    const targets = { storage: isLocalStorageReset(), indexedDB: await isIndexedDBReset() };

    if (targets.storage || targets.indexedDB) {
      const restored = SWHandler.instance.mobileHandler.waitRestore(targets);

      responseMessage({ id: '0', response: { status: 'require_restore', targets } });
      await restored;
    }
  } catch (error) {
    responseMessage({ id: '0', response: { status: 'restore_failed' } });
    throw error;
  }
}
