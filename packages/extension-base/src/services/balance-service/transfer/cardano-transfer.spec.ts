// Copyright 2019-2022 @subwallet/extension-base
// SPDX-License-Identifier: Apache-2.0

import { getCardanoMaxTransferable } from './cardano-transfer';

const mockFetchUnsignedPayload = jest.fn<Promise<string>, [{ sender: string, receiver: string, unit: string, quantity: string }]>();

jest.mock('@subwallet/chain-list/types', () => ({ _AssetType: { NATIVE: 'NATIVE', CIP26: 'CIP26' } }));
jest.mock('@subwallet-monorepos/subwallet-services-sdk', () => ({
  __esModule: true,
  default: { cardanoApi: { fetchUnsignedPayload: (request: { sender: string, receiver: string, unit: string, quantity: string }) => mockFetchUnsignedPayload(request) } }
}));

// As the backend answers a transfer of the whole balance (issue 5126: an account of 19,315.367036 tADA, some beside tokens)
const WHOLE_BALANCE_SHORT = 'Error: Insufficient input in transaction: 2222087 lovelace missing (reason: payment, available: 19315367036, fee: 192077, change minimum: 2030010, max sendable: 19313144949)';

describe('getCardanoMaxTransferable', () => {
  let address = 0;
  // Each test its own address: what is read is kept per address and balance
  const nextAddress = () => `addr_test1q${++address}`;

  beforeEach(() => {
    mockFetchUnsignedPayload.mockReset();
    jest.useRealTimers();
  });

  it('asks the backend for a transfer of the whole balance to the address itself, and reads the most it can send', async () => {
    const from = nextAddress();

    mockFetchUnsignedPayload.mockRejectedValue(new Error(WHOLE_BALANCE_SHORT));

    await expect(getCardanoMaxTransferable(from, '19315367036')).resolves.toBe('19313144949');
    expect(mockFetchUnsignedPayload).toHaveBeenCalledWith({ sender: from, receiver: from, unit: 'lovelace', quantity: '19315367036' });
  });

  it('reads nothing from a backend that does not name it, or that cannot be asked', async () => {
    mockFetchUnsignedPayload.mockRejectedValueOnce(new Error('Error: txBuildResult error: JsValue("Insufficient input in transaction. shortage: {ada in inputs: 10000000, ada in outputs: 10000000, fee 165721 }")'));
    await expect(getCardanoMaxTransferable(nextAddress(), '10000000')).resolves.toBeUndefined();

    mockFetchUnsignedPayload.mockRejectedValueOnce(new Error('Failed to fetch'));
    await expect(getCardanoMaxTransferable(nextAddress(), '10000000')).resolves.toBeUndefined();

    mockFetchUnsignedPayload.mockResolvedValueOnce('84a4');
    await expect(getCardanoMaxTransferable(nextAddress(), '10000000')).resolves.toBeUndefined();
  });

  it('asks once for the same balance within 30 s, and again for another balance or after', async () => {
    jest.useFakeTimers();

    const from = nextAddress();

    mockFetchUnsignedPayload.mockRejectedValue(new Error(WHOLE_BALANCE_SHORT));

    await getCardanoMaxTransferable(from, '19315367036');
    await getCardanoMaxTransferable(from, '19315367036');
    expect(mockFetchUnsignedPayload).toHaveBeenCalledTimes(1);

    await getCardanoMaxTransferable(from, '19315000000');
    expect(mockFetchUnsignedPayload).toHaveBeenCalledTimes(2);

    jest.advanceTimersByTime(30_000);
    await getCardanoMaxTransferable(from, '19315367036');
    expect(mockFetchUnsignedPayload).toHaveBeenCalledTimes(3);
  });
});
