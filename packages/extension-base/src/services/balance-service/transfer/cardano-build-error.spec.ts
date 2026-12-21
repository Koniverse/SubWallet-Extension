// Copyright 2019-2022 @subwallet/extension-base
// SPDX-License-Identifier: Apache-2.0

import { CardanoTransferInfo, describeCardanoBuildError, readMaxSendable } from './cardano-build-error';

const ada = (amount: string): CardanoTransferInfo => ({ amount, isNativeTransfer: true, nativeSymbol: 'tADA', nativeDecimals: 6, tokenSymbol: 'tADA' });
const token: CardanoTransferInfo = { amount: '40', isNativeTransfer: false, nativeSymbol: 'tADA', nativeDecimals: 6, tokenSymbol: 'TKN' };

// As the backend answers them, wrapped by it in 'Error: ' (issue 5126: an account of 19,315.367036 tADA, some beside tokens)
const BELOW_MINIMUM = 'Error: Value 200000 less than the minimum UTXO value 969750';
const CHANGE_SHORT = 'Error: Insufficient input in transaction: 855051 lovelace missing (reason: change, available: 19315367036, fee: 192077, change minimum: 2030010, max sendable: 19313144949)';
const FEE_SHORT = 'Error: Insufficient input in transaction: 2222087 lovelace missing (reason: payment, available: 19315367036, fee: 192077, change minimum: 2030010, max sendable: 19313144949)';

describe('describeCardanoBuildError', () => {
  it('names the least an output holds, in ADA whatever the token', () => {
    expect(describeCardanoBuildError(BELOW_MINIMUM, ada('200000'))).toBe('Amount too low. Increase your amount above 0.96975 tADA and try again');
    expect(describeCardanoBuildError(BELOW_MINIMUM, token)).toBe('Amount too low. Increase your amount above 0.96975 tADA and try again');
  });

  it('says what must stay after the fee when only the change is short, and the most the account can send', () => {
    expect(describeCardanoBuildError(CHANGE_SHORT, ada('19314000000')))
      .toBe('Not enough tADA left: at least about 2.04 tADA must stay in your account after the network fee. You can send up to about 19313.14 tADA');
  });

  it('says the fee cannot be paid when the amount itself is there', () => {
    expect(describeCardanoBuildError(FEE_SHORT, ada('19315367036')))
      .toBe('Not enough tADA to also pay the network fee of about 0.2 tADA. You can send up to about 19313.14 tADA');
  });

  it('says the balance is short when the amount itself is not there', () => {
    expect(describeCardanoBuildError(FEE_SHORT, ada('30000000000'))).toBe('Insufficient tADA balance to perform transaction. Top up tADA and try again');
  });

  it('names the token short, and asks for ADA when a token transfer lacks ADA', () => {
    expect(describeCardanoBuildError(`Error: Insufficient input in transaction: 5 ${'a'.repeat(56)}4142 missing (reason: payment, available: 35)`, token))
      .toBe('Insufficient TKN balance to perform transaction. Top up TKN and try again');
    expect(describeCardanoBuildError(FEE_SHORT, token)).toBe('Insufficient tADA balance to perform transaction. Top up tADA and try again');
  });

  it('says the balance is short for an account without UTxOs', () => {
    expect(describeCardanoBuildError('Error: Insufficient input in transaction: 1169750 lovelace missing (reason: noUtxos, available: 0)', ada('1000000')))
      .toBe('Insufficient tADA balance to perform transaction. Top up tADA and try again');
  });

  it('reads a backend of Mesh 1.8 as before', () => {
    expect(describeCardanoBuildError('Error: txBuildResult error: JsValue("Value 200000 less than the minimum UTXO value 969750")', ada('200000')))
      .toBe('Amount too low. Increase your amount above 0.96975 tADA and try again');
    expect(describeCardanoBuildError('Error: txBuildResult error: JsValue("Insufficient input in transaction. shortage: {ada in inputs: 10000000, ada in outputs: 10000000, fee 165721 }")', ada('10000000')))
      .toBe('Insufficient tADA balance to perform transaction. Top up tADA and try again');
  });

  it('asks to try again later for anything else', () => {
    expect(describeCardanoBuildError('The Cardano data provider is unavailable. Try again later.', ada('1000000')))
      .toBe('Unable to perform this transaction at the moment. Try again later');
  });
});

describe('readMaxSendable', () => {
  it('reads the most the account can send from an ADA shortfall', () => {
    expect(readMaxSendable(FEE_SHORT)).toBe('19313144949');
    expect(readMaxSendable(CHANGE_SHORT)).toBe('19313144949');
  });

  it('reads nothing where the backend does not name it', () => {
    expect(readMaxSendable(BELOW_MINIMUM)).toBeUndefined();
    expect(readMaxSendable('Error: Insufficient input in transaction: 1169750 lovelace missing (reason: noUtxos, available: 0)')).toBeUndefined();
    expect(readMaxSendable(`Error: Insufficient input in transaction: 5 ${'a'.repeat(56)}4142 missing (reason: payment, available: 35)`)).toBeUndefined();
    expect(readMaxSendable('Error: txBuildResult error: JsValue("Insufficient input in transaction. shortage: {ada in inputs: 10000000, ada in outputs: 10000000, fee 165721 }")')).toBeUndefined();
  });
});
