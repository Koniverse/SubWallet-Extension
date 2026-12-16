// Copyright 2019-2022 @subwallet/extension-base
// SPDX-License-Identifier: Apache-2.0

import BigN from 'bignumber.js';

// The words of the SubWallet backend's build-cardano-tx errors
const MIN_AMOUNT_PHRASE = 'less than the minimum UTXO value';
const INSUFFICIENT_INPUT_PHRASE = 'Insufficient input in transaction';

export interface CardanoTransferInfo {
  /** The amount asked, in the token's smallest unit */
  amount: string;
  isNativeTransfer: boolean;
  nativeSymbol: string;
  nativeDecimals: number;
  tokenSymbol: string;
}

/** What the backend names after 'Insufficient input in transaction' (from Mesh 2), in the token's smallest unit */
interface Shortfall {
  unit: string;
  reason?: string;
  available?: BigN;
  fee?: BigN;
  changeMinimum?: BigN;
  maxSendable?: BigN;
}

function readShortfall (message: string): Shortfall | undefined {
  const unit = new RegExp(`${INSUFFICIENT_INPUT_PHRASE}: \\d+ (\\S+) missing`).exec(message)?.[1];

  if (!unit) {
    return undefined;
  }

  const amountOf = (key: string) => {
    const found = new RegExp(`[(,] ${key}: (\\d+)`).exec(message)?.[1];

    return found ? new BigN(found) : undefined;
  };

  return {
    unit,
    reason: /\(reason: (\w+)/.exec(message)?.[1],
    available: amountOf('available'),
    fee: amountOf('fee'),
    changeMinimum: amountOf('change minimum'),
    maxSendable: amountOf('max sendable')
  };
}

/**
 * The most lovelace the sender can send, as the backend names it when an ADA transfer is short: all its ADA less the
 * fee, and less the ADA its tokens' change must hold. Undefined when the message does not name it (a backend before
 * Mesh 2, a token short, or nothing left to send).
 */
export function readMaxSendable (message: string): string | undefined {
  const shortfall = readShortfall(message);

  return shortfall?.unit === 'lovelace' && shortfall.maxSendable?.gt(0) ? shortfall.maxSendable.toFixed(0) : undefined;
}

/** In whole units, to two decimals: up for what must be paid or kept, down for what can be sent */
function about (value: BigN, decimals: number, rounding: 'up' | 'down'): string {
  return value.shiftedBy(-decimals).decimalPlaces(2, rounding === 'up' ? BigN.ROUND_UP : BigN.ROUND_DOWN).toString();
}

/**
 * Why a Cardano transfer could not be built, for the user, from the backend's error. The backend states the amount
 * left short and what the account holds; a backend that does not gets the words it always had.
 */
export function describeCardanoBuildError (message: string, info: CardanoTransferInfo): string {
  const { amount, isNativeTransfer, nativeDecimals, nativeSymbol, tokenSymbol } = info;

  if (message.includes(MIN_AMOUNT_PHRASE)) {
    const minimum = new RegExp(`${MIN_AMOUNT_PHRASE}\\D*(\\d+)`).exec(message)?.[1];

    // In lovelace, whatever the token: the ADA an output holds at least
    return `Amount too low. Increase your amount above ${minimum ? new BigN(minimum).shiftedBy(-nativeDecimals).toString() : 1} ${nativeSymbol} and try again`;
  }

  if (message.includes(INSUFFICIENT_INPUT_PHRASE)) {
    const shortfall = readShortfall(message);

    if (shortfall && shortfall.unit !== 'lovelace') {
      return `Insufficient ${tokenSymbol} balance to perform transaction. Top up ${tokenSymbol} and try again`;
    }

    if (isNativeTransfer && shortfall?.available && shortfall.fee) {
      const { available, changeMinimum, fee, maxSendable, reason } = shortfall;
      const upTo = maxSendable?.gt(0) ? ` You can send up to about ${about(maxSendable, nativeDecimals, 'down')} ${nativeSymbol}` : '';

      if (reason === 'change' && changeMinimum) {
        return `Not enough ${nativeSymbol} left: at least about ${about(changeMinimum, nativeDecimals, 'up')} ${nativeSymbol} must stay in your account after the network fee.${upTo}`;
      }

      if (reason === 'payment' && new BigN(amount).lte(available)) {
        return `Not enough ${nativeSymbol} to also pay the network fee of about ${about(fee, nativeDecimals, 'up')} ${nativeSymbol}.${upTo}`;
      }
    }

    return `Insufficient ${nativeSymbol} balance to perform transaction. Top up ${nativeSymbol} and try again`;
  }

  return 'Unable to perform this transaction at the moment. Try again later';
}
