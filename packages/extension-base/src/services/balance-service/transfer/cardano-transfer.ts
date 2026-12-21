// Copyright 2019-2022 @subwallet/extension-base
// SPDX-License-Identifier: Apache-2.0

import * as csl from '@emurgo/cardano-serialization-lib-nodejs';
import { _AssetType, _ChainAsset } from '@subwallet/chain-list/types';
import { ErrorValidation } from '@subwallet/extension-base/background/KoniTypes';
import { CardanoTxJson, CardanoTxOutput } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/types';
import { CardanoAssetMetadata, getAdaBelongUtxo, getCardanoTxFee, splitCardanoId } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/utils';
import { describeCardanoBuildError, readMaxSendable } from '@subwallet/extension-base/services/balance-service/transfer/cardano-build-error';
import { _CardanoApi } from '@subwallet/extension-base/services/chain-service/types';
import subwalletApiSdk from '@subwallet-monorepos/subwallet-services-sdk';

export interface CardanoTransactionConfigProps {
  tokenInfo: _ChainAsset;
  nativeTokenInfo: _ChainAsset;
  from: string,
  to: string,
  networkKey: string,
  value: string,
  transferAll: boolean,
  cardanoTtlOffset: number,
  cardanoApi: _CardanoApi
}

export interface CardanoTransactionConfig {
  from: string,
  to: string,
  networkKey: string,
  value: string,
  transferAll: boolean,
  cardanoTtlOffset: number,
  estimateCardanoFee: string,
  cardanoPayload: string, // hex unsigned tx
  errors?: ErrorValidation[]
}

export async function createCardanoTransaction (params: CardanoTransactionConfigProps): Promise<[CardanoTransactionConfig | null, string]> {
  const { cardanoTtlOffset, from, networkKey, to, tokenInfo, transferAll, value } = params;

  const cardanoId = tokenInfo.metadata?.cardanoId;
  const isNativeTransfer = tokenInfo.assetType === _AssetType.NATIVE;
  const isSelfTransfer = from === to;

  if (!cardanoId) {
    throw new Error('Missing token policy id metadata');
  }

  let payload: string;

  try {
    payload = await subwalletApiSdk.cardanoApi.fetchUnsignedPayload({
      sender: from,
      receiver: to,
      unit: cardanoId,
      quantity: value
    });
  } catch (error) {
    const errorMessage = (error as Error).message;

    console.error(`Transaction is not built successfully: ${errorMessage}`);
    throw new Error(describeCardanoBuildError(errorMessage, {
      amount: value,
      isNativeTransfer,
      nativeSymbol: params.nativeTokenInfo.symbol,
      nativeDecimals: params.nativeTokenInfo.decimals || 0,
      tokenSymbol: tokenInfo.symbol
    }));
  }

  if (!payload) {
    throw new Error('Build cardano payload failed!');
  }

  console.log('Build cardano payload successfully!', payload);

  validatePayload(payload, params);

  const fee = getCardanoTxFee(payload);
  const adaBelongToCnaUtxo = isNativeTransfer || isSelfTransfer ? BigInt(0) : getAdaBelongUtxo(payload, to);

  const tx: CardanoTransactionConfig = {
    from,
    to,
    networkKey,
    value,
    transferAll,
    cardanoTtlOffset,
    estimateCardanoFee: (fee + adaBelongToCnaUtxo).toString(),
    cardanoPayload: payload
  };

  return [tx, value];
}

// How long the most an address can send is kept for its balance: the send screen asks it again at every keystroke
const MAX_TRANSFERABLE_KEPT_MS = 30_000;
const maxTransferableReads = new Map<string, { at: number, read: Promise<string | undefined> }>();

async function readCardanoMaxTransferable (address: string, balance: string): Promise<string | undefined> {
  try {
    await subwalletApiSdk.cardanoApi.fetchUnsignedPayload({ sender: address, receiver: address, unit: 'lovelace', quantity: balance });
  } catch (error) {
    return readMaxSendable(error instanceof Error ? error.message : String(error));
  }

  // The whole balance cannot also pay a fee: a backend that builds it does not say what can be sent
  return undefined;
}

/**
 * The most lovelace `address` can send, as the backend reckons it over all its UTxOs: the balance less the fee of a
 * transfer spending them all, and less the ADA its tokens' change must hold. The backend is asked to build a transfer
 * of the whole balance, and refuses it naming that amount. Undefined when it does not name it (a backend before
 * Mesh 2) or cannot be asked: the balance less an estimated fee is then all there is.
 */
export function getCardanoMaxTransferable (address: string, balance: string): Promise<string | undefined> {
  const now = Date.now();

  for (const [key, { at }] of maxTransferableReads) {
    if (now - at >= MAX_TRANSFERABLE_KEPT_MS) {
      maxTransferableReads.delete(key);
    }
  }

  const key = `${address}|${balance}`;
  let kept = maxTransferableReads.get(key);

  if (!kept) {
    kept = { at: now, read: readCardanoMaxTransferable(address, balance) };
    maxTransferableReads.set(key, kept);
  }

  return kept.read;
}

function validatePayload (payload: string, params: CardanoTransactionConfigProps) {
  const txInfo = JSON.parse(csl.Transaction.from_hex(payload).to_json()) as CardanoTxJson;
  const outputs = txInfo.body.outputs;
  const cardanoId = params.tokenInfo.metadata?.cardanoId;
  const assetType = params.tokenInfo.assetType;
  const isSendSameAddress = params.from === params.to;

  if (!cardanoId) {
    throw new Error('Missing cardano id metadata');
  }

  const cardanoAssetMetadata = splitCardanoId(cardanoId);

  if (isSendSameAddress) {
    validateAllOutputsBelongToAddress(params.from, outputs);
    validateExistOutputWithAmountSend(params.value, outputs, assetType, cardanoAssetMetadata);
  } else {
    const [outputsBelongToReceiver, outputsNotBelongToReceiver] = [
      outputs.filter((output) => output.address === params.to),
      outputs.filter((output) => output.address !== params.to)
    ];

    validateReceiverOutputsWithAmountSend(params.value, outputsBelongToReceiver, assetType, cardanoAssetMetadata);
    validateAllOutputsBelongToAddress(params.from, outputsNotBelongToReceiver);
  }
}

function validateAllOutputsBelongToAddress (address: string, outputs: CardanoTxOutput[]) {
  const found = outputs.find((output) => output.address !== address);

  if (found) {
    throw new Error('Transaction has invalid address information');
  }
}

function validateExistOutputWithAmountSend (amount: string, outputs: CardanoTxOutput[], assetType: _AssetType, cardanoAssetMetadata: CardanoAssetMetadata) {
  if (assetType === _AssetType.NATIVE) {
    const found = outputs.find((output) => output.amount.coin === amount);

    if (found) {
      return;
    }

    throw new Error('Transaction has invalid transfer amount information');
  }

  if (assetType === _AssetType.CIP26) {
    const found = outputs.find((output) => amount === output.amount.multiasset[cardanoAssetMetadata.policyId]?.[cardanoAssetMetadata.nameHex]);

    if (found) {
      return;
    }

    throw new Error('Transaction has invalid transfer amount information');
  }

  throw new Error('Invalid asset type!');
}

function validateReceiverOutputsWithAmountSend (amount: string, outputs: CardanoTxOutput[], assetType: _AssetType, cardanoAssetMetadata: CardanoAssetMetadata) {
  if (outputs.length !== 1) {
    throw new Error('Transaction has invalid transfer amount information');
  }

  const receiverOutput = outputs[0];

  if (assetType === _AssetType.NATIVE) {
    if (receiverOutput.amount.coin === amount) {
      return;
    }

    throw new Error('Transaction has invalid transfer amount information');
  }

  if (assetType === _AssetType.CIP26) {
    if (receiverOutput.amount.multiasset[cardanoAssetMetadata.policyId][cardanoAssetMetadata.nameHex] === amount) {
      return;
    }

    throw new Error('Transaction has invalid transfer amount information');
  }

  throw new Error('Invalid asset type!');
}
