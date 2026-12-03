// Copyright 2019-2022 @subwallet/extension-koni authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { Common } from '@ethereumjs/common';
import { LegacyTransaction } from '@ethereumjs/tx';
import { COMMON_CHAIN_SLUGS } from '@subwallet/chain-list';
import { _AssetRef, _AssetType, _ChainAsset, _ChainInfo, _MultiChainAsset } from '@subwallet/chain-list/types';
import { TransactionError } from '@subwallet/extension-base/background/errors/TransactionError';
import { withErrorLog } from '@subwallet/extension-base/background/handlers/helpers';
import { createSubscription } from '@subwallet/extension-base/background/handlers/subscriptions';
import { AccountExternalError, AccountMultisigError, AddressBookInfo, AmountData, AmountDataWithId, AssetSetting, AssetSettingUpdateReq, BondingOptionParams, BrowserConfirmationType, CampaignBanner, CampaignData, CampaignDataType, ChainType, CronReloadRequest, CrowdloanJson, ExternalRequestPromiseStatus, ExtrinsicType, FeeData, HistoryTokenPriceJSON, KeyringState, MantaPayEnableMessage, MantaPayEnableParams, MantaPayEnableResponse, MantaPaySyncState, NftCollection, NftDetailRequest, NftFullListRequest, NftItem, NftJson, NftTransactionRequest, NftTransactionResponse, PasskeyUnlockContext, PriceJson, RequestAccountCreateExternalV2, RequestAccountCreateHardwareMultiple, RequestAccountCreateHardwareV2, RequestAccountCreateMultisig, RequestAccountCreateWithSecretKey, RequestAccountExportPrivateKey, RequestAddInjectedAccounts, RequestApproveConnectWalletSession, RequestApproveWalletConnectNotSupport, RequestAuthorization, RequestAuthorizationBlock, RequestAuthorizationPerAccount, RequestAuthorizationPerSite, RequestAuthorizeApproveV2, RequestAvailableBalanceByType, RequestBondingSubmit, RequestCameraSettings, RequestCampaignBannerComplete, RequestChangeEnableChainPatrol, RequestChangeLanguage, RequestChangeMasterPassword, RequestChangePriceCurrency, RequestChangeShowBalance, RequestChangeShowZeroBalance, RequestChangeTimeAutoLock, RequestConfirmationComplete, RequestConfirmationCompleteBitcoin, RequestConfirmationCompleteCardano, RequestConfirmationCompleteTon, RequestConnectWalletConnect, RequestCrowdloanContributions, RequestDeleteContactAccount, RequestDisconnectWalletConnectSession, RequestEditContactAccount, RequestFindRawMetadata, RequestForgetSite, RequestFreeBalance, RequestGetHistoryTokenPriceData, RequestGetTransaction, RequestKeyringExportMnemonic, RequestMigratePassword, RequestMigrateSoloAccount, RequestMigrateUnifiedAndFetchEligibleSoloAccounts, RequestParseEvmContractInput, RequestParseTransactionSubstrate, RequestPasskeyUnlockAuthenticate, RequestPasskeyUnlockEnroll, RequestPassPhishingPage, RequestPingSession, RequestQrParseRLP, RequestQrSignEvm, RequestQrSignSubstrate, RequestRejectConnectWalletSession, RequestRejectExternalRequest, RequestRejectWalletConnectNotSupport, RequestRemoveInjectedAccounts, RequestResetWallet, RequestResolveExternalRequest, RequestSaveAppConfig, RequestSaveBrowserConfig, RequestSaveMigrationAcknowledgedStatus, RequestSaveOSConfig, RequestSaveRecentAccount, RequestSaveSubscanApiKey, RequestSaveUnifiedAccountMigrationInProgress, RequestSettingsType, RequestSigningApprovePasswordV2, RequestStakePoolingBonding, RequestStakePoolingUnbonding, RequestSubscribeHistory, RequestSwitchCurrentNetworkAuthorization, RequestTuringCancelStakeCompound, RequestTuringStakeCompound, RequestUnbondingSubmit, RequestUnlockKeyring, RequestUnlockType, ResolveAddressToDomainRequest, ResolveDomainRequest, ResponseAccountCreateWithSecretKey, ResponseAccountExportPrivateKey, ResponseChangeMasterPassword, ResponseFindRawMetadata, ResponseKeyringExportMnemonic, ResponseMigratePassword, ResponseMigrateSoloAccount, ResponseMigrateUnifiedAndFetchEligibleSoloAccounts, ResponseNftImport, ResponseParseEvmContractInput, ResponseParseTransactionSubstrate, ResponsePasskeyUnlockAuthenticate, ResponseQrParseRLP, ResponseQrSignEvm, ResponseQrSignSubstrate, ResponseRejectExternalRequest, ResponseResetWallet, ResponseResolveExternalRequest, ResponseSubscribeCurrentTokenPrice, ResponseSubscribeHistory, ResponseUnlockKeyring, ShowCampaignPopupRequest, StakingJson, StakingRewardJson, StakingType, ThemeNames, TokenPriorityDetails, TransactionHistoryItem, TransactionResponse, UiSettings, ValidateNetworkRequest, ValidateNetworkResponse, ValidatorInfo } from '@subwallet/extension-base/background/KoniTypes';
import RequestExtrinsicSign from '@subwallet/extension-base/background/RequestExtrinsicSign';
import { AccountAuthType, AuthorizeRequest, MessageTypes, MetadataRequest, RequestAccountExport, RequestAuthorizeCancel, RequestAuthorizeReject, RequestCurrentAccountAddress, RequestMetadataApprove, RequestMetadataReject, RequestSigningApproveSignature, RequestSigningCancel, RequestTypes, ResponseAccountExport, ResponseAuthorizeList, ResponseType, SigningRequest, WindowOpenParams } from '@subwallet/extension-base/background/types';
import { TransactionWarning } from '@subwallet/extension-base/background/warnings/TransactionWarning';
import { _SUPPORT_TOKEN_PAY_FEE_GROUP, ALL_ACCOUNT_KEY, BTC_DUST_AMOUNT, LATEST_SESSION } from '@subwallet/extension-base/constants';
import { additionalValidateTransferForRecipient, validateTransferRequest, validateXcmMinAmountToMythos, validateXcmTransferRequest } from '@subwallet/extension-base/core/logic-validation/transfer';
import { FrameSystemAccountInfo } from '@subwallet/extension-base/core/substrate/types';
import { _isSnowBridgeXcm } from '@subwallet/extension-base/core/substrate/xcm-parser';
import { ActionType } from '@subwallet/extension-base/core/types';
import { _isSufficientToken } from '@subwallet/extension-base/core/utils';
import { ALLOWED_PATH } from '@subwallet/extension-base/defaults';
import { getERC20SpendingApprovalTx } from '@subwallet/extension-base/koni/api/contract-handler/evm/web3';
import { _ERC721_ABI } from '@subwallet/extension-base/koni/api/contract-handler/utils';
import { resolveAzeroAddressToDomain, resolveAzeroDomainToAddress } from '@subwallet/extension-base/koni/api/dotsama/domain';
import { parseSubstrateTransaction } from '@subwallet/extension-base/koni/api/dotsama/parseTransaction';
import { UNSUPPORTED_TRANSFER_EVM_CHAIN_NAME } from '@subwallet/extension-base/koni/api/nft/config';
import { getNftTransferExtrinsic, isRecipientSelf } from '@subwallet/extension-base/koni/api/nft/transfer';
import { getBondingExtrinsic, getCancelWithdrawalExtrinsic, getClaimRewardExtrinsic, getNominationPoolsInfo, getUnbondingExtrinsic, getValidatorsInfo, validateBondingCondition, validateUnbondingCondition } from '@subwallet/extension-base/koni/api/staking/bonding';
import { getTuringCancelCompoundingExtrinsic, getTuringCompoundExtrinsic } from '@subwallet/extension-base/koni/api/staking/bonding/paraChain';
import { getPoolingBondingExtrinsic, getPoolingUnbondingExtrinsic, validatePoolBondingCondition, validateRelayUnbondingCondition } from '@subwallet/extension-base/koni/api/staking/bonding/relayChain';
import { YIELD_EXTRINSIC_TYPES } from '@subwallet/extension-base/koni/api/yield/helper/utils';
import KoniState from '@subwallet/extension-base/koni/background/handlers/State';
import { RequestOptimalTransferProcess } from '@subwallet/extension-base/services/balance-service/helpers/process';
import { DEFAULT_CARDANO_TTL_OFFSET } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/cardano/consts';
import { isBounceableAddress } from '@subwallet/extension-base/services/balance-service/helpers/subscribe/ton/utils';
import { getAlphaTransferCheck, validateAlphaTransfer } from '@subwallet/extension-base/services/balance-service/transfer/alpha';
import { createBitcoinTransaction } from '@subwallet/extension-base/services/balance-service/transfer/bitcoin-transfer';
import { createCardanoTransaction } from '@subwallet/extension-base/services/balance-service/transfer/cardano-transfer';
import { getERC20TransactionObject, getERC721Transaction, getEVMTransactionObject, getPSP34TransferExtrinsic } from '@subwallet/extension-base/services/balance-service/transfer/smart-contract';
import { createSubstrateExtrinsic } from '@subwallet/extension-base/services/balance-service/transfer/token';
import { createTonTransaction } from '@subwallet/extension-base/services/balance-service/transfer/ton-transfer';
import { createAcrossBridgeExtrinsic, createAvailBridgeExtrinsicFromAvail, createAvailBridgeTxFromEth, createBittensorToSubtensorEvmExtrinsic, createPolygonBridgeExtrinsic, createSnowBridgeExtrinsic, createSubtensorEvmToBittensorExtrinsic, CreateXcmExtrinsicProps, createXcmExtrinsicV2, dryRunXcmExtrinsicV2, FunctionCreateXcmExtrinsic } from '@subwallet/extension-base/services/balance-service/transfer/xcm';
import { _isAcrossChainBridge, AcrossQuote, getAcrossQuote } from '@subwallet/extension-base/services/balance-service/transfer/xcm/acrossBridge';
import { getClaimTxOnAvail, getClaimTxOnEthereum, isAvailChainBridge } from '@subwallet/extension-base/services/balance-service/transfer/xcm/availBridge';
import { _isBittensorToSubtensorBridge, _isSubtensorToBittensorBridge } from '@subwallet/extension-base/services/balance-service/transfer/xcm/bittensorBridge/nativeTokenBridge';
import { _isPolygonChainBridge, getClaimPolygonBridge, isClaimedPolygonBridge } from '@subwallet/extension-base/services/balance-service/transfer/xcm/polygonBridge';
import { _isPosChainBridge, getClaimPosBridge } from '@subwallet/extension-base/services/balance-service/transfer/xcm/posBridge';
import { estimateXcmFee, isXcmCurrencySupported } from '@subwallet/extension-base/services/balance-service/transfer/xcm/utils';
import { _DEFAULT_MANTA_ZK_CHAIN, _MANTA_ZK_CHAIN_GROUP, _TRANSFER_CHAIN_GROUP, _ZK_ASSET_PREFIX } from '@subwallet/extension-base/services/chain-service/constants';
import { _ChainApiStatus, _ChainConnectionStatus, _ChainState, _NetworkUpsertParams, _ValidateCustomAssetRequest, _ValidateCustomAssetResponse, EnableChainParams, EnableMultiChainParams } from '@subwallet/extension-base/services/chain-service/types';
import { _getAssetDecimals, _getAssetSymbol, _getChainNativeTokenBasicInfo, _getContractAddressOfToken, _getEvmChainId, _isAssetSmartContractNft, _isChainBitcoinCompatible, _isChainCompatibleLedgerEvm, _isChainEnabled, _isChainEvmCompatible, _isChainSubstrateCompatible, _isCustomAsset, _isLocalToken, _isMantaZkAsset, _isNativeToken, _isNativeTokenBySlug, _isPureEvmChain, _isTokenEvmSmartContract, _isTokenTransferredByBitcoin, _isTokenTransferredByCardano, _isTokenTransferredByEvm, _isTokenTransferredByTon } from '@subwallet/extension-base/services/chain-service/utils';
import { TokenHasBalanceInfo, TokenPayFeeInfo } from '@subwallet/extension-base/services/fee-service/interfaces';
import { calculateToAmountByReservePool } from '@subwallet/extension-base/services/fee-service/utils';
import { batchExtrinsicSetFeeHydration, getAssetHubTokensCanPayFee, getHydrationTokensCanPayFee } from '@subwallet/extension-base/services/fee-service/utils/tokenPayFee';
import { ClaimPolygonBridgeNotificationMetadata, NotificationSetup } from '@subwallet/extension-base/services/inapp-notification-service/interfaces';
import { enrollPasskeyUnlock, getPasskeyUnlockContext, isValidUnlockSecret, recoverPasskeyUnlockPassword, removePasskeyUnlock, rotatePasskeyUnlockSecret } from '@subwallet/extension-base/services/keyring-service/passkeyUnlock';
import { AppBannerData, AppConfirmationData, AppPopupData } from '@subwallet/extension-base/services/mkt-campaign-service/types';
import { RequestGetPendingTxs } from '@subwallet/extension-base/services/multisig-service';
import { calcDepositAmount, createInitMultisigExtrinsic, decodeCallData, DEFAULT_MAX_WEIGHT } from '@subwallet/extension-base/services/multisig-service/utils';
import { GovVoteRequest, RemoveVoteRequest, UnlockVoteRequest } from '@subwallet/extension-base/services/open-gov/interface';
import { EXTENSION_REQUEST_URL } from '@subwallet/extension-base/services/request-service/constants';
import { isActionPopupSender, reopenActionPopup } from '@subwallet/extension-base/services/request-service/handler/PopupHandler';
import { AuthUrls } from '@subwallet/extension-base/services/request-service/types';
import { DEFAULT_AUTO_LOCK_TIME } from '@subwallet/extension-base/services/setting-service/constants';
import { createInitSubstrateProxyExtrinsic } from '@subwallet/extension-base/services/substrate-proxy-service';
import { SubstrateTransactionWrappingStatus, SWDutchTransaction, SWPermitTransaction, SWTransaction, SWTransactionBase, SWTransactionInput, SWTransactionResponse, SWTransactionResult, TransactionEmitter, TransactionEventResponse } from '@subwallet/extension-base/services/transaction-service/types';
import { isProposalExpired, isSupportWalletConnectChain, isSupportWalletConnectNamespace } from '@subwallet/extension-base/services/wallet-connect-service/helpers';
import { ResultApproveWalletConnectSession, WalletConnectNotSupportRequest, WalletConnectSessionRequest } from '@subwallet/extension-base/services/wallet-connect-service/types';
import { SWStorage } from '@subwallet/extension-base/storage';
import { AccountsStore } from '@subwallet/extension-base/stores';
import { AccountChainType, AccountJson, AccountProxyMap, AccountSignMode, AccountsWithCurrentAddress, BalanceJson, BalanceType, BasicTxErrorType, BasicTxWarningCode, BitcoinFeeDetail, BitcoinFeeInfo, BitcoinFeeRate, BriefProcessStep, BuyServiceInfo, BuyTokenInfo, CommonOptimalTransferPath, CommonStepFeeInfo, CommonStepType, EarningProcessType, EarningRewardJson, EvmFeeInfo, FeeChainType, FeeCustom, FeeDetail, FeeInfo, FeeOption, HandleYieldStepData, MultisigTxErrorType, NominationPoolInfo, OptimalYieldPathParams, ProcessStep, ProcessTransactionData, ProcessType, RequestAccountBatchExportV2, RequestAccountCreateSuriV2, RequestAccountNameValidate, RequestBatchJsonGetAccountInfo, RequestBatchRestoreV2, RequestBounceableValidate, RequestChangeAllowOneSign, RequestChangeTonWalletContractVersion, RequestCheckPublicAndSecretKey, RequestClaimBridge, RequestCrossChainTransfer, RequestDeriveCreateMultiple, RequestDeriveCreateV3, RequestDeriveValidateV2, RequestEarlyValidateYield, RequestEarningImpact, RequestExportAccountProxyMnemonic, RequestGetAllTonWalletContractVersion, RequestGetAmountForPair, RequestGetDeriveAccounts, RequestGetDeriveSuggestion, RequestGetTokensCanPayFee, RequestGetYieldPoolTargets, RequestInputAccountSubscribe, RequestJsonGetAccountInfo, RequestJsonRestoreV2, RequestMetadataHash, RequestMnemonicCreateV2, RequestMnemonicValidateV2, RequestPrivateKeyValidateV2, RequestShortenMetadata, RequestStakeCancelWithdrawal, RequestStakeClaimReward, RequestSubmitProcessTransaction, RequestSubnetApr, RequestSubscribeProcessById, RequestUnlockDotCheckCanMint, RequestUnlockDotSubscribeMintedData, RequestYieldLeave, RequestYieldStepSubmit, RequestYieldWithdrawal, ResponseAccountBatchExportV2, ResponseAccountCreateSuriV2, ResponseAccountNameValidate, ResponseBatchJsonGetAccountInfo, ResponseCheckPublicAndSecretKey, ResponseDeriveValidateV2, ResponseExportAccountProxyMnemonic, ResponseGetAllTonWalletContractVersion, ResponseGetDeriveAccounts, ResponseGetDeriveSuggestion, ResponseGetYieldPoolTargets, ResponseInputAccountSubscribe, ResponseJsonGetAccountInfo, ResponseMetadataHash, ResponseMnemonicCreateV2, ResponseMnemonicValidateV2, ResponsePrivateKeyValidateV2, ResponseShortenMetadata, ResponseSubscribeProcessAlive, ResponseSubscribeProcessById, StakingTxErrorType, StepStatus, StorageDataInterface, SubmitChangeValidatorStaking, SummaryEarningProcessData, SwapBaseTxData, SwapFeeType, SwapRequestV2, TokenSpendingApprovalParams, ValidateYieldProcessParams, YieldPoolType, YieldStepType, YieldTokenBaseInfo } from '@subwallet/extension-base/types';
import { RequestAccountProxyEdit, RequestAccountProxyForget } from '@subwallet/extension-base/types/account/action/edit';
import { AlphaTokenTransferMetadata, RequestAlphaLockedToMove, RequestSubmitSignPsbtTransfer, RequestSubmitTransfer, RequestSubmitTransferWithId, RequestSubscribeTransfer, ResponseAlphaLockedToMove, ResponseSubscribeTransfer, ResponseSubscribeTransferConfirmation } from '@subwallet/extension-base/types/balance/transfer';
import { ApprovePendingTxRequest, CancelPendingTxRequest, ExecutePendingTxRequest, InitMultisigTxRequest, PendingMultisigTxRequest, PrepareMultisigSignRequest, PrepareMultisigSignResponse, RequestGetSignableAccountInfos } from '@subwallet/extension-base/types/multisig';
import { GetNotificationParams, MarkAllReadParams, RequestIsClaimedPolygonBridge, RequestSwitchStatusParams } from '@subwallet/extension-base/types/notification';
import { HandleSubstrateProxyWrappedTxRequest, RequestAddSubstrateProxyAccount, RequestGetSubstrateProxyAccountGroup, RequestRemoveSubstrateProxyAccount } from '@subwallet/extension-base/types/substrateProxyAccount';
import { BittensorSwapEstimate, BittensorSwapMax, RequestBittensorSwapEstimate, RequestBittensorSwapMax, SwapPair, SwapQuoteResponse, SwapRequestResult, SwapSubmitParams, SwapSubmitStepData, ValidateSwapProcessParams } from '@subwallet/extension-base/types/swap';
import { _analyzeAddress, CalculateMaxTransferable, calculateMaxTransferable, combineAllAccountProxy, combineBitcoinFee, createPromiseHandler, createTransactionFromRLP, detectTransferTxType, filterUneconomicalUtxos, getAccountJsonByAddress, getAccountSignMode, getSizeInfo, getTransferableBitcoinUtxos, isSameAddress, isSubstrateEcdsaLedgerAssetSupported, MODULE_SUPPORT, reformatAddress, signatureToHex, Transaction as QrTransaction, transformAccounts, transformAddresses, uniqueStringArray } from '@subwallet/extension-base/utils';
import { parseContractInput, parseEvmRlp } from '@subwallet/extension-base/utils/eth/parseTransaction';
import { getId } from '@subwallet/extension-base/utils/getId';
import { MetadataDef } from '@subwallet/extension-inject/types';
import { getKeypairTypeByAddress, isAddress, isCardanoAddress, isSubstrateAddress, isTonAddress } from '@subwallet/keyring';
import { AllSubstrateKeypairTypes, BitcoinKeypairTypes, CardanoKeypairTypes, EthereumKeypairTypes, TonKeypairTypes } from '@subwallet/keyring/types';
import { getBitcoinAddressInfo } from '@subwallet/keyring/utils';
import { isBitcoinAddress } from '@subwallet/keyring/utils/address/validate';
import { keyring } from '@subwallet/ui-keyring';
import { SubjectInfo } from '@subwallet/ui-keyring/observable/types';
import { KeyringAddress, KeyringJson$Meta } from '@subwallet/ui-keyring/types';
import { ProposalTypes } from '@walletconnect/types/dist/types/sign-client/proposal';
import { SessionTypes } from '@walletconnect/types/dist/types/sign-client/session';
import { getSdkError } from '@walletconnect/utils';
import BigN from 'bignumber.js';
import * as bitcoin from 'bitcoinjs-lib';
import { Psbt } from 'bitcoinjs-lib';
import { t } from 'i18next';
import { combineLatest, Subject } from 'rxjs';
import { TransactionConfig } from 'web3-core';

import { SubmittableExtrinsic } from '@polkadot/api/types';
import { TypeRegistry } from '@polkadot/types';
import { Registry, SignerPayloadJSON, SignerPayloadRaw } from '@polkadot/types/types';
import { assert, hexStripPrefix, hexToU8a, isAscii, isHex, noop, u8aToHex } from '@polkadot/util';
import { HexString } from '@polkadot/util/types';
import { decodeAddress, isEthereumAddress, sortAddresses } from '@polkadot/util-crypto';

import { getSuitableRegistry, RegistrySource, setupApiRegistry, setupDappRegistry, setupDatabaseRegistry } from '../utils';

export function isJsonPayload (value: SignerPayloadJSON | SignerPayloadRaw): value is SignerPayloadJSON {
  return (value as SignerPayloadJSON).genesisHash !== undefined;
}

export default class KoniExtension {
  #lockTimeOut: NodeJS.Timer | undefined = undefined;
  readonly #koniState: KoniState;
  #timeAutoLock: number = DEFAULT_AUTO_LOCK_TIME;
  #skipAutoLock = false;
  #firstTime = true;
  #alwaysLock = false;
  /**
   * Use for heartbeat.
   * When auto-lock runs, the value changes, and it stops the heartbeat.
   * With MV3, when the lifecycle ends, this extension Object will be destroyed, so #keyringLockSubject will be destroyed too.
   * */
  #keyringLockSubject = new Subject<boolean>();

  constructor (state: KoniState) {
    this.#koniState = state;

    const updateTimeAutoLock = (rs: RequestSettingsType) => {
      // Check time auto lock change
      if (this.#timeAutoLock !== rs.timeAutoLock) {
        this.#timeAutoLock = rs.timeAutoLock;
        this.#alwaysLock = !rs.timeAutoLock;
        clearTimeout(this.#lockTimeOut);

        if (this.#timeAutoLock > 0) {
          this.#lockTimeOut = setTimeout(() => {
            if (!this.#skipAutoLock) {
              this.keyringLock();
              updateLatestSession(Date.now());
            }
          }, this.#timeAutoLock * 60 * 1000);
        } else if (this.#alwaysLock) {
          if (!this.#firstTime) {
            this.keyringLock();
            updateLatestSession(Date.now());
          }
        }
      }

      if (this.#firstTime) {
        this.#firstTime = false;
      }
    };

    const updateLatestSession = (time: number) => {
      SWStorage.instance.setItem(LATEST_SESSION, JSON.stringify({ remind: true, timeCalculate: time })).catch(console.error);
    };

    this.#koniState.settingService.getSettings(updateTimeAutoLock);
    this.#koniState.settingService.getSubject().subscribe({
      next: updateTimeAutoLock
    });
  }

  private accountsEdit (request: RequestAccountProxyEdit): boolean {
    return this.#koniState.keyringService.context.accountsEdit(request);
  }

  private tonGetAllTonWalletContractVersion (request: RequestGetAllTonWalletContractVersion): ResponseGetAllTonWalletContractVersion {
    return this.#koniState.keyringService.context.tonGetAllTonWalletContractVersion(request);
  }

  private tonAccountChangeWalletContractVersion (request: RequestChangeTonWalletContractVersion): string {
    return this.#koniState.keyringService.context.tonAccountChangeWalletContractVersion(request);
  }

  private accountsExport ({ address, password }: RequestAccountExport): ResponseAccountExport {
    return { exportedJson: keyring.backupAccount(keyring.getPair(address), password) };
  }

  private metadataApprove ({ id }: RequestMetadataApprove): boolean {
    const queued = this.#koniState.getMetaRequest(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const { request, resolve } = queued;

    this.#koniState.saveMetadata(request);

    resolve(true);

    return true;
  }

  private metadataGet (genesisHash: string | null): MetadataDef | null {
    return this.#koniState.knownMetadata.find((result) => result.genesisHash === genesisHash) || null;
  }

  private metadataList (): MetadataDef[] {
    return this.#koniState.knownMetadata;
  }

  private metadataReject ({ id }: RequestMetadataReject): boolean {
    const queued = this.#koniState.getMetaRequest(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const { reject } = queued;

    reject(new Error('Rejected'));

    return true;
  }

  private metadataSubscribe (id: string, port: chrome.runtime.Port): MetadataRequest[] {
    const cb = createSubscription<'pri(metadata.requests)'>(id, port);
    const subscription = this.#koniState.metaSubject.subscribe((requests: MetadataRequest[]): void =>
      cb(requests)
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
      subscription.unsubscribe();
    });

    return this.#koniState.metaSubject.value;
  }

  // TODO: move to request service
  private signingApproveSignature ({ id, signature, signedTransaction }: RequestSigningApproveSignature): boolean {
    const queued = this.#koniState.getSignRequest(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));
    // This path resolves the request with whatever the UI hands over, bypassing `RequestVrfSign.sign()`
    // and its sr25519 check. A plain signature is 64 bytes where the dapp expects 96 of VRF output,
    // and it would derive a key from it all the same - so keep VRF off the QR, Ledger and injected flows here too.
    assert(!queued.request.isVrf, 'VRF requests can only be approved with the account password');

    const { resolve } = queued;

    resolve({ id, signature, signedTransaction });

    return true;
  }

  // TODO: move to request service
  private signingCancel ({ id }: RequestSigningCancel): boolean {
    const queued = this.#koniState.getSignRequest(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const { reject } = queued;

    reject(new TransactionError(BasicTxErrorType.USER_REJECT_REQUEST));

    return true;
  }

  // FIXME This looks very much like what we have in authorization
  private signingSubscribe (id: string, port: chrome.runtime.Port): SigningRequest[] {
    const cb = createSubscription<'pri(signing.requests)'>(id, port);
    const subscription = this.#koniState.signSubject.subscribe((requests: SigningRequest[]): void =>
      cb(requests)
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
      subscription.unsubscribe();
    });

    return this.#koniState.signSubject.value;
  }

  private windowOpen ({ allowedPath: path, params, subPath }: WindowOpenParams): boolean {
    let paramString = '';

    if (params) {
      paramString += '?';

      for (let i = 0; i < Object.keys(params).length; i++) {
        const [key, value] = Object.entries(params)[i];

        paramString += `${key}=${value}`;

        if (i !== Object.keys(params).length - 1) {
          paramString += '&';
        }
      }
    }

    const url = `${chrome.runtime.getURL('index.html')}#${path}${subPath || ''}${paramString}`;

    if (!ALLOWED_PATH.includes(path)) {
      console.error('Not allowed to open the url:', url);

      return false;
    }

    withErrorLog(() => chrome.tabs.create({ url }));

    return true;
  }

  ///

  private cancelSubscription (id: string): boolean {
    return this.#koniState.cancelSubscription(id);
  }

  private createUnsubscriptionHandle (id: string, unsubscribe: () => void): void {
    this.#koniState.createUnsubscriptionHandle(id, unsubscribe);
  }

  private accountExportPrivateKey (request: RequestAccountExportPrivateKey): ResponseAccountExportPrivateKey {
    return this.#koniState.accountExportPrivateKey(request);
  }

  private checkPublicAndSecretKey (request: RequestCheckPublicAndSecretKey): ResponseCheckPublicAndSecretKey {
    return this.#koniState.checkPublicAndSecretKey(request);
  }

  private checkNameExists (request: RequestAccountNameValidate): ResponseAccountNameValidate {
    return this.#koniState.keyringService.context.checkNameExists(request);
  }

  private async accountsGetAllWithCurrentAddress (id: string, port: chrome.runtime.Port): Promise<AccountsWithCurrentAddress> {
    const cb = createSubscription<'pri(accounts.subscribeWithCurrentProxy)'>(id, port);
    const keyringService = this.#koniState.keyringService;

    await this.#koniState.eventService.waitAccountReady;
    await this.#koniState.eventService.waitInjectReady;

    const currentAccount = keyringService.context.currentAccount;
    const accounts = keyringService.context.accounts;
    const transformedAccounts = Object.values(accounts);
    const responseData: AccountsWithCurrentAddress = {
      accounts: transformedAccounts?.length ? [combineAllAccountProxy(transformedAccounts), ...transformedAccounts] : [],
      currentAccountProxy: currentAccount?.proxyId
    };

    const accountProxyMapObservable = keyringService.context.observable.accounts;
    const currentAccountInfoObservable = keyringService.context.observable.currentAccount;

    const subscriptionAccountGroups = combineLatest({ accountProxies: accountProxyMapObservable, currentAccount: currentAccountInfoObservable }).subscribe(({ accountProxies, currentAccount }) => {
      const transformedAccounts = Object.values(accountProxies);

      responseData.accounts = transformedAccounts?.length ? [combineAllAccountProxy(transformedAccounts), ...transformedAccounts] : [];
      responseData.currentAccountProxy = currentAccount?.proxyId;

      cb(responseData);
    });

    this.createUnsubscriptionHandle(id, () => {
      subscriptionAccountGroups.unsubscribe();
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return responseData;
  }

  private async subscribeInputAddressData (request: RequestInputAccountSubscribe, id: string, port: chrome.runtime.Port): Promise<ResponseInputAccountSubscribe> {
    const { actionType, chain, data, token } = request;

    const cb = createSubscription<'pri(accounts.subscribeAccountsInputAddress)'>(id, port);

    const combineFunction = async (chainInfoMap: Record<string, _ChainInfo>, tokenInfoMap: Record<string, _ChainAsset>, accountProxyMap: AccountProxyMap, _contacts: SubjectInfo): Promise<ResponseInputAccountSubscribe> => {
      const accountProxies = Object.values(accountProxyMap);
      const contacts = transformAddresses(_contacts);
      const chainInfo = chainInfoMap[chain];
      const tokenInfo = tokenInfoMap[token || ''];
      const substrateApi = this.#koniState.chainService.getSubstrateApi(chain);

      const accountProxiesFiltered = accountProxies.filter((accountProxy) => {
        const signMode = accountProxy.accounts[0]?.signMode;

        if (signMode === AccountSignMode.GENERIC_LEDGER) {
          if (accountProxy.chainTypes.includes(AccountChainType.ETHEREUM)) {
            return _isChainCompatibleLedgerEvm(chainInfo);
          }
        }

        if (signMode === AccountSignMode.ECDSA_SUBSTRATE_LEDGER) {
          if (actionType === ActionType.SEND_NFT) {
            return false;
          }

          if (tokenInfo) {
            return isSubstrateEcdsaLedgerAssetSupported(tokenInfo, chainInfo);
          }
        }

        return true;
      });

      const rs = await _analyzeAddress(data, accountProxiesFiltered, contacts, chainInfo, substrateApi);

      return {
        id,
        ...rs
      };
    };

    const accountObservable = this.#koniState.keyringService.context.observable.accounts;
    const contactObservable = this.#koniState.keyringService.context.observable.contacts;
    const chainInfoMapObservable = this.#koniState.chainService.subscribeChainInfoMap().asObservable();
    const tokenInfoMapObservable = this.#koniState.chainService.subscribeAssetRegistry().asObservable();

    const subscription = combineLatest({ chainInfoMap: chainInfoMapObservable, tokenInfoMap: tokenInfoMapObservable, accountProxies: accountObservable, contacts: contactObservable }).subscribe(({ accountProxies, chainInfoMap, contacts, tokenInfoMap }) => {
      combineFunction(chainInfoMap, tokenInfoMap, accountProxies, contacts)
        .then((rs) => cb(rs))
        .catch(console.error);
    });

    this.createUnsubscriptionHandle(id, () => {
      subscription.unsubscribe();
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    const accountProxyMap = this.#koniState.keyringService.context.value.accounts;
    const contacts = this.#koniState.keyringService.context.value.contacts;
    const chainInfoMap = this.#koniState.chainService.getChainInfoMap();
    const tokenInfoMap = this.#koniState.chainService.getAssetRegistry();

    return combineFunction(chainInfoMap, tokenInfoMap, accountProxyMap, contacts);
  }

  /**
   * @todo: move to keyring context
   * */
  private subscribeAddresses (id: string, port: chrome.runtime.Port): AddressBookInfo {
    const _cb = createSubscription<'pri(addressBook.subscribe)'>(id, port);
    let old = '';

    const subscription = this.#koniState.keyringService.context.observable.contacts.subscribe((subjectInfo: SubjectInfo): void => {
      const addresses = transformAddresses(subjectInfo);
      const _new = JSON.stringify(addresses);

      if (old !== _new) {
        _cb({
          addresses: addresses
        });

        old = _new;
      }
    });

    this.createUnsubscriptionHandle(id, () => {
      subscription.unsubscribe();
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    const subjectInfo = this.#koniState.keyringService.context.contacts;

    return {
      addresses: transformAccounts(subjectInfo)
    };
  }

  /**
   * @todo: move to keyring context
   * */
  private saveRecentAccount ({ accountId, chain }: RequestSaveRecentAccount): KeyringAddress {
    if (isAddress((accountId))) {
      const address = reformatAddress(accountId);
      const account = keyring.getAccount(address);
      const contact = keyring.getAddress(address, 'address');

      if (account) {
        return account;
      } else {
        let metadata: KeyringJson$Meta;

        if (contact) {
          metadata = contact.meta;
        } else {
          const _new = keyring.saveRecent(address);

          metadata = _new.json.meta;
        }

        if (contact && !metadata.isRecent) {
          return contact;
        }

        const recentChainSlugs: string[] = (metadata.recentChainSlugs as string[]) || [];

        if (chain) {
          if (!recentChainSlugs.includes(chain)) {
            recentChainSlugs.push(chain);
          }
        }

        metadata.recentChainSlugs = recentChainSlugs;

        const result = keyring.addresses.add(new AccountsStore(), address, address, { address: address, meta: metadata });

        return { ...result.json, publicKey: decodeAddress(address) };
      }
    } else {
      throw Error(t('bg.koni.handler.Extension.thisIsNotAnAddress'));
    }
  }

  /**
   * @todo: move to keyring context
   * */
  private editContactAccount ({ address, meta }: RequestEditContactAccount): boolean {
    if (isAddress((address))) {
      const _address = reformatAddress(address);

      keyring.saveAddress(_address, meta);

      return true;
    } else {
      throw Error(t('bg.koni.handler.Extension.thisIsNotAnAddress'));
    }
  }

  /**
   * @todo: move to keyring context
   * */
  private deleteContactAccount ({ address }: RequestDeleteContactAccount): boolean {
    if (isAddress((address))) {
      const _address = reformatAddress(address);

      keyring.forgetAddress(_address);

      return true;
    } else {
      throw Error(t('bg.koni.handler.Extension.thisIsNotAnAddress'));
    }
  }

  private _getAuthListV2 (): Promise<AuthUrls> {
    const keyringService = this.#koniState.keyringService;

    return new Promise<AuthUrls>((resolve, reject) => {
      this.#koniState.getAuthorize((rs: AuthUrls) => {
        const addressList = Object.keys(keyringService.context.pairs);
        const urlList = Object.keys(rs);

        if (Object.keys(rs[urlList[0]].isAllowedMap).toString() !== addressList.toString()) {
          urlList.forEach((url) => {
            addressList.forEach((address) => {
              if (!Object.keys(rs[url].isAllowedMap).includes(address)) {
                rs[url].isAllowedMap[address] = false;
              }
            });

            Object.keys(rs[url].isAllowedMap).forEach((address) => {
              if (!addressList.includes(address)) {
                delete rs[url].isAllowedMap[address];
              }
            });
          });

          this.#koniState.setAuthorize(rs);
        }

        resolve(rs);
      });
    });
  }

  private authorizeSubscribeV2 (id: string, port: chrome.runtime.Port): AuthorizeRequest[] {
    const cb = createSubscription<'pri(authorize.requestsV2)'>(id, port);
    const subscription = this.#koniState.authSubjectV2.subscribe((requests: AuthorizeRequest[]): void =>
      cb(requests)
    );

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.authSubjectV2.value;
  }

  private async getAuthListV2 (): Promise<ResponseAuthorizeList> {
    const authList = await this._getAuthListV2();

    return { list: authList };
  }

  private authorizeApproveV2 ({ accounts, id }: RequestAuthorizeApproveV2): boolean {
    const queued = this.#koniState.getAuthRequestV2(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const { resolve } = queued;

    resolve({ accounts, result: true });

    return true;
  }

  private authorizeRejectV2 ({ id }: RequestAuthorizeReject): boolean {
    const queued = this.#koniState.getAuthRequestV2(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const { reject } = queued;

    reject(new Error('Rejected'));

    return true;
  }

  private authorizeCancelV2 ({ id }: RequestAuthorizeCancel): boolean {
    const queued = this.#koniState.getAuthRequestV2(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const { reject } = queued;

    // Reject without error meaning cancel
    reject(new Error('Cancelled'));

    return true;
  }

  private _forgetSite (url: string, callBack?: (value: AuthUrls) => void) {
    this.#koniState.getAuthorize((value) => {
      assert(value, 'The source is not known');

      delete value[url];

      this.#koniState.setAuthorize(value, () => {
        callBack && callBack(value);
      });
    });
  }

  private forgetSite (data: RequestForgetSite, id: string, port: chrome.runtime.Port): boolean {
    const cb = createSubscription<'pri(authorize.forgetSite)'>(id, port);

    this._forgetSite(data.url, (items) => {
      cb(items);
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return true;
  }

  private _forgetAllSite (callBack?: (value: AuthUrls) => void) {
    this.#koniState.getAuthorize((value) => {
      assert(value, 'The source is not known');

      value = {};

      this.#koniState.setAuthorize(value, () => {
        callBack && callBack(value);
      });
    });
  }

  private forgetAllSite (id: string, port: chrome.runtime.Port): boolean {
    const cb = createSubscription<'pri(authorize.forgetAllSite)'>(id, port);

    this._forgetAllSite((items) => {
      cb(items);
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return true;
  }

  private getPairs (): AccountJson[] {
    const storedAccounts = this.#koniState.keyringService.context.pairs;

    return transformAccounts(storedAccounts);
  }

  private isAddressValidWithAuthType (address: string, accountAuthTypes?: AccountAuthType[]): boolean {
    const type = getKeypairTypeByAddress(address);

    const validTypes = {
      evm: EthereumKeypairTypes,
      substrate: AllSubstrateKeypairTypes,
      ton: TonKeypairTypes,
      cardano: CardanoKeypairTypes,
      bitcoin: BitcoinKeypairTypes
    };

    return !!accountAuthTypes && accountAuthTypes.some((authType) => validTypes[authType]?.includes(type));
  }

  private filterAccountsByAccountAuthType (accounts: AccountJson[], accountAuthTypes?: AccountAuthType[]): string[] {
    if (!accountAuthTypes) {
      return [];
    }

    return accountAuthTypes.reduce<string[]>((list, accountAuthType) => {
      if (accountAuthType === 'evm') {
        accounts.forEach(({ address }) => isEthereumAddress(address) && list.push(address));
      } else if (accountAuthType === 'substrate') {
        accounts.forEach(({ address }) => isSubstrateAddress(address) && list.push(address));
      } else if (accountAuthType === 'ton') {
        accounts.forEach(({ address }) => isTonAddress(address) && list.push(address));
      } else if (accountAuthType === 'cardano') {
        accounts.forEach(({ address }) => isCardanoAddress(address) && list.push(address));
      }

      return list;
    }, []);
  }

  private _changeAuthorizationAll (connectValue: boolean, callBack?: (value: AuthUrls) => void) {
    this.#koniState.getAuthorize((value) => {
      assert(value, 'The source is not known');

      const pairs = this.getPairs();

      Object.keys(value).forEach((url) => {
        if (!value[url].isAllowed) {
          return;
        }

        const targetAccounts = this.filterAccountsByAccountAuthType(pairs, value[url].accountAuthTypes);

        targetAccounts.forEach((address) => {
          value[url].isAllowedMap[address] = connectValue;
        });
      });
      this.#koniState.setAuthorize(value, () => {
        callBack && callBack(value);
      });
    });
  }

  private changeAuthorizationAll (data: RequestAuthorization, id: string, port: chrome.runtime.Port): boolean {
    const cb = createSubscription<'pri(authorize.changeSite)'>(id, port);

    this._changeAuthorizationAll(data.connectValue, (items) => {
      cb(items);
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return true;
  }

  private _changeAuthorization (url: string, connectValue: boolean, callBack?: (value: AuthUrls) => void) {
    this.#koniState.getAuthorize((value) => {
      assert(value[url], 'The source is not known');

      const pairs = this.getPairs();
      const targetAccounts = this.filterAccountsByAccountAuthType(pairs, value[url].accountAuthTypes);

      targetAccounts.forEach((address) => {
        value[url].isAllowedMap[address] = connectValue;
      });

      this.#koniState.setAuthorize(value, () => {
        callBack && callBack(value);
      });
    });
  }

  public toggleAuthorization2 (url: string): Promise<ResponseAuthorizeList> {
    return new Promise((resolve) => {
      this.#koniState.getAuthorize((value) => {
        assert(value[url], 'The source is not known');

        value[url].isAllowed = !value[url].isAllowed;

        this.#koniState.setAuthorize(value, () => {
          resolve({ list: value });
        });
      });
    });
  }

  private async switchCurrentNetworkAuthorization ({ authSwitchNetworkType, networkKey, url }: RequestSwitchCurrentNetworkAuthorization): Promise<ResponseAuthorizeList> {
    const authUrls = await this.#koniState.getAuthList();
    const chainInfo = this.#koniState.chainService.getChainInfoByKey(networkKey);
    const chainState = this.#koniState.getChainStateByKey(networkKey);
    const { promise, resolve } = createPromiseHandler<ResponseAuthorizeList>();

    const typeInfoMap: Record<AccountAuthType, keyof _ChainInfo> = {
      substrate: 'substrateInfo',
      evm: 'evmInfo',
      cardano: 'cardanoInfo',
      ton: 'tonInfo',
      bitcoin: 'bitcoinInfo'
    };

    const typeInfoKey = typeInfoMap[authSwitchNetworkType];

    if (!typeInfoKey || !chainInfo[typeInfoKey]) {
      throw new Error(t('bg.koni.handler.Extension.networkNotAuthType', { replace: { networkKey, authSwitchNetworkType } }));
    }

    const authUrl = authUrls[url];

    if (!authUrl) {
      throw new Error(t('bg.koni.handler.Extension.urlNotFoundInAuthList', { replace: { url } }));
    }

    if (chainInfo && !_isChainEnabled(chainState)) {
      await this.enableChainWithPriorityAssets({ chainSlug: networkKey, enableTokens: true });
    }

    if (!authUrl.accountAuthTypes.includes(authSwitchNetworkType)) {
      throw new Error(t('bg.koni.handler.Extension.networkNotSupportedByAuthType', { replace: { networkKey, authSwitchNetworkType } }));
    }

    authUrl.currentNetworkMap[authSwitchNetworkType] = networkKey;
    this.#koniState.setAuthorize(authUrls, () => {
      resolve({ list: authUrls });
    });

    return promise;
  }

  private changeAuthorization (data: RequestAuthorization, id: string, port: chrome.runtime.Port): boolean {
    const cb = createSubscription<'pri(authorize.changeSite)'>(id, port);

    this._changeAuthorization(data.url, data.connectValue, (items) => {
      cb(items);
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return true;
  }

  private _changeAuthorizationPerAcc (address: string, connectValue: boolean, url: string, callBack?: (value: AuthUrls) => void) {
    this.#koniState.getAuthorize((value) => {
      assert(value, 'The source is not known');

      if (this.isAddressValidWithAuthType(address, value[url].accountAuthTypes)) {
        value[url].isAllowedMap[address] = connectValue;

        this.#koniState.setAuthorize(value, () => {
          callBack && callBack(value);
        });
      } else {
        callBack && callBack(value);
      }
    });
  }

  private _changeAuthorizationBlock (connectValue: boolean, id: string) {
    this.#koniState.getAuthorize((value) => {
      assert(value, 'The source is not known');

      value[id].isAllowed = connectValue;

      this.#koniState.setAuthorize(value);
    });
  }

  private _changeAuthorizationPerSite (values: Record<string, boolean>, id: string) {
    this.#koniState.getAuthorize((value) => {
      assert(value, 'The source is not known');

      value[id].isAllowedMap = values;

      this.#koniState.setAuthorize(value);
    });
  }

  private changeAuthorizationPerAcc (data: RequestAuthorizationPerAccount, id: string, port: chrome.runtime.Port): boolean {
    const cb = createSubscription<'pri(authorize.changeSitePerAccount)'>(id, port);

    this._changeAuthorizationPerAcc(data.address, data.connectValue, data.url, (items) => {
      cb(items);
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return true;
  }

  private changeAuthorizationPerSite (data: RequestAuthorizationPerSite): boolean {
    this._changeAuthorizationPerSite(data.values, data.id);

    return true;
  }

  private changeAuthorizationBlock (data: RequestAuthorizationBlock): boolean {
    this._changeAuthorizationBlock(data.connectedValue, data.id);

    return true;
  }

  private async getSettings (): Promise<RequestSettingsType> {
    return await new Promise((resolve) => {
      this.#koniState.getSettings((value) => {
        resolve(value);
      });
    });
  }

  private async toggleBalancesVisibility (): Promise<boolean> {
    return new Promise((resolve) => {
      this.#koniState.getSettings((value) => {
        const updateValue = {
          ...value,
          isShowBalance: !value.isShowBalance
        };

        this.#koniState.setSettings(updateValue, () => {
          resolve(!value.isShowBalance);
        });
      });
    });
  }

  private saveAccountAllLogo (data: string, id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(settings.saveAccountAllLogo)'>(id, port);

    this.#koniState.getSettings((value) => {
      const updateValue = {
        ...value,
        accountAllLogo: data
      };

      this.#koniState.setSettings(updateValue, () => {
        // eslint-disable-next-line node/no-callback-literal
        cb(updateValue);
      });
    });

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return true;
  }

  private saveTheme (data: ThemeNames) {
    this.#koniState.updateSetting('theme', data);

    return true;
  }

  private setCamera ({ camera }: RequestCameraSettings) {
    this.#koniState.updateSetting('camera', camera);

    return true;
  }

  private saveBrowserConfirmationType (data: BrowserConfirmationType) {
    this.#koniState.updateSetting('browserConfirmationType', data);

    return true;
  }

  private setAutoLockTime ({ autoLockTime }: RequestChangeTimeAutoLock) {
    this.#koniState.updateSetting('timeAutoLock', autoLockTime);

    return true;
  }

  private setUnlockType ({ unlockType }: RequestUnlockType) {
    this.#koniState.updateSetting('unlockType', unlockType);

    return true;
  }

  private async subscribeSettings (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(settings.subscribe)'>(id, port);

    const balancesVisibilitySubscription = this.#koniState.subscribeSettingsSubject().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, balancesVisibilitySubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return await this.getSettings();
  }

  private setEnableChainPatrol ({ enable }: RequestChangeEnableChainPatrol) {
    this.#koniState.updateSetting('enableChainPatrol', enable);

    return true;
  }

  private saveNotificationSetup (request: NotificationSetup) {
    this.#koniState.updateSetting('notificationSetup', request);

    return true;
  }

  private saveMigrationAcknowledgedStatus ({ isAcknowledgedUnifiedAccountMigration }: RequestSaveMigrationAcknowledgedStatus) {
    this.#koniState.updateSetting('isAcknowledgedUnifiedAccountMigration', isAcknowledgedUnifiedAccountMigration);

    return true;
  }

  private saveUnifiedAccountMigrationInProgress ({ isUnifiedAccountMigrationInProgress }: RequestSaveUnifiedAccountMigrationInProgress) {
    this.#koniState.updateSetting('isUnifiedAccountMigrationInProgress', isUnifiedAccountMigrationInProgress);

    return true;
  }

  private pingUnifiedAccountMigrationDone (): boolean {
    this.#koniState.updateSetting('isUnifiedAccountMigrationInProgress', false);

    return true;
  }

  private setShowZeroBalance ({ show }: RequestChangeShowZeroBalance) {
    this.#koniState.updateSetting('isShowZeroBalance', show);

    return true;
  }

  private setLanguage ({ language }: RequestChangeLanguage) {
    this.#koniState.updateSetting('language', language);

    return true;
  }

  private setShowBalance ({ enable }: RequestChangeShowBalance) {
    this.#koniState.updateSetting('isShowBalance', enable);

    return true;
  }

  private setAllowOneSign ({ allowOneSign }: RequestChangeAllowOneSign) {
    this.#koniState.updateSetting('allowOneSign', allowOneSign);

    return true;
  }

  private async subscribeAuthUrls (id: string, port: chrome.runtime.Port): Promise<AuthUrls> {
    const cb = createSubscription<'pri(authorize.subscribe)'>(id, port);

    const authorizeUrlSubscription = this.#koniState.subscribeAuthorizeUrlSubject().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, authorizeUrlSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return await this.#koniState.getAuthList();
  }

  private async saveCurrentAccountProxy (data: RequestCurrentAccountAddress): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.#koniState.keyringService.context.saveCurrentAccountProxyId(data.address, () => {
        resolve(true);
      });
    });
  }

  private async getAssetSetting (): Promise<Record<string, AssetSetting>> {
    return this.#koniState.chainService.getAssetSettings();
  }

  private subscribeAssetSetting (id: string, port: chrome.runtime.Port): Promise<Record<string, AssetSetting>> {
    const cb = createSubscription<'pri(assetSetting.getSubscription)'>(id, port);

    const assetSettingSubscription = this.#koniState.chainService.subscribeAssetSettings().subscribe(cb);

    this.createUnsubscriptionHandle(id, assetSettingSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.getAssetSetting();
  }

  private async updateAssetSetting (params: AssetSettingUpdateReq) {
    try {
      await this.#koniState.chainService.updateAssetSetting(params.tokenSlug, params.assetSetting, params.autoEnableNativeToken);

      this.#koniState.eventService.emit('asset.updateState', params.tokenSlug);

      return true;
    } catch (e) {
      console.error('[updateAssetSetting] Error:', e);

      return false;
    }
  }

  private async getPrice (): Promise<PriceJson> {
    return this.#koniState.priceService.getPrice();
  }

  private async getHistoryTokenPrice ({ priceId, timeframe }: RequestGetHistoryTokenPriceData): Promise<HistoryTokenPriceJSON> {
    return this.#koniState.priceService.getHistoryTokenPriceData(priceId, timeframe);
  }

  private checkCoinGeckoPriceSupport (priceId: string): boolean {
    return this.#koniState.priceService.checkCoinGeckoPriceSupport(priceId);
  }

  private subscribeCurrentTokenPrice (priceId: string, id: string, port: chrome.runtime.Port): ResponseSubscribeCurrentTokenPrice {
    const cb = createSubscription<'pri(price.subscribeCurrentTokenPrice)'>(id, port);

    const { currentPrice, unsubscribe } = this.#koniState.priceService.subscribeCurrentTokenPrice(priceId, cb);

    this.createUnsubscriptionHandle(id, unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return { id, price: currentPrice };
  }

  private async setPriceCurrency ({ currency }: RequestChangePriceCurrency): Promise<boolean> {
    return await this.#koniState.priceService.setPriceCurrency(currency);
  }

  private subscribePrice (id: string, port: chrome.runtime.Port): Promise<PriceJson> {
    const cb = createSubscription<'pri(price.getSubscription)'>(id, port);

    const priceSubscription = this.#koniState.priceService.getPriceSubject()
      .subscribe((rs) => {
        cb(rs);
      });

    this.createUnsubscriptionHandle(id, priceSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.getPrice();
  }

  private async getBalance (reset?: boolean) {
    return this.#koniState.balanceService.getBalance(reset);
  }

  private async subscribeBalance (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(balance.getSubscription)'>(id, port);

    const balanceSubscription = this.#koniState.balanceService.subscribeBalanceMap().subscribe({
      next: (rs) => {
        const data = { details: rs } as BalanceJson;

        cb(data);
      }
    });

    this.createUnsubscriptionHandle(id, balanceSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return await this.getBalance(true);
  }

  private getCrowdloan (reset?: boolean): CrowdloanJson {
    return this.#koniState.getCrowdloan(reset);
  }

  private getCrowdloanContributions (request: RequestCrowdloanContributions) {
    return this.#koniState.getCrowdloanContributions(request);
  }

  private subscribeCrowdloan (id: string, port: chrome.runtime.Port): CrowdloanJson {
    const cb = createSubscription<'pri(crowdloan.getSubscription)'>(id, port);

    const crowdloanSubscription = this.#koniState.subscribeCrowdloan().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, crowdloanSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.getCrowdloan(true);
  }

  private accountsCreateSuriV2 (request: RequestAccountCreateSuriV2): ResponseAccountCreateSuriV2 {
    const addressDict = this.#koniState.keyringService.context.accountsCreateSuriV2(request);

    if (this.#alwaysLock) {
      this.keyringLock();
    }

    return addressDict;
  }

  private async accountsForgetOverride (request: RequestAccountProxyForget): Promise<boolean> {
    const addresses = await this.#koniState.keyringService.context.accountProxyForget(request);

    // Remove from auth list
    await new Promise<void>((resolve) => {
      this.#koniState.getAuthorize((value) => {
        if (value && Object.keys(value).length) {
          Object.keys(value).forEach((url) => {
            for (const address of addresses) {
              delete value[url].isAllowedMap[address];
            }
          });

          this.#koniState.setAuthorize(value, resolve);
        } else {
          resolve();
        }
      });
    });

    for (const address of addresses) {
      await this.#koniState.disableMantaPay(address);
    }

    if (request.lockAfter) {
      this.checkLockAfterMigrate();
    }

    return true;
  }

  private seedCreateV2 (request: RequestMnemonicCreateV2): Promise<ResponseMnemonicCreateV2> {
    return this.#koniState.keyringService.context.mnemonicCreateV2(request);
  }

  private seedValidateV2 (request: RequestMnemonicValidateV2): ResponseMnemonicValidateV2 {
    return this.#koniState.keyringService.context.mnemonicValidateV2(request);
  }

  private privateKeyValidateV2 (request: RequestPrivateKeyValidateV2): ResponsePrivateKeyValidateV2 {
    return this.#koniState.keyringService.context.privateKeyValidateV2(request);
  }

  /* JSON */

  private parseInfoSingleJson (request: RequestJsonGetAccountInfo): ResponseJsonGetAccountInfo {
    return this.#koniState.keyringService.context.parseInfoSingleJson(request);
  }

  private async jsonRestoreV2 (request: RequestJsonRestoreV2): Promise<string[]> {
    return await this.#koniState.keyringService.context.jsonRestoreV2(request,
      () => {
        if (this.#alwaysLock) {
          this.keyringLock();
        }
      }
    );
  }

  private parseInfoMultiJson (request: RequestBatchJsonGetAccountInfo): ResponseBatchJsonGetAccountInfo {
    return this.#koniState.keyringService.context.parseInfoMultiJson(request);
  }

  private batchRestoreV2 (request: RequestBatchRestoreV2): Promise<string[]> {
    return this.#koniState.keyringService.context.batchRestoreV2(request);
  }

  private async batchExportV2 (request: RequestAccountBatchExportV2): Promise<ResponseAccountBatchExportV2> {
    return this.#koniState.keyringService.context.batchExportV2(request);
  }

  /* JSON */

  private exportAccountProxyMnemonic (request: RequestExportAccountProxyMnemonic): ResponseExportAccountProxyMnemonic {
    return this.#koniState.keyringService.context.exportAccountProxyMnemonic(request);
  }

  private getNftCollection (): Promise<NftCollection[]> {
    return this.#koniState.getNftCollection();
  }

  private subscribeNftCollection (id: string, port: chrome.runtime.Port): Promise<NftCollection[]> {
    const cb = createSubscription<'pri(nftCollection.getSubscription)'>(id, port);
    const nftCollectionSubscription = this.#koniState.subscribeNftCollection().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, nftCollectionSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.getNftCollection();
  }

  private getNft (): Promise<NftJson | undefined> {
    return this.#koniState.getNft();
  }

  private async subscribeNft (id: string, port: chrome.runtime.Port): Promise<NftJson | null | undefined> {
    const cb = createSubscription<'pri(nft.getSubscription)'>(id, port);
    const nftSubscription = this.#koniState.subscribeNft().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, nftSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.getNft();
  }

  private async handleGetNftFullList (request: NftFullListRequest): Promise <boolean> {
    return this.#koniState.nftService.fetchFullListNftOfACollection(request);
  }

  private async handleGetNftDetail (request: NftDetailRequest): Promise <NftItem | null> {
    return this.#koniState.nftService.fetchNftDetail(request);
  }

  private getStakingReward (): Promise<StakingRewardJson> {
    return new Promise<StakingRewardJson>((resolve, reject) => {
      this.#koniState.getStakingReward((rs: StakingRewardJson) => {
        resolve(rs);
      });
    });
  }

  private subscribeStakingReward (id: string, port: chrome.runtime.Port): Promise<StakingRewardJson | null> {
    const cb = createSubscription<'pri(stakingReward.getSubscription)'>(id, port);
    const stakingRewardSubscription = this.#koniState.subscribeStakingReward().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, stakingRewardSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.getStakingReward();
  }

  private async getStaking (): Promise<StakingJson> {
    return this.#koniState.getStaking();
  }

  private async subscribeStaking (id: string, port: chrome.runtime.Port): Promise<StakingJson> {
    const cb = createSubscription<'pri(staking.getSubscription)'>(id, port);
    const stakingSubscription = this.#koniState.subscribeStaking().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, stakingSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return await this.getStaking();
  }

  private async subscribeHistory (id: string, port: chrome.runtime.Port): Promise<TransactionHistoryItem[]> {
    const cb = createSubscription<'pri(transaction.history.getSubscription)'>(id, port);

    const historySubject = await this.#koniState.historyService.getHistorySubject();

    const subscription = historySubject.subscribe((histories) => {
      const addresses = keyring.getAccounts().map((a) => a.address);

      // Re-filter
      cb(histories.filter((item) => addresses.some((address) => isSameAddress(item.address, address))));
    });

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    const addresses = keyring.getAccounts().map((a) => a.address);

    // Re-filter
    return historySubject.getValue().filter((item) => addresses.some((address) => isSameAddress(item.address, address)));
  }

  private subscribeHistoryByChainAndAddress ({ address, chain }: RequestSubscribeHistory, id: string, port: chrome.runtime.Port): ResponseSubscribeHistory {
    const cb = createSubscription<'pri(transaction.history.subscribe)'>(id, port);

    const subscribeHistoriesResponse = this.#koniState.historyService.subscribeHistories(chain, address, cb);

    this.createUnsubscriptionHandle(id, subscribeHistoriesResponse.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return {
      id,
      items: subscribeHistoriesResponse.value
    };
  }

  private async getOptimalTransferProcess (params: RequestOptimalTransferProcess): Promise<CommonOptimalTransferPath> {
    return this.#koniState.balanceService.getOptimalTransferProcess(params);
  }

  private async approveSpending (params: TokenSpendingApprovalParams): Promise<SWTransactionResponse> {
    const { amount, chain, contractAddress, owner, spenderAddress } = params;

    // if (!isSnowBridgeGatewayContract(spenderAddress) && !isAvailBridgeGatewayContract(spenderAddress)) {
    //   throw new Error('Only SnowBridge and AvailBridge is supported'); // todo: support all ERC20 spending approval
    // }

    const evmApi = this.#koniState.getEvmApi(chain);
    const transactionConfig = await getERC20SpendingApprovalTx(spenderAddress, owner, contractAddress, evmApi, amount);

    return this.#koniState.transactionService.handleTransaction({
      errors: [],
      warnings: [],
      address: owner,
      chain,
      chainType: ChainType.EVM,
      transferNativeAmount: '0',
      transaction: transactionConfig,
      data: params,
      resolveOnDone: true, // todo: double-check this for other transactions
      extrinsicType: ExtrinsicType.TOKEN_SPENDING_APPROVAL,
      isTransferAll: false
    });
  }

  /**
   * The conviction-locked alpha a transfer would carry to the recipient, still locked, so Send can ask first;
   * 0 when the transfer would be refused anyway — the submit says why (EXT-12)
   */
  private async getAlphaLockedToMove ({ from, netuid, to, toValidator, tokenSlug, value }: RequestAlphaLockedToMove): Promise<ResponseAlphaLockedToMove> {
    const tokenInfo = this.#koniState.chainService.getAssetBySlug(tokenSlug);
    const substrateApi = this.#koniState.getSubstrateApi(tokenInfo.originChain);
    const { lockedToMove, refusal } = await getAlphaTransferCheck({ substrateApi, from, to, netuid, hotkey: toValidator.split('___')[0], amount: value });

    return { lockedToMove: refusal ? '0' : lockedToMove.toFixed(0) };
  }

  private async makeTransfer (inputData: RequestSubmitTransfer): Promise<SWTransactionResponse> {
    const { chain, feeCustom, feeOption, from, metadata, to, tokenPayFeeSlug, tokenSlug, transferAll, transferBounceable, value } = inputData;
    const transferTokenInfo = this.#koniState.chainService.getAssetBySlug(tokenSlug);
    const errors = validateTransferRequest(transferTokenInfo, from, to, value, transferAll);
    const warnings: TransactionWarning[] = [];

    const nativeTokenInfo = this.#koniState.getNativeTokenInfo(chain);
    const nativeTokenSlug: string = nativeTokenInfo.slug;
    const isTransferNativeToken = nativeTokenSlug === tokenSlug;
    const isTransferLocalTokenAndPayThatTokenAsFee = !isTransferNativeToken && tokenPayFeeSlug === tokenSlug;
    const isCustomTokenPayFeeAssetHub = tokenPayFeeSlug && !_isNativeTokenBySlug(tokenPayFeeSlug) && _SUPPORT_TOKEN_PAY_FEE_GROUP.assetHub.includes(chain);
    const isCustomTokenPayFeeHydration = tokenPayFeeSlug && !_isNativeTokenBySlug(tokenPayFeeSlug) && _SUPPORT_TOKEN_PAY_FEE_GROUP.hydration.includes(chain);
    const pairFrom = keyring.getPair(from);
    const isSubstrateECDSATransaction = pairFrom.meta.isSubstrateECDSA;

    const extrinsicType = isTransferNativeToken ? ExtrinsicType.TRANSFER_BALANCE : ExtrinsicType.TRANSFER_TOKEN;
    let chainType = ChainType.SUBSTRATE;

    const transferAmount: AmountData = { value: '0', symbol: _getAssetSymbol(transferTokenInfo), decimals: _getAssetDecimals(transferTokenInfo) };

    let transaction: SWTransaction['transaction'] | null | undefined;
    let overrideFeeCustom: FeeCustom | undefined;

    const transferTokenAvailable = await this.getAddressTransferableBalance({ address: from, networkKey: chain, token: tokenSlug, extrinsicType });

    try {
      if (isEthereumAddress(from) && isEthereumAddress(to) && _isTokenTransferredByEvm(transferTokenInfo) && !isSubstrateECDSATransaction) {
        chainType = ChainType.EVM;
        const txVal: string = transferAll ? transferTokenAvailable.value : (value || '0');
        const evmApi = this.#koniState.getEvmApi(chain);
        const feeInfo = await this.#koniState.feeService.subscribeChainFee(getId(), chain, 'evm');

        // todo: refactor: merge getERC20TransactionObject & getEVMTransactionObject
        // Estimate with EVM API
        if (_isTokenEvmSmartContract(transferTokenInfo) || _isLocalToken(transferTokenInfo)) {
          [
            transaction,
            transferAmount.value
          ] = await getERC20TransactionObject({
            assetAddress: _getContractAddressOfToken(transferTokenInfo),
            chain,
            evmApi,
            feeCustom,
            feeInfo,
            feeOption,
            from,
            to,
            transferAll,
            value: txVal
          });
        } else {
          [
            transaction,
            transferAmount.value
          ] = await getEVMTransactionObject({
            chain,
            evmApi,
            feeCustom,
            feeInfo,
            feeOption,
            from,
            to,
            transferAll,
            value: txVal
          });
        }
      } else if (_isMantaZkAsset(transferTokenInfo)) {
        transaction = undefined;
        transferAmount.value = '0';
      } else if (isTonAddress(from) && isTonAddress(to) && _isTokenTransferredByTon(transferTokenInfo)) {
        chainType = ChainType.TON;
        const tonApi = this.#koniState.getTonApi(chain);

        [transaction, transferAmount.value] = await createTonTransaction({
          tokenInfo: transferTokenInfo,
          from,
          to,
          networkKey: chain,
          value: value || '0',
          transferAll: !!transferAll, // currently not used
          tonApi
        });
      } else if (isCardanoAddress(from) && isCardanoAddress(to) && _isTokenTransferredByCardano(transferTokenInfo)) {
        chainType = ChainType.CARDANO;
        const cardanoApi = this.#koniState.getCardanoApi(chain);

        [transaction, transferAmount.value] = await createCardanoTransaction({
          tokenInfo: transferTokenInfo,
          from,
          to,
          networkKey: chain,
          value: value || '0',
          cardanoTtlOffset: DEFAULT_CARDANO_TTL_OFFSET,
          transferAll: !!transferAll,
          cardanoApi,
          nativeTokenInfo
        });
      } else if (isBitcoinAddress(from) && isBitcoinAddress(to) && _isTokenTransferredByBitcoin(transferTokenInfo)) {
        // Note: Currently supports transferring only the native token, Bitcoin.
        chainType = ChainType.BITCOIN;
        const chainInfo = this.#koniState.getChainInfo(chain);

        const network = chainInfo.isTestnet ? bitcoin.networks.testnet : bitcoin.networks.bitcoin;
        const txVal: string = transferAll ? transferTokenAvailable.value : (value || '0');
        const bitcoinApi = this.#koniState.getBitcoinApi(chain);
        const feeInfo = await this.#koniState.feeService.subscribeChainFee(getId(), chain, 'bitcoin');
        let calculatedBitcoinFeeRate: string | undefined;

        [transaction, transferAmount.value, calculatedBitcoinFeeRate] = await createBitcoinTransaction({ bitcoinApi,
          chain,
          from,
          feeInfo,
          to,
          transferAll: !!transferAll,
          value: txVal,
          network: network });

        if (calculatedBitcoinFeeRate) {
          const feeRate = parseFloat(calculatedBitcoinFeeRate);

          if (!isNaN(feeRate)) {
            overrideFeeCustom = { feeRate };
          }
        }

        // TODO: This is a hotfix until transferMax for Bitcoin is supported.
        if (transferAll) {
          inputData.value = transferAmount.value;
        }

        console.log('PSPT transaction', transaction.toHex());
      } else {
        const substrateApi = this.#koniState.getSubstrateApi(chain);
        const alphaMetadata = _TRANSFER_CHAIN_GROUP.bittensor.includes(chain) && metadata ? metadata as AlphaTokenTransferMetadata : undefined;

        // A Bittensor alpha transfer names both validators: a missing one would encode as the all-zero hotkey
        if (alphaMetadata && (!alphaMetadata.fromValidator || !alphaMetadata.toValidator)) {
          return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
        }

        [transaction, transferAmount.value] = await createSubstrateExtrinsic({
          transferAll: !!transferAll,
          value: value || '0',
          from: from,
          networkKey: chain,
          tokenInfo: transferTokenInfo,
          to: to,
          substrateApi,
          metadata
        });

        // Bittensor alpha: what the chain would refuse only inside the block, with the fee paid (EXT-12)
        if (alphaMetadata) {
          errors.push(...await validateAlphaTransfer({
            substrateApi,
            from,
            to,
            netuid: alphaMetadata.netuid,
            hotkey: alphaMetadata.toValidator.split('___')[0],
            amount: transferAmount.value,
            decimals: _getAssetDecimals(transferTokenInfo),
            symbol: _getAssetSymbol(transferTokenInfo)
          }));
        }

        if (_SUPPORT_TOKEN_PAY_FEE_GROUP.hydration.includes(chain)) {
          const hydrationFeeAssetId = tokenPayFeeSlug && this.#koniState.chainService.getAssetBySlug(tokenPayFeeSlug).metadata?.assetId;
          const _feeSetting = await substrateApi.api.query.multiTransactionPayment?.accountCurrencyMap(from);
          const feeSetting = _feeSetting.toPrimitive() as number | null;

          transaction = batchExtrinsicSetFeeHydration(substrateApi, transaction, feeSetting, hydrationFeeAssetId);
        }
      }
    } catch (e) {
      const error = e as Error;

      if (error.message.includes('transfer amount exceeds balance')) {
        error.message = t('bg.koni.handler.Extension.insufficientBalance');
      }

      throw error;
    }

    const transferNativeAmount = isTransferNativeToken ? transferAmount.value : '0';

    const additionalValidator = async (inputTransaction: SWTransactionResponse): Promise<void> => {
      let senderSendingTokenTransferable: bigint | undefined;
      let receiverSystemAccountInfo: FrameSystemAccountInfo | undefined;

      if (chainType !== ChainType.SUBSTRATE) {
        return undefined;
      }

      // Check enough free local to pay fee local
      if (isCustomTokenPayFeeAssetHub || isCustomTokenPayFeeHydration) {
        const nonNativeFee = BigInt(inputTransaction.estimateFee?.value || '0'); // todo: estimateFee should be must-have, need to refactor interface
        const nonNativeTokenPayFeeInfo = await this.#koniState.balanceService.getTokensHasBalance(reformatAddress(from), chain, tokenPayFeeSlug);
        const nonNativeTokenPayFeeBalance = BigInt(nonNativeTokenPayFeeInfo[tokenPayFeeSlug]?.free || '0');

        if (nonNativeFee > nonNativeTokenPayFeeBalance) {
          inputTransaction.errors.push(new TransactionError(BasicTxErrorType.NOT_ENOUGH_BALANCE));
        }
      }

      // Check ed for sender
      if (!isTransferNativeToken) {
        const [_senderSendingTokenTransferable, _receiverNativeTotal] = await Promise.all([
          this.getAddressTransferableBalance({ address: from, networkKey: chain, token: tokenSlug, extrinsicType }),
          this.getAddressTotalBalance({ address: to, networkKey: chain, token: nativeTokenSlug, extrinsicType: ExtrinsicType.TRANSFER_BALANCE })
        ]);

        senderSendingTokenTransferable = BigInt(_senderSendingTokenTransferable.value);
        receiverSystemAccountInfo = _receiverNativeTotal.metadata as FrameSystemAccountInfo;
      }

      const { value: _receiverSendingTokenKeepAliveBalance } = await this.getAddressTotalBalance({ address: to, networkKey: chain, token: tokenSlug, extrinsicType }); // todo: shouldn't be just transferable, locked also counts
      const receiverSendingTokenKeepAliveBalance = BigInt(_receiverSendingTokenKeepAliveBalance);

      const amount = BigInt(transferAmount.value);

      const substrateApi = this.#koniState.getSubstrateApi(chain);
      const sufficientChain = this.#koniState.chainService.value.sufficientChains;

      const isSendingTokenSufficient = await _isSufficientToken(transferTokenInfo, substrateApi, sufficientChain);

      const [warnings, errors] = additionalValidateTransferForRecipient(transferTokenInfo, nativeTokenInfo, extrinsicType, receiverSendingTokenKeepAliveBalance, amount, senderSendingTokenTransferable, receiverSystemAccountInfo, isSendingTokenSufficient);

      warnings.length && inputTransaction.warnings.push(...warnings);
      errors.length && inputTransaction.errors.push(...errors);
    };

    const ignoreWarnings: BasicTxWarningCode[] = [];

    if (transferAll) {
      ignoreWarnings.push(BasicTxWarningCode.NOT_ENOUGH_EXISTENTIAL_DEPOSIT);
    }

    if (transferBounceable) {
      ignoreWarnings.push(BasicTxWarningCode.IS_BOUNCEABLE_ADDRESS);
    }

    return this.#koniState.transactionService.handleTransaction({
      errors,
      warnings,
      address: from,
      chain,
      feeCustom: overrideFeeCustom || feeCustom,
      feeOption: overrideFeeCustom ? 'custom' : feeOption,
      tokenPayFeeSlug,
      chainType,
      transferNativeAmount,
      transaction,
      data: inputData,
      extrinsicType,
      ignoreWarnings,
      isTransferAll: isTransferNativeToken ? transferAll : false,
      isTransferLocalTokenAndPayThatTokenAsFee,
      edAsWarning: isTransferNativeToken,
      additionalValidator: additionalValidator
    });
  }

  private async makeCrossChainTransfer (inputData: RequestCrossChainTransfer): Promise<SWTransactionResponse> {
    const { destinationNetworkKey, feeCustom, feeOption, from, isPassConfirmation, originNetworkKey, to, tokenPayFeeSlug, tokenSlug, transferAll, transferBounceable, value } = inputData;

    const originTokenInfo = this.#koniState.getAssetBySlug(tokenSlug);
    const destinationTokenInfo = this.#koniState.getXcmEqualAssetByChain(destinationNetworkKey, tokenSlug);

    const destinationNativeTokenInfo = this.#koniState.getNativeTokenInfo(destinationNetworkKey);
    const destinationNativeTokenSlug: string = destinationNativeTokenInfo.slug;

    const [errors, fromKeyPair] = validateXcmTransferRequest(destinationTokenInfo, from, value);
    let extrinsic: SubmittableExtrinsic<'promise'> | TransactionConfig | undefined | null;

    if (errors.length > 0) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors(errors);
    }

    const chainInfoMap = this.#koniState.getChainInfoMap();
    const isAvailBridgeFromEvm = _isPureEvmChain(chainInfoMap[originNetworkKey]) && isAvailChainBridge(destinationNetworkKey);
    const isAvailBridgeFromAvail = isAvailChainBridge(originNetworkKey) && _isPureEvmChain(chainInfoMap[destinationNetworkKey]);
    const isSnowBridgeEvmTransfer = _isPureEvmChain(chainInfoMap[originNetworkKey]) && _isSnowBridgeXcm(chainInfoMap[originNetworkKey], chainInfoMap[destinationNetworkKey]) && !isAvailBridgeFromEvm;
    const isPolygonBridgeTransfer = _isPolygonChainBridge(originNetworkKey, destinationNetworkKey);
    const isPosBridgeTransfer = _isPosChainBridge(originNetworkKey, destinationNetworkKey);
    const isAcrossBridgeTransfer = _isAcrossChainBridge(originNetworkKey, destinationNetworkKey);
    const isBittensorBridgeTransfer = _isBittensorToSubtensorBridge(originNetworkKey, destinationNetworkKey);
    const isSubtensorEvmBridgeTransfer = _isSubtensorToBittensorBridge(originNetworkKey, destinationNetworkKey);

    const extrinsicType = ExtrinsicType.TRANSFER_XCM;
    const isSubstrateParaspellXcm = !(isAvailBridgeFromEvm || isAvailBridgeFromAvail || isSnowBridgeEvmTransfer || isPolygonBridgeTransfer || isPosBridgeTransfer || isAcrossBridgeTransfer || isBittensorBridgeTransfer || isSubtensorEvmBridgeTransfer);

    // Bail out before building anything: on a cross-consensus route the wrong flavour of a token
    // (local instead of bridged) is accepted by the origin but trapped on the destination.
    if (isSubstrateParaspellXcm && destinationTokenInfo) {
      const isCurrencySupported = await isXcmCurrencySupported(chainInfoMap[originTokenInfo.originChain], chainInfoMap[destinationTokenInfo.originChain], originTokenInfo);

      if (!isCurrencySupported) {
        return this.#koniState.transactionService.generateBeforeHandleResponseErrors([
          new TransactionError(BasicTxErrorType.UNSUPPORTED, t('bg.TRANSACTION.core.validation.transfer.tokenCannotBeBridgedToNetwork', {
            replace: {
              symbol: originTokenInfo.symbol,
              originChainName: chainInfoMap[originTokenInfo.originChain].name,
              destinationChainName: chainInfoMap[destinationTokenInfo.originChain].name
            }
          }))
        ]);
      }
    }

    const isTransferNative = this.#koniState.getNativeTokenInfo(originNetworkKey).slug === tokenSlug;
    const isTransferLocalTokenAndPayThatTokenAsFee = !isTransferNative && tokenSlug === tokenPayFeeSlug;

    let xcmFeeDryRun: string | undefined;
    const xcmDestinationFee: AmountData = {
      symbol: destinationTokenInfo?.symbol || '',
      decimals: destinationTokenInfo?.decimals || 0,
      value: '0'
    };

    let additionalValidator: undefined | ((inputTransaction: SWTransactionResponse) => Promise<void>);
    let eventsHandler: undefined | ((eventEmitter: TransactionEmitter) => void);

    if (fromKeyPair && destinationTokenInfo) {
      const evmApi = this.#koniState.getEvmApi(originNetworkKey);
      const substrateApi = this.#koniState.getSubstrateApi(originNetworkKey);

      let funcCreateExtrinsic: FunctionCreateXcmExtrinsic;
      let type: FeeChainType;

      if (isPosBridgeTransfer || isPolygonBridgeTransfer) {
        funcCreateExtrinsic = createPolygonBridgeExtrinsic;
        type = 'evm';
      } else if (isSubtensorEvmBridgeTransfer) {
        funcCreateExtrinsic = createSubtensorEvmToBittensorExtrinsic;
        type = 'evm';
      } else if (isAcrossBridgeTransfer) {
        funcCreateExtrinsic = createAcrossBridgeExtrinsic;
        type = 'evm';
      } else if (isSnowBridgeEvmTransfer) {
        funcCreateExtrinsic = createSnowBridgeExtrinsic;
        type = 'evm';
      } else if (isAvailBridgeFromEvm) {
        funcCreateExtrinsic = createAvailBridgeTxFromEth;
        type = 'evm';
      } else if (isBittensorBridgeTransfer) {
        funcCreateExtrinsic = createBittensorToSubtensorEvmExtrinsic;
        type = 'substrate';
      } else if (isAvailBridgeFromAvail) {
        funcCreateExtrinsic = createAvailBridgeExtrinsicFromAvail;
        type = 'substrate';
      } else {
        funcCreateExtrinsic = createXcmExtrinsicV2;
        type = 'substrate';
      }

      const feeInfo: FeeInfo = await this.#koniState.feeService.subscribeChainFee(getId(), originNetworkKey, type);

      const params: CreateXcmExtrinsicProps = {
        destinationTokenInfo,
        originTokenInfo,
        sendingValue: value,
        sender: from,
        recipient: to,
        destinationChain: chainInfoMap[destinationTokenInfo.originChain],
        originChain: chainInfoMap[originTokenInfo.originChain],
        substrateApi,
        evmApi,
        feeCustom,
        feeOption,
        feeInfo,
        transferAll
      };

      extrinsic = await funcCreateExtrinsic(params);

      if (isSubstrateParaspellXcm) {
        const xcmFeeInfo = await estimateXcmFee({
          fromChainInfo: params.originChain,
          fromTokenInfo: params.originTokenInfo,
          toChainInfo: params.destinationChain,
          recipient: params.recipient,
          sender: params.sender,
          value: params.sendingValue
        });

        // todo: refactor name
        // todo: check to use full interface to has full AmountData, include symbol, decimal
        xcmFeeDryRun = xcmFeeInfo?.origin.fee || '0';
        xcmDestinationFee.value = xcmFeeInfo?.destination.fee || '0';
      }

      if (isAcrossBridgeTransfer) {
        const data = await getAcrossQuote(params);
        const metadata = data.metadata as AcrossQuote;

        inputData.metadata = {
          amountOut: metadata.outputAmount,
          rate: metadata.rate,
          destChainSlug: destinationTokenInfo.slug
        };
      }

      if (_SUPPORT_TOKEN_PAY_FEE_GROUP.hydration.includes(originNetworkKey)) {
        const hydrationFeeAssetId = tokenPayFeeSlug && this.#koniState.chainService.getAssetBySlug(tokenPayFeeSlug).metadata?.assetId;
        const _feeSetting = await substrateApi.api.query.multiTransactionPayment?.accountCurrencyMap(from);
        const feeSetting = _feeSetting.toPrimitive() as number | null;
        const _extrinsic = extrinsic as SubmittableExtrinsic<'promise'> | null;

        extrinsic = batchExtrinsicSetFeeHydration(substrateApi, _extrinsic, feeSetting, hydrationFeeAssetId);
      }

      additionalValidator = async (inputTransaction: SWTransactionResponse): Promise<void> => {
        // hotfix xcm mythos to mythos chain
        const mythosError = validateXcmMinAmountToMythos(destinationNetworkKey, destinationTokenInfo.slug, value);

        if (mythosError) {
          inputTransaction.errors.push(mythosError);
        }

        let isSendingTokenSufficient = false;
        let receiverSystemAccountInfo: FrameSystemAccountInfo | undefined;

        if (_isChainSubstrateCompatible(chainInfoMap[destinationNetworkKey])) {
          const setting = { visible: true };

          await this.#koniState.chainService.updateAssetSetting(destinationTokenInfo.slug, setting, true);

          const { value: _senderTransferable } = await this.getAddressTransferableBalance({
            address: from,
            networkKey: originNetworkKey,
            token: originTokenInfo.slug
          });
          const senderTransferable = BigInt(_senderTransferable);

          const sendingAmount = BigInt(value);

          const { value: _receiverDestinationTokenKeepAliveBalance } = await this.getAddressTotalBalance({
            address: to,
            networkKey: destinationNetworkKey,
            token: destinationTokenInfo.slug,
            extrinsicType
          });
          const receiverDestinationTokenKeepAliveBalance = BigInt(_receiverDestinationTokenKeepAliveBalance);

          if (!_isNativeToken(destinationTokenInfo)) {
            const _receiverNativeTotal = await this.getAddressTotalBalance({
              address: to,
              networkKey: destinationNetworkKey,
              token: destinationNativeTokenSlug,
              extrinsicType
            });

            receiverSystemAccountInfo = _receiverNativeTotal.metadata as FrameSystemAccountInfo;
          }

          const substrateApi = this.#koniState.getSubstrateApi(destinationNetworkKey);
          const sufficientChain = this.#koniState.chainService.value.sufficientChains;

          isSendingTokenSufficient = await _isSufficientToken(destinationTokenInfo, substrateApi, sufficientChain);

          const [warning, error] = additionalValidateTransferForRecipient(
            destinationTokenInfo,
            destinationNativeTokenInfo,
            extrinsicType,
            receiverDestinationTokenKeepAliveBalance,
            sendingAmount,
            senderTransferable, // different from sendingTokenInfo being passed in
            receiverSystemAccountInfo,
            isSendingTokenSufficient
          );

          warning.length && inputTransaction.warnings.push(...warning);
          error.length && inputTransaction.errors.push(...error);
        }

        if (isSubstrateParaspellXcm) {
          const isDryRunSuccess = await dryRunXcmExtrinsicV2(params, false);

          if (!isDryRunSuccess) {
            inputTransaction.errors.push(new TransactionError(BasicTxErrorType.UNABLE_TO_SEND, 'Unable to perform transaction. Select another token or destination chain and try again'));
          }
        }
      };

      eventsHandler = (eventEmitter: TransactionEmitter) => {
        eventEmitter.on('send', () => {
          try {
            const dest = keyring.getPair(to);

            if (dest) {
              this.updateAssetSetting({
                autoEnableNativeToken: false,
                tokenSlug: destinationTokenInfo.slug,
                assetSetting: { visible: true }
              }).catch(console.error);
            }
          } catch (e) {
          }
        });
      };
    }

    const ignoreWarnings: BasicTxWarningCode[] = [];

    if (transferAll) {
      ignoreWarnings.push(BasicTxWarningCode.NOT_ENOUGH_EXISTENTIAL_DEPOSIT);
    }

    if (transferBounceable) {
      ignoreWarnings.push(BasicTxWarningCode.IS_BOUNCEABLE_ADDRESS);
    }

    return await this.#koniState.transactionService.handleTransaction({
      url: EXTENSION_REQUEST_URL,
      address: from,
      chain: originNetworkKey,
      transaction: extrinsic,
      data: inputData,
      extrinsicType,
      chainType: !isSnowBridgeEvmTransfer && !isAvailBridgeFromEvm && !isPolygonBridgeTransfer && !isPosBridgeTransfer && !isAcrossBridgeTransfer && !isSubtensorEvmBridgeTransfer ? ChainType.SUBSTRATE : ChainType.EVM,
      transferNativeAmount: _isNativeToken(originTokenInfo) ? value : '0',
      ignoreWarnings,
      tokenPayFeeSlug,
      isTransferAll: transferAll,
      isTransferLocalTokenAndPayThatTokenAsFee,
      isPassConfirmation,
      xcmFeeDryRun,
      xcmDestinationFee,
      errors,
      additionalValidator: additionalValidator,
      eventsHandler: eventsHandler
    });
  }

  private async makeBitcoinDappTransferConfirmation (inputData: RequestSubmitTransferWithId): Promise<SWTransactionResponse> {
    const { chain, feeCustom, feeOption, from, id, to, tokenSlug, transferAll, value } = inputData;
    const transferTokenInfo = this.#koniState.chainService.getAssetBySlug(tokenSlug);
    const errors = validateTransferRequest(transferTokenInfo, from, to, value, transferAll);
    const warnings: TransactionWarning[] = [];

    const chainInfo = this.#koniState.getChainInfo(chain);
    const nativeTokenInfo = this.#koniState.getNativeTokenInfo(chain);
    const nativeTokenSlug: string = nativeTokenInfo.slug;
    const isTransferNativeToken = nativeTokenSlug === tokenSlug;
    let chainType = ChainType.BITCOIN;

    const tokenBaseAmount: AmountData = { value: '0', symbol: transferTokenInfo.symbol, decimals: transferTokenInfo.decimals || 0 };
    const transferAmount: AmountData = { ...tokenBaseAmount };

    let transaction: Psbt | undefined;
    let overrideFeeCustom: FeeCustom | undefined;
    let calculatedBitcoinFeeRate: string | undefined;

    // Get native token amount
    const freeBalance = await this.getAddressTransferableBalance({ address: from, networkKey: chain, token: tokenSlug });

    const txVal: string = transferAll ? freeBalance.value : (value || '0');

    try {
      if (_isChainBitcoinCompatible(chainInfo)) {
        chainType = ChainType.BITCOIN;

        const bitcoinApi = this.#koniState.getBitcoinApi(chain); // Get Bitcoin API map
        const network = chainInfo.isTestnet ? bitcoin.networks.testnet : bitcoin.networks.bitcoin;

        const feeInfo = await this.#koniState.feeService.subscribeChainFee(getId(), chain, 'bitcoin');

        [transaction, transferAmount.value, calculatedBitcoinFeeRate] = await createBitcoinTransaction({ bitcoinApi,
          chain,
          from,
          feeInfo,
          to,
          transferAll: transferAll,
          value: txVal,
          network: network });

        if (calculatedBitcoinFeeRate) {
          const feeRate = parseFloat(calculatedBitcoinFeeRate);

          if (!isNaN(feeRate)) {
            overrideFeeCustom = { feeRate };
          }
        }
      }
    } catch (e) {
      const error = e as Error;

      if (error.message.includes('transfer amount exceeds balance')) {
        error.message = t('bg.koni.handler.Extension.insufficientBalance');
      }

      throw error;
    }

    const transferNativeAmount = isTransferNativeToken ? transferAmount.value : '0';

    return this.#koniState.transactionService.handleTransactionAfterConfirmation({
      id,
      errors,
      warnings,
      address: from,
      chain: chain,
      feeCustom: overrideFeeCustom || feeCustom,
      feeOption: overrideFeeCustom ? 'custom' : feeOption,
      chainType,
      transferNativeAmount,
      transaction,
      data: inputData,
      extrinsicType: isTransferNativeToken ? ExtrinsicType.TRANSFER_BALANCE : ExtrinsicType.TRANSFER_TOKEN,
      ignoreWarnings: [],
      isTransferAll: isTransferNativeToken ? transferAll : false,
      edAsWarning: isTransferNativeToken
    });
  }

  private async makePsbtTransferAfterConfirmation (inputData_: RequestSubmitSignPsbtTransfer): Promise<SWTransactionResponse> {
    const { chain, from, id, psbt, tokenSlug, txInput, txOutput, value } = inputData_;
    let inputAmount = new BigN(0);
    const transferTokenInfo = this.#koniState.chainService.getAssetBySlug(tokenSlug);
    const totalUtxoInput = txInput.reduce((total, { address, amount }) => {
      if (!address || !amount) {
        return total;
      }

      if (isSameAddress(address, from)) {
        inputAmount = new BigN(amount);
      }

      return total.plus(new BigN(amount || 0));
    }, new BigN(0));

    const totalUtxoOutput = txOutput.reduce((total, { address, amount }) => {
      if (!address || !amount) {
        return total;
      }

      return total.plus(new BigN(amount));
    }, new BigN(0));

    const estimateFeeValue = totalUtxoInput.minus(totalUtxoOutput).toString();
    const errors = validateTransferRequest(transferTokenInfo, from, txOutput[0]?.address || '', value, false);

    const warnings: TransactionWarning[] = [];

    const chainInfo = this.#koniState.getChainInfo(chain);
    const { decimals, symbol } = _getChainNativeTokenBasicInfo(chainInfo);
    const estimateFee: FeeData = {
      symbol,
      decimals,
      value: estimateFeeValue,
      tooHigh: false
    };

    const nativeTokenInfo = this.#koniState.getNativeTokenInfo(chain);
    const nativeTokenSlug: string = nativeTokenInfo.slug;
    const isTransferNativeToken = nativeTokenSlug === tokenSlug;
    const chainType = ChainType.BITCOIN;
    const bitcoinNetwork = chainInfo.isTestnet ? bitcoin.networks.testnet : bitcoin.networks.bitcoin;
    const psbtGenerate = bitcoin.Psbt.fromHex(psbt, { network: bitcoinNetwork });

    const tokenBaseAmount: AmountData = { value: inputData_.value, symbol: transferTokenInfo.symbol, decimals: transferTokenInfo.decimals || 0 };
    const transferAmount: AmountData = { ...tokenBaseAmount };

    // Get native token amount
    const freeBalance = await this.getAddressTransferableBalance({ address: from, networkKey: chain, token: tokenSlug });

    if (new BigN(freeBalance.value).lt(inputAmount)) {
      throw new Error(t('bg.koni.handler.Extension.insufficientBalance'));
    }

    const transferNativeAmount = isTransferNativeToken ? transferAmount.value : '0';

    return this.#koniState.transactionService.handleTransactionAfterConfirmation({
      id,
      errors,
      warnings,
      address: from,
      chain: chain,
      estimateFee,
      chainType,
      transferNativeAmount,
      transaction: psbtGenerate,
      data: inputData_,
      extrinsicType: isTransferNativeToken ? ExtrinsicType.TRANSFER_BALANCE : ExtrinsicType.TRANSFER_TOKEN,
      ignoreWarnings: [],
      isTransferAll: false,
      edAsWarning: isTransferNativeToken,
      skipFeeRecalculation: true
    });
  }

  private async getTokensCanPayFee (request: RequestGetTokensCanPayFee): Promise<TokenPayFeeInfo> {
    const { address: _address, chain, feeAmount } = request;
    const chainService = this.#koniState.chainService;
    const substrateApi = this.#koniState.getSubstrateApi(chain);
    const address = reformatAddress(_address);

    const tokensHasBalanceInfoMap = await this.#koniState.balanceService.getTokensHasBalance(address, chain);
    const nativeTokenInfo = chainService.getNativeTokenInfo(chain);
    const nativeBalanceInfo = {
      slug: nativeTokenInfo.slug,
      free: tokensHasBalanceInfoMap[nativeTokenInfo.slug]?.free || '0',
      rate: '1'
    } as TokenHasBalanceInfo;

    let tokensCanPayFee: TokenHasBalanceInfo[] = [nativeBalanceInfo];
    let defaultTokenSlug: string = nativeBalanceInfo.slug;

    if (_SUPPORT_TOKEN_PAY_FEE_GROUP.assetHub.includes(chain)) {
      tokensCanPayFee = await getAssetHubTokensCanPayFee({
        substrateApi,
        chainService,
        nativeTokenInfo,
        nativeBalanceInfo,
        tokensHasBalanceInfoMap,
        feeAmount
      });
    } else if (_SUPPORT_TOKEN_PAY_FEE_GROUP.hydration.includes(chain)) {
      const _assetId = await substrateApi.api.query.multiTransactionPayment.accountCurrencyMap(address);
      const assetId = _assetId.toPrimitive() as number | null;
      const hydrationAssets = this.#koniState.chainService.getHydrationAssetIdMap(chain);

      for (const [key, value] of Object.entries(hydrationAssets)) {
        if (assetId && assetId.toString() === value) {
          defaultTokenSlug = key;
          break;
        }
      }

      tokensCanPayFee = await getHydrationTokensCanPayFee({
        substrateApi,
        chainService,
        nativeTokenInfo,
        nativeBalanceInfo,
        tokensHasBalanceInfoMap,
        address,
        feeAmount
      });

      if (!tokensCanPayFee.map((token) => token.slug).includes(defaultTokenSlug)) {
        defaultTokenSlug = nativeBalanceInfo.slug;
      }
    }

    return {
      tokensCanPayFee,
      defaultTokenSlug
    };
  }

  private async getAmountForPair (request: RequestGetAmountForPair) {
    const { nativeTokenFeeAmount, nativeTokenSlug, toTokenSlug } = request;

    if (nativeTokenSlug === toTokenSlug) {
      return nativeTokenFeeAmount;
    }

    const nativeTokenInfo = this.#koniState.chainService.getAssetBySlug(nativeTokenSlug);
    const toTokenInfo = this.#koniState.chainService.getAssetBySlug(toTokenSlug);
    const substrateApi = this.#koniState.chainService.getSubstrateApi(nativeTokenInfo.originChain);

    return await calculateToAmountByReservePool(substrateApi.api, nativeTokenInfo, toTokenInfo, nativeTokenFeeAmount);
  }

  private async evmNftSubmitTransaction (inputData: NftTransactionRequest): Promise<SWTransactionResponse> {
    const { networkKey, params, recipientAddress, senderAddress } = inputData;
    const contractAddress = params.contractAddress as string;
    const tokenId = params.tokenId as string;

    if (UNSUPPORTED_TRANSFER_EVM_CHAIN_NAME.includes(networkKey)) {
      return await this.#koniState.transactionService.handleTransaction({
        address: senderAddress,
        chain: networkKey,
        chainType: ChainType.EVM,
        data: inputData,
        extrinsicType: ExtrinsicType.SEND_NFT,
        transaction: null,
        url: EXTENSION_REQUEST_URL
      });
    }

    const feeInfo = await this.#koniState.feeService.subscribeChainFee(getId(), networkKey, 'evm');
    const transaction = await getERC721Transaction(this.#koniState.getEvmApi(networkKey), networkKey, contractAddress, senderAddress, recipientAddress, tokenId, feeInfo);

    // this.addContact(recipientAddress);

    return await this.#koniState.transactionService.handleTransaction({
      address: senderAddress,
      chain: networkKey,
      chainType: ChainType.EVM,
      data: inputData,
      extrinsicType: ExtrinsicType.SEND_NFT,
      transaction,
      url: EXTENSION_REQUEST_URL
    });
  }

  private async upsertChain (data: _NetworkUpsertParams): Promise<boolean> {
    try {
      return await this.#koniState.upsertChainInfo(data);
    } catch (e) {
      console.error(e);

      return false;
    }
  }

  private removeCustomChain (networkKey: string): boolean {
    return this.#koniState.removeCustomChain(networkKey);
  }

  private disableChain (networkKey: string): Promise<boolean> {
    return this.#koniState.disableChain(networkKey);
  }

  private async enableChain ({ chainSlug, enableTokens }: EnableChainParams): Promise<boolean> {
    return await this.#koniState.enableChain(chainSlug, enableTokens);
  }

  private async enableChainWithPriorityAssets ({ chainSlug, enableTokens }: EnableChainParams): Promise<boolean> {
    return await this.#koniState.enableChainWithPriorityAssets(chainSlug, enableTokens);
  }

  private async reconnectChain (chainSlug: string): Promise<boolean> {
    return this.#koniState.chainService.reconnectChain(chainSlug);
  }

  private async validateNetwork ({ existedChainSlug,
    provider }: ValidateNetworkRequest): Promise<ValidateNetworkResponse> {
    return await this.#koniState.validateCustomChain(provider, existedChainSlug);
  }

  private resetDefaultNetwork (): boolean {
    return this.#koniState.resetDefaultChains();
  }

  private recoverDotSamaApi (networkKey: string): boolean {
    try {
      return this.#koniState.refreshSubstrateApi(networkKey);
    } catch (e) {
      console.error(e);

      return false;
    }
  }

  private async validateERC721Token (data: _ChainAsset): Promise<boolean> {
    const evmApi = this.#koniState.getEvmApi(data.originChain);
    const contractAddress = data.metadata?.contractAddress;
    const tokenContract = new evmApi.api.eth.Contract(_ERC721_ABI, contractAddress);

    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment,@typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
      const supports1155 = await tokenContract.methods.supportsInterface('0xd9b67a26').call().catch(() => false);

      if (supports1155) {
        return false;
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access,@typescript-eslint/no-unsafe-assignment
      const supports721 = await tokenContract.methods.supportsInterface('0x80ac58cd').call().catch(() => false);
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access,@typescript-eslint/no-unsafe-assignment
      const supportsMetadata = await tokenContract.methods.supportsInterface('0x5b5e139f').call().catch(() => false);

      if (supports721 || supportsMetadata) {
        return true;
      }

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      if (tokenContract.methods.ownerOf) {
        try {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
          await tokenContract.methods.ownerOf(1).call();

          return true;
        } catch (err: any) {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-call,@typescript-eslint/no-unsafe-member-access
          if (err.message?.includes('nonexistent token') || err.message?.includes('invalid token ID')) {
            return true;
          }
        }
      }

      return false;
    } catch (err) {
      const error = err as Error;

      return error.message.includes('index out of bounds');
    }
  }

  private async upsertCustomToken (data: _ChainAsset): Promise<ResponseNftImport> {
    try {
      if (data.assetType === _AssetType.ERC721) {
        const isCompatible = await this.validateERC721Token(data);

        if (!isCompatible) {
          return {
            success: false,
            error: 'incompatibleNFT'
          };
        }
      }

      await this.#koniState.upsertCustomToken(data);

      return {
        success: true,
        error: ''
      };
    } catch (e) {
      console.error(e);

      return {
        success: false,
        error: 'Error'
      };
    }
  }

  private async deleteCustomAsset (assetSlug: string) {
    const assetInfo = this.#koniState.getAssetBySlug(assetSlug);

    if (assetInfo && _isCustomAsset(assetSlug)) {
      if (_isAssetSmartContractNft(assetInfo)) { // check if deleting a smart contract NFT
        await this.#koniState.deleteNftCollection(assetInfo.originChain, _getContractAddressOfToken(assetInfo));
      }

      this.#koniState.deleteCustomAssets([assetSlug]);

      return true;
    }

    return false;
  }

  private async validateCustomAsset (data: _ValidateCustomAssetRequest): Promise<_ValidateCustomAssetResponse> {
    return await this.#koniState.validateCustomAsset(data);
  }

  private async getAddressTransferableBalance ({ address, extrinsicType, networkKey, token }: RequestFreeBalance): Promise<AmountData> {
    if (token && _MANTA_ZK_CHAIN_GROUP.includes(networkKey)) {
      const tokenInfo = this.#koniState.chainService.getAssetBySlug(token);

      if (tokenInfo.symbol.startsWith(_ZK_ASSET_PREFIX)) {
        return await this.#koniState.getMantaPayZkBalance(address, tokenInfo);
      }
    }

    return await this.#koniState.balanceService.getTransferableBalance(address, networkKey, token, extrinsicType);
  }

  private async getAddressAvailableBalanceByType ({ address, balanceType, extrinsicType, networkKey, token }: RequestAvailableBalanceByType): Promise<AmountData> {
    if (token && _MANTA_ZK_CHAIN_GROUP.includes(networkKey)) {
      const tokenInfo = this.#koniState.chainService.getAssetBySlug(token);

      if (tokenInfo.symbol.startsWith(_ZK_ASSET_PREFIX)) {
        return await this.#koniState.getMantaPayZkBalance(address, tokenInfo);
      }
    }

    return await this.#koniState.balanceService.getBalanceByType(address, networkKey, token, balanceType, extrinsicType);
  }

  private async getAddressTotalBalance ({ address, extrinsicType, networkKey, token }: RequestFreeBalance): Promise<AmountData> {
    return await this.#koniState.balanceService.getTotalBalance(address, networkKey, token, extrinsicType);
  }

  private async subscribeMaxTransferable (request: RequestSubscribeTransfer, id: string, port: chrome.runtime.Port): Promise<ResponseSubscribeTransfer> {
    const { address, chain, destChain: _destChain, feeCustom, feeOption, metadata, to, token, tokenPayFeeSlug, transferAll, value } = request;
    const cb = createSubscription<'pri(transfer.subscribe)'>(id, port);

    const transferTokenInfo = this.#koniState.chainService.getAssetBySlug(token);
    const isTransferLocalTokenAndPayThatTokenAsFee = !_isNativeToken(transferTokenInfo) && !!tokenPayFeeSlug && tokenPayFeeSlug === token;
    const isTransferNativeTokenAndPayLocalTokenAsFee = _isNativeToken(transferTokenInfo) && !!tokenPayFeeSlug && !_isNativeTokenBySlug(tokenPayFeeSlug);
    const srcToken = token ? this.#koniState.chainService.getAssetBySlug(token) : this.#koniState.chainService.getNativeTokenInfo(chain);
    const destToken = _destChain !== chain ? this.#koniState.getXcmEqualAssetByChain(_destChain, srcToken.slug) as _ChainAsset : srcToken;
    const srcChain = this.#koniState.chainService.getChainInfoByKey(chain);
    const destChain = this.#koniState.chainService.getChainInfoByKey(_destChain);
    const nativeToken = this.#koniState.chainService.getNativeTokenInfo(chain);
    const extrinsicType = srcChain.slug !== destChain.slug ? ExtrinsicType.TRANSFER_XCM : ExtrinsicType.TRANSFER_BALANCE;

    const freeBalanceSubject = new Subject<AmountData>();
    const feeSubject = new Subject<FeeInfo>();
    const feeChainType: FeeChainType = detectTransferTxType(srcToken, srcChain, destChain);

    if (!destToken) {
      throw new Error('Destination token not found');
    }

    const _request: CalculateMaxTransferable = {
      address: address,
      to: to,
      value, // todo: lazy subscribe to improve performance
      cardanoApi: this.#koniState.chainService.getCardanoApi(chain),
      destChain,
      destToken,
      evmApi: this.#koniState.chainService.getEvmApi(chain),
      feeCustom,
      feeOption,
      srcChain,
      srcToken,
      substrateApi: this.#koniState.chainService.getSubstrateApi(chain),
      tonApi: this.#koniState.chainService.getTonApi(chain),
      bitcoinApi: this.#koniState.chainService.getBitcoinApi(chain),
      isTransferLocalTokenAndPayThatTokenAsFee,
      isTransferNativeTokenAndPayLocalTokenAsFee,
      nativeToken,
      transferAll,
      metadata
    };

    const subscription = combineLatest({
      freeBalance: freeBalanceSubject,
      fee: feeSubject
    })
      .subscribe({
        next: ({ fee, freeBalance }) => {
          calculateMaxTransferable(id, _request, freeBalance, fee)
            .then(cb)
            .catch(console.error);
        }
      });

    const [unsubBalance, freeBalance] = await (async () => {
      try {
        return await this.#koniState.balanceService.subscribeBalance(address, chain, token, BalanceType.TRANSFERABLE, extrinsicType, (data) => {
          freeBalanceSubject.next(data); // Must be called after subscription
        });
      } catch (e) {
        const fallBackValue: AmountData = {
          value: '0',
          decimals: srcToken.decimals || 0,
          symbol: srcToken.symbol
        };

        freeBalanceSubject.next(fallBackValue);

        return [noop, fallBackValue];
      }
    })();

    const fee = await this.#koniState.feeService.subscribeChainFee(id, chain, feeChainType, (data) => {
      feeSubject.next(data); // Must be called after subscription
    });

    const unsub = () => {
      subscription.unsubscribe();
      unsubBalance();
      this.#koniState.feeService.unsubscribeChainFee(id, chain, feeChainType);
    };

    this.createUnsubscriptionHandle(
      id,
      unsub
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return calculateMaxTransferable(id, _request, freeBalance, fee);
  }

  private async subscribeTransferableWhenConfirmation ({ address, chain, feeCustom, feeOption: _feeOptions, to, token, value }: RequestSubscribeTransfer, id: string, port: chrome.runtime.Port): Promise<ResponseSubscribeTransferConfirmation> {
    const cb = createSubscription<'pri(transfer.confirmation.subscribe)'>(id, port);
    const freeBalanceSubject = new Subject<AmountData>();
    const feeSubject = new Subject<BitcoinFeeInfo>();
    const feeType: FeeChainType = 'bitcoin';
    let error: string | undefined;

    const convertData = async (freeBalance: AmountData, fee: BitcoinFeeInfo, feeOption?: FeeOption, feeCustom?: FeeCustom): Promise<ResponseSubscribeTransferConfirmation> => {
      let estimatedFee = '0';
      let feeOptions: BitcoinFeeDetail | null = null;
      const amount = parseInt(value || '0');
      const neededUtxos = [];
      let sum = new BigN(0);
      let sizeInfo = null;

      try {
        const _fee = fee;
        const _feeCustom = feeCustom as BitcoinFeeRate;
        const combineFee = combineBitcoinFee(_fee, _feeOptions, _feeCustom);
        const bitcoinApi = this.#koniState.chainService.getBitcoinApi(chain);
        let utxos = await getTransferableBitcoinUtxos(bitcoinApi, address);

        const recipients = [address, to || address];

        utxos = utxos.sort((a, b) => b.value - a.value);
        const filteredUtxos = filterUneconomicalUtxos({
          utxos,
          feeRate: combineFee.feeRate,
          recipients,
          sender: address
        });

        for (const utxo of filteredUtxos) {
          sizeInfo = getSizeInfo({
            inputLength: neededUtxos.length,
            sender: address,
            recipients
          });

          const currentValue = new BigN(amount).plus(Math.ceil(sizeInfo.txVBytes * combineFee.feeRate));

          if (sum.gte(currentValue)) {
            break;
          }

          sum = sum.plus(utxo.value);
          neededUtxos.push(utxo);
        }

        // re calculate
        sizeInfo = getSizeInfo({
          inputLength: neededUtxos.length,
          sender: address,
          recipients
        });

        if (!sizeInfo) {
          sizeInfo = getSizeInfo({
            inputLength: utxos.length || 1,
            sender: address,
            recipients
          });
        }

        estimatedFee = Math.ceil(sizeInfo.txVBytes * combineFee.feeRate).toString();

        const amountLeft = sum.minus(amount).minus(new BigN(estimatedFee));

        if (amountLeft.lte(0)) {
          error = 'Insufficient balance';
        } else {
          const senderAddressInfo = getBitcoinAddressInfo(address);
          const dustLimit = BTC_DUST_AMOUNT[senderAddressInfo.type] || 546;

          if (amountLeft.lte(dustLimit)) {
            sizeInfo = getSizeInfo({
              inputLength: neededUtxos.length,
              sender: address,
              recipients: [to || address]
            });
            estimatedFee = sum.minus(amount).toString();
          }
        }

        feeOptions = {
          ...fee,
          vSize: sizeInfo.txVBytes,
          estimatedFee
        };
      } catch (e) {
        feeOptions = {
          ...fee,
          estimatedFee,
          vSize: 0
        };

        error = (e as Error).message || e as string;
        console.warn('Unable to estimate fee', e);
      }

      return {
        feeOptions: feeOptions as FeeDetail,
        feeType,
        error,
        id,
        maxTransferableWithoutFee: freeBalance.value
      };
    };

    const subscription = combineLatest({
      freeBalance: freeBalanceSubject,
      fee: feeSubject
    })
      .subscribe({
        next: ({ fee, freeBalance }) => {
          convertData(freeBalance, fee, _feeOptions, feeCustom)
            .then(cb)
            .catch(console.error);
        }
      });

    const [unsubBalance, freeBalance] = await this.#koniState.balanceService.subscribeBalance(address, chain, token, BalanceType.TRANSFERABLE, ExtrinsicType.TRANSFER_BALANCE, (data) => {
      freeBalanceSubject.next(data); // Must be called after subscription
    });

    const fee = await this.#koniState.feeService.subscribeChainFee(id, chain, feeType, (data) => {
      feeSubject.next(data as BitcoinFeeInfo); // Must be called after subscription
    });

    const unsub = () => {
      subscription.unsubscribe();
      unsubBalance();
      this.#koniState.feeService.unsubscribeChainFee(id, chain, feeType);
    };

    this.createUnsubscriptionHandle(
      id,
      unsub
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return convertData(freeBalance, fee as BitcoinFeeInfo, _feeOptions, feeCustom);
  }

  private async subscribeAddressTransferableBalance ({ address, extrinsicType, networkKey, token }: RequestFreeBalance, id: string, port: chrome.runtime.Port): Promise<AmountData> {
    const cb = createSubscription<'pri(freeBalance.subscribe)'>(id, port);

    const convertData = (data: AmountData): AmountDataWithId => {
      return ({ ...data, id });
    };

    const _cb = (data: AmountData) => {
      // eslint-disable-next-line node/no-callback-literal
      cb(convertData(data));
    };

    const [unsub, currentFreeBalance] = await this.#koniState.balanceService.subscribeTransferableBalance(address, networkKey, token, extrinsicType, _cb);

    this.createUnsubscriptionHandle(
      id,
      unsub
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return convertData(currentFreeBalance);
  }

  private async subscribeAddressAvailableBalanceByType ({ address, balanceType, extrinsicType, networkKey, token }: RequestAvailableBalanceByType, id: string, port: chrome.runtime.Port): Promise<AmountData> {
    const cb = createSubscription<'pri(availableBalance.subscribeBalanceByType)'>(id, port);

    const convertData = (data: AmountData): AmountDataWithId => {
      return ({ ...data, id });
    };

    const _cb = (data: AmountData) => {
      // eslint-disable-next-line node/no-callback-literal
      cb(convertData(data));
    };

    const [unsub, currentFreeBalance] = await this.#koniState.balanceService.subscribeBalanceByType(address, networkKey, token, balanceType, extrinsicType, _cb);

    this.createUnsubscriptionHandle(
      id,
      unsub
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return convertData(currentFreeBalance);
  }

  private async substrateNftSubmitTransaction (inputData: NftTransactionRequest): Promise<NftTransactionResponse> {
    const { params, recipientAddress, senderAddress } = inputData;
    const isSendingSelf = isRecipientSelf(senderAddress, recipientAddress);

    // TODO: do better to detect tokenType
    const isPSP34 = params?.isPsp34 as boolean | undefined;
    const networkKey = params?.networkKey as string;

    const apiProps = this.#koniState.getSubstrateApi(networkKey);
    const extrinsic = !isPSP34
      ? await getNftTransferExtrinsic(networkKey, apiProps, senderAddress, recipientAddress, params || {})
      : await getPSP34TransferExtrinsic(apiProps, senderAddress, recipientAddress, params || {});

    // this.addContact(recipientAddress);

    const rs = await this.#koniState.transactionService.handleTransaction({
      address: senderAddress,
      chain: networkKey,
      transaction: extrinsic,
      data: { ...inputData, isSendingSelf },
      extrinsicType: ExtrinsicType.SEND_NFT,
      chainType: ChainType.SUBSTRATE
    });

    return { ...rs, isSendingSelf };
  }

  private async enableChains ({ chainSlugs, enableTokens }: EnableMultiChainParams) {
    try {
      await Promise.all(chainSlugs.map((chainSlug) => this.enableChain({ chainSlug, enableTokens })));
    } catch (e) {
      return false;
    }

    return true;
  }

  private async accountsCreateExternalV2 (request: RequestAccountCreateExternalV2): Promise<AccountExternalError[]> {
    return this.#koniState.keyringService.context.accountsCreateExternalV2(request);
  }

  private async accountsCreateHardwareV2 (request: RequestAccountCreateHardwareV2): Promise<boolean> {
    return this.#koniState.keyringService.context.accountsCreateHardwareV2(request);
  }

  private async accountsCreateHardwareMultiple (request: RequestAccountCreateHardwareMultiple): Promise<boolean> {
    return this.#koniState.keyringService.context.accountsCreateHardwareMultiple(request);
  }

  private async accountsCreateWithSecret (request: RequestAccountCreateWithSecretKey): Promise<ResponseAccountCreateWithSecretKey> {
    const result = await this.#koniState.keyringService.context.accountsCreateWithSecret(request);

    if (this.#alwaysLock) {
      this.keyringLock();
    }

    return result;
  }

  private async accountsCreateMultisig (request: RequestAccountCreateMultisig): Promise<AccountMultisigError[]> {
    return this.#koniState.keyringService.context.accountsCreateMultisig(request);
  }

  /// External account

  private rejectExternalRequest (request: RequestRejectExternalRequest): ResponseRejectExternalRequest {
    const { id, message, throwError } = request;

    const promise = this.#koniState.getExternalRequest(id);

    if (promise.status === ExternalRequestPromiseStatus.PENDING && promise.reject) {
      if (throwError) {
        promise.reject(new Error(message));
      } else {
        promise.reject();
      }

      this.#koniState.updateExternalRequest(id, {
        status: ExternalRequestPromiseStatus.REJECTED,
        message: message,
        reject: undefined,
        resolve: undefined
      });
    }
  }

  private resolveQrTransfer (request: RequestResolveExternalRequest): ResponseResolveExternalRequest {
    const { data, id } = request;

    const promise = this.#koniState.getExternalRequest(id);

    if (promise.status === ExternalRequestPromiseStatus.PENDING) {
      promise.resolve && promise.resolve(data);
      this.#koniState.updateExternalRequest(id, {
        status: ExternalRequestPromiseStatus.COMPLETED,
        reject: undefined,
        resolve: undefined
      });
    }
  }

  private subscribeConfirmations (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(confirmations.subscribe)'>(id, port);

    const subscription = this.#koniState.getConfirmationsQueueSubject().subscribe(cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getConfirmationsQueueSubject().getValue();
  }

  private subscribeConfirmationsTon (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(confirmationsTon.subscribe)'>(id, port);

    const subscription = this.#koniState.getConfirmationsQueueSubjectTon().subscribe(cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getConfirmationsQueueSubjectTon().getValue();
  }

  private subscribeConfirmationsCardano (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(confirmationsCardano.subscribe)'>(id, port);

    const subscription = this.#koniState.getConfirmationsQueueSubjectCardano().subscribe(cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getConfirmationsQueueSubjectCardano().getValue();
  }

  private subscribeConfirmationsBitcoin (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(confirmationsBitcoin.subscribe)'>(id, port);

    const subscription = this.#koniState.getConfirmationsQueueSubjectBitcoin().subscribe(cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getConfirmationsQueueSubjectBitcoin().getValue();
  }

  private async completeConfirmation (request: RequestConfirmationComplete) {
    return await this.#koniState.completeConfirmation(request);
  }

  private async completeConfirmationTon (request: RequestConfirmationCompleteTon) {
    return await this.#koniState.completeConfirmationTon(request);
  }

  private async completeConfirmationCardano (request: RequestConfirmationCompleteCardano) {
    return await this.#koniState.completeConfirmationCardano(request);
  }

  private async completeConfirmationBitcoin (request: RequestConfirmationCompleteBitcoin) {
    return await this.#koniState.completeConfirmationBitcoin(request);
  }
  /// Sign Qr

  private getNetworkJsonByChainId (chainId?: number): _ChainInfo | null {
    const chainInfoMap = this.#koniState.getChainInfoMap();

    if (!chainId) {
      for (const n in chainInfoMap) {
        if (!Object.prototype.hasOwnProperty.call(chainInfoMap, n)) {
          continue;
        }

        const networkInfo = chainInfoMap[n];

        if (_isChainEvmCompatible(networkInfo)) {
          return networkInfo;
        }
      }

      return null;
    }

    for (const n in chainInfoMap) {
      if (!Object.prototype.hasOwnProperty.call(chainInfoMap, n)) {
        continue;
      }

      const networkInfo = chainInfoMap[n];

      if (_getEvmChainId(networkInfo) === chainId) {
        return networkInfo;
      }
    }

    return null;
  }

  // Parse transaction

  private parseSubstrateTransaction ({ data,
    networkKey }: RequestParseTransactionSubstrate): ResponseParseTransactionSubstrate {
    const apiProps = this.#koniState.getSubstrateApi(networkKey);
    const apiPromise = apiProps.api;

    return parseSubstrateTransaction(data, apiPromise);
  }

  private async parseEVMRLP ({ data }: RequestQrParseRLP): Promise<ResponseQrParseRLP> {
    return await parseEvmRlp(data, this.#koniState.getChainInfoMap(), this.#koniState.getEvmApiMap());
  }

  // Sign

  private qrSignSubstrate ({ address, data, networkKey }: RequestQrSignSubstrate): ResponseQrSignSubstrate {
    const pair = keyring.getPair(address);

    assert(pair, t('bg.koni.handler.Extension.unableToFindAccount'));

    if (pair.isLocked) {
      keyring.unlockPair(pair.address);
    }

    let signed = hexStripPrefix(u8aToHex(pair.sign(data, { withType: true })));
    const network = this.#koniState.getChainInfo(networkKey);

    if (_isChainEvmCompatible(network)) {
      signed = signed.substring(2);
    }

    return {
      signature: signed
    };
  }

  private async qrSignEVM ({ address, chainId, message, type }: RequestQrSignEvm): Promise<ResponseQrSignEvm> {
    let signed: string;
    const network: _ChainInfo | null = this.getNetworkJsonByChainId(chainId);

    if (!network) {
      throw new Error(t('bg.koni.handler.Extension.cannotFindNetwork'));
    }

    const pair = keyring.getPair(address);

    if (!pair) {
      throw Error(t('bg.koni.handler.Extension.unableToFindAccount'));
    }

    if (pair.isLocked) {
      keyring.unlockPair(pair.address);
    }

    if (type === 'message') {
      let data = message;

      if (isHex(message)) {
        data = message;
      } else if (isAscii(message)) {
        data = `0x${message}`;
      }

      signed = await pair.evm.signMessage(data, 'personal_sign');
    } else {
      const tx: QrTransaction | null = createTransactionFromRLP(message);

      if (!tx) {
        throw new Error(t('bg.koni.handler.Extension.failedToDecodeQr'));
      }

      const txObject: TransactionConfig = {
        gasPrice: new BigN(tx.gasPrice).toNumber(),
        to: tx.to,
        value: new BigN(tx.value).toNumber(),
        data: tx.data,
        nonce: new BigN(tx.nonce).toNumber(),
        gas: new BigN(tx.gas).toNumber()
      };

      const common = Common.custom({
        name: network.name,
        networkId: _getEvmChainId(network),
        chainId: _getEvmChainId(network)
      }, { hardfork: 'petersburg' });

      // @ts-ignore
      const transaction = new LegacyTransaction(txObject, { common });

      const signedTranaction = LegacyTransaction.fromSerializedTx(hexToU8a(pair.evm.signTransaction(transaction)));

      signed = signatureToHex({
        r: signedTranaction.r?.toString(16) || '',
        s: signedTranaction.s?.toString(16) || '',
        v: signedTranaction.v?.toString(16) || ''
      });
    }

    return {
      signature: hexStripPrefix(signed)
    };
  }

  private async subscribeChainStakingMetadata (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(bonding.subscribeChainStakingMetadata)'>(id, port);

    const chainStakingMetadata = this.#koniState.subscribeChainStakingMetadata().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, chainStakingMetadata.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getChainStakingMetadata();
  }

  private async subscribeStakingNominatorMetadata (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(bonding.subscribeNominatorMetadata)'>(id, port);

    const nominatorMetadata = this.#koniState.subscribeNominatorMetadata().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, nominatorMetadata.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getNominatorMetadata();
  }

  private async getBondingOptions ({ chain, type }: BondingOptionParams): Promise<ValidatorInfo[] | undefined> {
    const apiProps = this.#koniState.getSubstrateApi(chain);
    const chainInfo = this.#koniState.getChainInfo(chain);
    const chainStakingMetadata = await this.#koniState.getStakingMetadataByChain(chain, type);

    if (!chainStakingMetadata) {
      return;
    }

    const { decimals } = _getChainNativeTokenBasicInfo(chainInfo);

    return await getValidatorsInfo(chain, apiProps, decimals, chainStakingMetadata);
  }

  private async getNominationPoolOptions (chain: string): Promise<NominationPoolInfo[]> {
    const substrateApi = this.#koniState.getSubstrateApi(chain);

    return await getNominationPoolsInfo(chain, substrateApi);
  }

  private async submitBonding (inputData: RequestBondingSubmit): Promise<SWTransactionResponse> {
    const { address, amount, chain, nominatorMetadata, selectedValidators } = inputData;
    const chainInfo = this.#koniState.getChainInfo(chain);
    const chainStakingMetadata = await this.#koniState.getStakingMetadataByChain(chain, StakingType.NOMINATED);

    if (!chainStakingMetadata) {
      const errMessage = t('bg.koni.handler.Extension.unableToFetchStakingDataReEnable', { replace: { chainName: chainInfo.name } });

      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors([new TransactionError(StakingTxErrorType.CAN_NOT_GET_METADATA, errMessage)]);
    }

    const bondingValidation = validateBondingCondition(chainInfo, amount, selectedValidators, address, chainStakingMetadata, nominatorMetadata);

    if (!amount || !selectedValidators || bondingValidation.length > 0) {
      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors(bondingValidation);
    }

    const substrateApi = this.#koniState.getSubstrateApi(chain);
    const extrinsic = await getBondingExtrinsic(chainInfo, amount, selectedValidators, substrateApi, address, nominatorMetadata);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: chain,
      chainType: ChainType.SUBSTRATE,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_BOND,
      transaction: extrinsic,
      url: EXTENSION_REQUEST_URL,
      transferNativeAmount: amount
    });
  }

  private async submitUnbonding (inputData: RequestUnbondingSubmit): Promise<SWTransactionResponse> {
    const { amount, chain, nominatorMetadata, validatorAddress } = inputData;

    const chainStakingMetadata = await this.#koniState.getStakingMetadataByChain(chain, StakingType.NOMINATED);

    if (!chainStakingMetadata || !nominatorMetadata) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INTERNAL_ERROR)]);
    }

    const unbondingValidation = validateUnbondingCondition(nominatorMetadata, amount, chain, chainStakingMetadata, validatorAddress);

    if (!amount || unbondingValidation.length > 0) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors(unbondingValidation);
    }

    const substrateApi = this.#koniState.getSubstrateApi(chain);
    const extrinsic = await getUnbondingExtrinsic(nominatorMetadata, amount, chain, substrateApi, validatorAddress);

    return await this.#koniState.transactionService.handleTransaction({
      address: nominatorMetadata.address,
      chain: chain,
      transaction: extrinsic,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_UNBOND,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async submitStakeClaimReward (inputData: RequestStakeClaimReward): Promise<SWTransactionResponse> {
    const { address, bondReward, slug } = inputData;
    const poolHandler = this.#koniState.earningService.getPoolHandler(slug);

    if (!address || !poolHandler) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const chain = poolHandler.chain;
    const stakingType: StakingType = poolHandler.type === YieldPoolType.NOMINATION_POOL ? StakingType.POOLED : StakingType.NOMINATED;
    const substrateApi = this.#koniState.getSubstrateApi(chain);
    const extrinsic = await getClaimRewardExtrinsic(substrateApi, chain, address, stakingType, bondReward);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: chain,
      transaction: extrinsic,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_CLAIM_REWARD,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async submitCancelStakeWithdrawal (inputData: RequestStakeCancelWithdrawal): Promise<SWTransactionResponse> {
    const { address, selectedUnstaking, slug } = inputData;
    const chain = this.#koniState.earningService.getPoolHandler(slug)?.chain;

    if (!chain || !selectedUnstaking) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const substrateApi = this.#koniState.getSubstrateApi(chain);
    // @ts-ignore
    const extrinsic = await getCancelWithdrawalExtrinsic(substrateApi, chain, selectedUnstaking);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      transaction: extrinsic,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_CANCEL_UNSTAKE,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async submitPoolBonding (inputData: RequestStakePoolingBonding): Promise<SWTransactionResponse> {
    const { address, amount, chain, nominatorMetadata, selectedPool } = inputData;

    const chainInfo = this.#koniState.getChainInfo(chain);
    const chainStakingMetadata = await this.#koniState.getStakingMetadataByChain(chain, StakingType.NOMINATED);

    if (!chainStakingMetadata) {
      const errMessage = t('bg.koni.handler.Extension.unableToFetchStakingDataReEnable', { replace: { chainName: chainInfo.name } });

      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors([new TransactionError(StakingTxErrorType.CAN_NOT_GET_METADATA, errMessage)]);
    }

    const bondingValidation = validatePoolBondingCondition(chainInfo, amount, selectedPool, address, chainStakingMetadata, nominatorMetadata);

    if (!amount || bondingValidation.length > 0) {
      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors(bondingValidation);
    }

    const substrateApi = this.#koniState.getSubstrateApi(chain);
    const extrinsic = await getPoolingBondingExtrinsic(substrateApi, amount, selectedPool.id, nominatorMetadata);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      transaction: extrinsic,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_JOIN_POOL,
      chainType: ChainType.SUBSTRATE,
      transferNativeAmount: amount
    });
  }

  private async submitPoolingUnbonding (inputData: RequestStakePoolingUnbonding): Promise<SWTransactionResponse> {
    const { amount, chain, nominatorMetadata } = inputData;

    const chainStakingMetadata = await this.#koniState.getStakingMetadataByChain(chain, StakingType.NOMINATED);

    if (!chainStakingMetadata || !nominatorMetadata) {
      const chainInfo = this.#koniState.getChainInfo(chain);
      const errMessage = t('bg.koni.handler.Extension.unableToFetchStakingDataReEnable', { replace: { chainName: chainInfo?.name } });

      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors([new TransactionError(StakingTxErrorType.CAN_NOT_GET_METADATA, errMessage)]);
    }

    const unbondingValidation = validateRelayUnbondingCondition(amount, chainStakingMetadata, nominatorMetadata);

    if (!amount || unbondingValidation.length > 0) {
      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors(unbondingValidation);
    }

    const substrateApi = this.#koniState.getSubstrateApi(chain);
    const extrinsic = await getPoolingUnbondingExtrinsic(substrateApi, amount, nominatorMetadata);

    return await this.#koniState.transactionService.handleTransaction({
      address: nominatorMetadata.address,
      chain,
      transaction: extrinsic,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_LEAVE_POOL,
      chainType: ChainType.SUBSTRATE
    });
  }

  // Multisig handlers
  private async approvePendingTx (inputData: ApprovePendingTxRequest): Promise<SWTransactionResponse> {
    const { address, callHash, chain, multisigMetadata, timepoint } = inputData;

    if (!address || !chain || !multisigMetadata || !callHash || !timepoint) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(MultisigTxErrorType.INVALID_PARAMS)]);
    }

    const api = this.#koniState.getSubstrateApi(chain).api;

    if (!api || !api.tx || !api.tx.multisig) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(MultisigTxErrorType.LACK_MULTISIG_PALLET)]);
    }

    const otherSignatories = multisigMetadata.signers.filter((s) => !isSameAddress(s, address));

    const extrinsic = api.tx.multisig.approveAsMulti(
      multisigMetadata.threshold,
      sortAddresses(otherSignatories),
      timepoint,
      callHash,
      DEFAULT_MAX_WEIGHT
    );

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      chainType: ChainType.SUBSTRATE,
      data: inputData,
      extrinsicType: ExtrinsicType.MULTISIG_APPROVE_TX,
      transaction: extrinsic,
      url: EXTENSION_REQUEST_URL
    });
  }

  private async executePendingTx (inputData: ExecutePendingTxRequest): Promise<SWTransactionResponse> {
    const { address, call, chain, decodedCallData, multisigMetadata, timepoint } = inputData;

    if (!address || !chain || !multisigMetadata || !timepoint || !call || !decodedCallData) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(MultisigTxErrorType.INVALID_PARAMS)]);
    }

    try {
      const api = this.#koniState.getSubstrateApi(chain).api;

      if (!api || !api.tx || !api.tx.multisig) {
        return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(MultisigTxErrorType.LACK_MULTISIG_PALLET)]);
      }

      const otherSignatories = multisigMetadata.signers.filter((s) => !isSameAddress(s, address));
      const originalCall = api.createType('Call', call);
      const originalExtrinsic = api.tx(originalCall);
      const { weight } = await originalExtrinsic.paymentInfo(otherSignatories[0]); // estimate max weight for execute multisig tx

      const extrinsic = api.tx.multisig.asMulti(
        multisigMetadata.threshold,
        sortAddresses(otherSignatories),
        timepoint,
        call,
        weight
      );

      return await this.#koniState.transactionService.handleTransaction({
        address,
        chain,
        chainType: ChainType.SUBSTRATE,
        data: inputData,
        extrinsicType: ExtrinsicType.MULTISIG_EXECUTE_TX,
        transaction: extrinsic,
        url: EXTENSION_REQUEST_URL
      });
    } catch (e) {
      const errMsg = (e as Error).message;

      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(MultisigTxErrorType.UNABLE_TO_CONSTRUCT_TX, errMsg)]);
    }
  }

  private async cancelPendingTx (inputData: CancelPendingTxRequest): Promise<SWTransactionResponse> {
    const { address, callHash, chain, multisigMetadata, timepoint } = inputData;

    if (!address || !chain || !multisigMetadata || !callHash) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(MultisigTxErrorType.INVALID_PARAMS)]);
    }

    const api = this.#koniState.getSubstrateApi(chain).api;

    if (!api || !api.tx || !api.tx.multisig) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(MultisigTxErrorType.LACK_MULTISIG_PALLET)]);
    }

    const otherSignatories = multisigMetadata.signers.filter((s) => !isSameAddress(s, address));

    const extrinsic = api.tx.multisig.cancelAsMulti(
      multisigMetadata.threshold,
      sortAddresses(otherSignatories),
      timepoint,
      callHash
    );

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      chainType: ChainType.SUBSTRATE,
      data: inputData,
      extrinsicType: ExtrinsicType.MULTISIG_CANCEL_TX,
      transaction: extrinsic,
      url: EXTENSION_REQUEST_URL
    });
  }

  // Multisig Account
  private async initMultisigTx (
    request: InitMultisigTxRequest
  ): Promise<SWTransactionResponse> {
    const { chain,
      multisigMetadata: { signers, threshold },
      signer,
      transactionId } = request;

    /**
     * ─────────────────────────────
     * Prepare original transaction
     * ─────────────────────────────
     */
    const substrateApi = await this.#koniState.chainService
      .getSubstrateApi(chain)
      .isReady;

    const originTransaction =
      this.#koniState.transactionService.getTransaction(transactionId);

    if (!originTransaction?.transaction) {
      throw new Error(`[initMultisigTx] Origin transaction not found: ${transactionId}`);
    }

    const extrinsicOriginTransaction = originTransaction.transaction as SubmittableExtrinsic<'promise'>;
    const callData = extrinsicOriginTransaction.method.toHex();

    /**
     * ─────────────────────────────
     * Create multisig wrapped extrinsic
     * ─────────────────────────────
     */
    const multisigExtrinsic = createInitMultisigExtrinsic(
      substrateApi.api,
      threshold,
      signers,
      signer,
      extrinsicOriginTransaction
    );

    const decodedCallData = decodeCallData({
      api: substrateApi.api,
      callData
    });

    /**
     * ─────────────────────────────
     * Fee & deposit calculation
     * ─────────────────────────────
     */
    const networkFee = (await multisigExtrinsic.paymentInfo(signer))
      .partialFee
      .toString();

    const depositBase = substrateApi.api.consts.multisig.depositBase.toString();
    const depositFactor = substrateApi.api.consts.multisig.depositFactor.toString();
    const depositAmount = calcDepositAmount(
      depositBase,
      threshold,
      depositFactor
    );

    /**
     * ─────────────────────────────
     * Additional validation
     * ─────────────────────────────
     * Validate signer balance:
     * - multisig deposit
     * - network fee
     */
    const additionalValidator = async (
      inputTransaction: SWTransactionResponse
    ): Promise<void> => {
      const signerBalance = await this.getAddressTransferableBalance({
        address: signer,
        networkKey: chain,
        token: this.#koniState.chainService.getNativeTokenInfo(chain).slug,
        extrinsicType: ExtrinsicType.TRANSFER_TOKEN
      });

      // Hydration: token fee setting is not supported
      // todo: check and return better error for the case set token fee on hydration
      if (_SUPPORT_TOKEN_PAY_FEE_GROUP.hydration.includes(chain)) {
        const setTokenPayFee =
          await substrateApi.api.query.multiTransactionPayment?.accountCurrencyMap(signer);

        if (setTokenPayFee.toPrimitive()) {
          inputTransaction.errors.push(
            new TransactionError(
              BasicTxErrorType.NOT_ENOUGH_BALANCE,
              t('bg.koni.handler.Extension.notEnoughBalanceForMultisigDepositAndFee')
            )
          );
        }
      }

      const requiredBalance =
        BigInt(depositAmount) + BigInt(networkFee);

      if (BigInt(signerBalance.value) < requiredBalance) {
        inputTransaction.errors.push(
          new TransactionError(
            BasicTxErrorType.NOT_ENOUGH_BALANCE,
            t('bg.koni.handler.Extension.notEnoughBalanceForMultisigDepositAndFee')
          )
        );
      }
    };

    /**
     * ─────────────────────────────
     * Event forwarding
     * ─────────────────────────────
     * Multisig INIT transaction:
     * - `signed` is forwarded to notify that the multisig initialization
     *   has been successfully submitted.
     * - `error` / `timeout` are forwarded to propagate failures.
     *
     * Note:
     * Multisig execution requires collecting enough approvals,
     * so the transaction is not finalized at this stage.
     * These forwarded events are only used to resolve
     * the original wrapped transaction promise.
     */
    const eventsHandler = (eventEmitter: TransactionEmitter) => {
      const originEmitter = originTransaction?.emitterTransaction;

      if (!originEmitter) {
        return;
      }

      eventEmitter.on('signed', (data) => {
        originEmitter.emit('signed', data);
      });

      eventEmitter.on('error', (data) => {
        if (data.errors.length > 0) {
          originEmitter.emit('error', data);
        }
      });

      eventEmitter.on('timeout', (data) => {
        if (
          data.errors.length > 0 &&
          data.errors.some((e) => e.errorType === BasicTxErrorType.TIMEOUT)
        ) {
          originEmitter.emit('timeout', data);
        }
      });
    };

    /**
     * ─────────────────────────────
     * Submit wrapped transaction
     * ─────────────────────────────
     */
    return this.#koniState.transactionService.handleWrappedTransaction({
      address: signer,
      chain,
      chainType: ChainType.SUBSTRATE,
      extrinsicType: ExtrinsicType.MULTISIG_INIT_TX,
      transaction: multisigExtrinsic,
      skipFeeValidation: true,
      wrappingStatus: SubstrateTransactionWrappingStatus.WRAP_RESULT,

      data: {
        // input
        ...request,

        // output
        submittedCallData: multisigExtrinsic.toHex(),
        callData,
        decodedCallData,
        depositAmount,
        networkFee
      },

      additionalValidator,
      eventsHandler
    });
  }

  // Helper for prepareMultisigSignRequest: reconstruct the original extrinsic from the payload's method & args
  private async buildExtrinsicFromPayload (chain: string, payload: SignerPayloadJSON) {
    const substrateApi = await this.#koniState.chainService.getSubstrateApi(chain).isReady;

    const call = substrateApi.api.createType('Call', payload.method);
    const { method, section } = substrateApi.api.registry.findMetaCall(call.callIndex);

    const extrinsic = substrateApi.api.tx[section][method](...call.args);

    return {
      substrateApi,
      extrinsic,
      call
    };
  }

  /**
   * ─────────────────────────────────────────────────────────────
   * prepareMultisigSignRequest
   * ─────────────────────────────────────────────────────────────
   * Called when a dApp sends a signing request to a multisig account.
   * This method wraps the original extrinsic into a multisig.asMulti call so that it can be submitted by one of the signers on behalf of the multisig account.
   *
   * Important:
   *  - The original sign request is MUTATED in-place via updateSignRequest.
   *    After this method returns, the UI will prompt the signer to sign
   *    the wrapped multisig extrinsic, not the original one.
   *  - Errors are collected (not thrown) and returned in the response
   *    so the UI can display them without crashing.
   *  - This method does NOT submit the transaction; it only prepares
   *    the payload for signing.
   * ─────────────────────────────────────────────────────────────
   */
  private async prepareMultisigSignRequest (request: PrepareMultisigSignRequest): Promise<PrepareMultisigSignResponse> {
    const { id, signer } = request;

    // ── Step 1: Retrieve the pending sign request from the queue ──
    const queued = this.#koniState.getSignRequest(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const errors: TransactionError[] = [];
    let submittedCallData = '';
    let callData = '';
    let depositAmount = '';
    let networkFee = '';

    const payload = queued.request.payload;

    // ── Step 2: Validate payload format ──
    // Only JSON payloads (SignerPayloadJSON) contain the structured fields
    // (genesisHash, method, etc.) needed to reconstruct the extrinsic.
    // Raw (bytes) payloads cannot be wrapped into a multisig call.
    if (!isJsonPayload(payload)) {
      errors.push(new TransactionError(BasicTxErrorType.INVALID_PARAMS, t('bg.koni.handler.Extension.unableToProceed')));
    } else {
      // ── Step 3: Resolve chain from genesisHash & check multisig support ──
      callData = payload.method as HexString;

      const [chain, chainInfo] = this.#koniState.findNetworkKeyByGenesisHash(payload.genesisHash);

      if (!chain || !chainInfo?.substrateInfo?.supportMultisig) {
        errors.push(new TransactionError(BasicTxErrorType.UNSUPPORTED, t('bg.koni.handler.Extension.unableToProceed')));
      } else {
        // ── Step 4: Look up multisig account configuration ──
        // queued.address is the multisig account address (the "from" in the original request).
        // We need its threshold and signers list to construct the asMulti call.
        const accountProxy = this.#koniState.keyringService.context.getMultisigAccountByAddress(queued.address);

        if (!accountProxy) {
          errors.push(new TransactionError(BasicTxErrorType.INTERNAL_ERROR, t('bg.koni.handler.Extension.unableToProceed')));
        } else {
          const threshold = accountProxy.accounts[0].threshold as number;
          const signers = accountProxy.accounts[0].signers as string[];

          // ── Step 5: Rebuild the original extrinsic from payload call data ──
          const { extrinsic: originExtrinsic, substrateApi } = await this.buildExtrinsicFromPayload(chain, payload);

          // ── Step 6: Wrap into multisig initiation extrinsic ──
          const multisigExtrinsic = createInitMultisigExtrinsic(
            substrateApi.api,
            threshold,
            signers,
            signer,
            originExtrinsic
          );

          // ── Step 7: Estimate fee & calculate multisig deposit ──
          submittedCallData = multisigExtrinsic.method.toHex();
          networkFee = (await multisigExtrinsic.paymentInfo(signer)).partialFee.toString();

          const depositBase = substrateApi.api.consts.multisig.depositBase.toString();
          const depositFactor = substrateApi.api.consts.multisig.depositFactor.toString();

          depositAmount = calcDepositAmount(
            depositBase,
            threshold,
            depositFactor
          );

          // ── Step 8: Validate signer has sufficient balance ──
          const signerBalance = await this.getAddressTransferableBalance({
            address: signer,
            networkKey: chain,
            token: this.#koniState.chainService.getNativeTokenInfo(chain).slug,
            extrinsicType: ExtrinsicType.TRANSFER_TOKEN
          });

          const requiredBalance = new BigN(depositAmount).plus(networkFee);

          if (new BigN(signerBalance.value).lt(requiredBalance)) {
            errors.push(new TransactionError(BasicTxErrorType.NOT_ENOUGH_BALANCE, t('bg.koni.handler.Extension.notEnoughBalanceForMultisigDepositAndFee')));
          }

          // ── Step 9: Replace the original sign request with the wrapped payload ──
          // After this, the signing UI will show the multisig extrinsic instead of
          // the original one. The signer's address and fresh nonce are used so
          // the transaction is submitted from the signer (not the multisig account).
          const nonce = await substrateApi.api.rpc.system.accountNextIndex(signer);

          const wrappedPayload: SignerPayloadJSON = {
            ...payload,
            address: signer,
            nonce: nonce.toHex(),
            method: multisigExtrinsic.method.toHex()
          };

          this.#koniState.requestService.updateSignRequest(id, new RequestExtrinsicSign(wrappedPayload), signer);
        }
      }
    }

    return {
      submittedCallData: submittedCallData as HexString,
      callData: callData as HexString,
      depositAmount,
      networkFee,
      errors
    };
  }

  // Substrate Proxy Account
  private async handleSubstrateProxyWrappedTx (
    request: HandleSubstrateProxyWrappedTxRequest
  ): Promise<SWTransactionResponse> {
    const { chain, proxyMetadata, signer, transactionId } = request;
    const { proxiedAddress } = proxyMetadata;

    /**
     * ─────────────────────────────
     * Prepare original transaction
     * ─────────────────────────────
     */
    const substrateApi = await this.#koniState.chainService
      .getSubstrateApi(chain)
      .isReady;

    let originTransaction = this.#koniState.transactionService.getTransaction(transactionId);

    const extrinsicOriginTransaction =
      originTransaction?.transaction as SubmittableExtrinsic<'promise'>;
    const callData = extrinsicOriginTransaction.method.toHex();

    const decodedCallData = decodeCallData({
      api: substrateApi.api,
      callData
    });

    /**
     * ─────────────────────────────
     * Determine proxy execution
     * ─────────────────────────────
     * If signer is the proxied address itself,
     * a substrate proxy transaction is NOT required.
     */
    const isSignerProxiedAccount = isSameAddress(
      signer,
      proxiedAddress
    );

    /**
     * ─────────────────────────────
     * Fee calculation
     * ─────────────────────────────
     */

    const substrateProxyExtrinsic = isSignerProxiedAccount
      ? extrinsicOriginTransaction
      : createInitSubstrateProxyExtrinsic(
        substrateApi.api,
        proxiedAddress,
        extrinsicOriginTransaction
      );

    const networkFee = (
      await substrateProxyExtrinsic.paymentInfo(signer)
    ).partialFee.toString();

    /**
     * ─────────────────────────────
     * Additional validation
     * ─────────────────────────────
     * Validate signer balance for proxy execution fee.
     */
    const additionalValidator = async (
      inputTransaction: SWTransactionResponse
    ): Promise<void> => {
      const signerBalance = await this.getAddressTransferableBalance({
        address: signer,
        networkKey: chain,
        token: this.#koniState.chainService.getNativeTokenInfo(chain).slug,
        extrinsicType: ExtrinsicType.TRANSFER_TOKEN
      });

      // todo: check and return better error for the case set token fee on hydration
      if (_SUPPORT_TOKEN_PAY_FEE_GROUP.hydration.includes(chain)) {
        const setTokenPayFee =
          await substrateApi.api.query.multiTransactionPayment
            ?.accountCurrencyMap(signer);

        if (setTokenPayFee.toPrimitive()) {
          const account = getAccountJsonByAddress(signer);

          inputTransaction.errors.push(
            new TransactionError(
              BasicTxErrorType.NOT_ENOUGH_BALANCE,
              t('bg.koni.handler.Extension.proxyAccountNotEnoughBalance', {
                replace: { accountName: account?.name }
              })
            )
          );
        }
      }

      if (BigInt(signerBalance.value) < BigInt(networkFee)) {
        const account = getAccountJsonByAddress(signer);

        inputTransaction.errors.push(
          new TransactionError(
            BasicTxErrorType.NOT_ENOUGH_BALANCE,
            t('bg.koni.handler.Extension.proxyAccountNotEnoughBalance', {
              replace: { accountName: account?.name }
            })
          )
        );
      }
    };

    /**
     * ─────────────────────────────
     * Event forwarding
     * ─────────────────────────────
     * The substrate proxy transaction acts as a wrapper.
     * Its lifecycle events are forwarded to the original
     * transaction to resolve the wrapped transaction promise.
     * update history transaction accordingly.
     */
    const eventsHandler = (eventEmitter: TransactionEmitter) => {
      if (!originTransaction?.emitterTransaction) {
        return;
      }

      const originEmitter = originTransaction.emitterTransaction;

      eventEmitter.on('send', (data) => {
        originEmitter.emit('send', { ...data, id: originTransaction.id });
      });

      eventEmitter.on('signed', (data) => {
        originEmitter.emit('signed', { ...data, id: originTransaction.id });
      });

      eventEmitter.on('extrinsicHash', (data) => {
        originEmitter.emit('extrinsicHash', { ...data, id: originTransaction.id });
      });

      eventEmitter.on('success', (data) => {
        originEmitter.emit('success', { ...data, id: originTransaction.id });
      });

      eventEmitter.on('error', (data) => {
        if (data.errors.length > 0) {
          originEmitter.emit('error', { ...data, id: originTransaction.id });
        }
      });

      eventEmitter.on('timeout', (data) => {
        if (
          data.errors.some(
            (error) => error.errorType === BasicTxErrorType.TIMEOUT
          )
        ) {
          originEmitter.emit('timeout', { ...data, id: originTransaction.id });
        }
      });
    };

    /**
     * ─────────────────────────────
     * Execute wrapped transaction
     * ─────────────────────────────
     */

    const originTransferData = originTransaction.data as RequestSubmitTransfer;
    const isTransferAllBalance = originTransaction.extrinsicType === ExtrinsicType.TRANSFER_BALANCE && !!originTransferData?.transferAll;
    const maxTransferableWithoutFee = originTransferData?.maxTransferableWithoutFee;
    const maxTransferable = originTransferData?.maxTransferable;

    if (isTransferAllBalance && !!maxTransferableWithoutFee && !!maxTransferable) {
      if (isSignerProxiedAccount) {
        this.#koniState.transactionService.updateTransaction(transactionId, {
          data: {
            ...originTransferData,
            value: maxTransferable,
            transferNativeAmount: maxTransferable
          }
        });
      } else {
        this.#koniState.transactionService.updateTransaction(transactionId, {
          data: {
            ...originTransferData,
            value: maxTransferableWithoutFee,
            transferNativeAmount: maxTransferableWithoutFee
          }
        });
      }

      // Refresh originTransaction after update
      originTransaction = this.#koniState.transactionService.getTransaction(transactionId);
    }

    // If signer is the proxied account itself, the original transaction will be signed and sent directly without proxy execution.
    if (isSignerProxiedAccount) {
      const restData = Object.fromEntries(
        Object.entries((originTransaction.data || {}) as Record<string, unknown>)
          .filter(([key]) => key !== 'signer')
      );

      this.#koniState.transactionService.updateTransaction(transactionId, {
        data: restData
      });
    } else {
      this.#koniState.transactionService.updateTransaction(transactionId, {
        data: {
          ...(originTransaction.data as object),
          signer
        }
      });
    }

    originTransaction = this.#koniState.transactionService.getTransaction(transactionId);

    // Case 1: signer === proxied address → handle original transaction
    if (isSignerProxiedAccount) {
      let callDataFinal: string | HexString = callData;
      let decodedCallDataFinal = decodedCallData;

      const pendingMultisigTxRequest = originTransaction.data as PendingMultisigTxRequest;

      if (pendingMultisigTxRequest.call && pendingMultisigTxRequest.decodedCallData) {
        callDataFinal = pendingMultisigTxRequest.call;
        decodedCallDataFinal = pendingMultisigTxRequest.decodedCallData;
      }

      const response = await this.#koniState.transactionService.handleWrappedTransaction({
        ...originTransaction,
        skipFeeValidation: false,
        data: {
          ...(originTransaction.data as object),

          // output
          decodedCallData: decodedCallDataFinal,
          submittedCallData: substrateProxyExtrinsic.toHex(),
          callData: callDataFinal,
          networkFee
        },
        errors: [], // Clear previous errors
        wrappingStatus: SubstrateTransactionWrappingStatus.WRAP_RESULT,
        eventsHandler
      });

      // Clear wrappingStatus since no wrapping is needed
      delete response.wrappingStatus;

      return response;
    }

    // Case 2: create and handle substrate proxy transaction
    return await this.#koniState.transactionService.handleWrappedTransaction({
      address: signer,
      chain,
      chainType: ChainType.SUBSTRATE,
      extrinsicType: ExtrinsicType.SUBSTRATE_PROXY_INIT_TX,
      transaction: substrateProxyExtrinsic,
      skipFeeValidation: true,
      transferNativeAmount: originTransaction.transferNativeAmount,
      data: {
        // input
        ...request,

        // output
        decodedCallData,
        submittedCallData: substrateProxyExtrinsic.toHex(),
        callData,
        signer,
        signerAddress: signer,
        networkFee
      },
      wrappingStatus: SubstrateTransactionWrappingStatus.WRAP_RESULT,
      additionalValidator,
      eventsHandler
    });
  }

  // EVM Transaction
  private async parseContractInput ({ chainId,
    contract,
    data }: RequestParseEvmContractInput): Promise<ResponseParseEvmContractInput> {
    const network = this.getNetworkJsonByChainId(chainId);

    return await parseContractInput(data, contract, network);
  }

  private async submitTuringStakeCompounding (inputData: RequestTuringStakeCompound) {
    const { accountMinimum, address, bondedAmount, collatorAddress, networkKey } = inputData;

    if (!address) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const dotSamaApi = this.#koniState.getSubstrateApi(networkKey);
    const chainInfo = this.#koniState.getChainInfo(networkKey);
    const { decimals } = _getChainNativeTokenBasicInfo(chainInfo);
    const parsedAccountMinimum = parseFloat(accountMinimum) * 10 ** decimals;
    const extrinsic = await getTuringCompoundExtrinsic(dotSamaApi, address, collatorAddress, parsedAccountMinimum.toString(), bondedAmount);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: networkKey,
      transaction: extrinsic,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_COMPOUNDING,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async submitTuringCancelStakeCompound (inputData: RequestTuringCancelStakeCompound) {
    const { address, networkKey, taskId } = inputData;
    const txState: TransactionResponse = {};

    if (!address) {
      txState.txError = true;

      return txState;
    }

    const dotSamaApi = this.#koniState.getSubstrateApi(networkKey);
    const extrinsic = await getTuringCancelCompoundingExtrinsic(dotSamaApi, taskId);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: networkKey,
      transaction: extrinsic,
      data: inputData,
      extrinsicType: ExtrinsicType.STAKING_CANCEL_COMPOUNDING,
      chainType: ChainType.SUBSTRATE
    });
  }

  /// Keyring state

  // Subscribe keyring state

  private keyringStateSubscribe (id: string, port: chrome.runtime.Port): KeyringState {
    const cb = createSubscription<'pri(keyring.subscribe)'>(id, port);
    const subscription = this.#koniState.keyringService.keyringStateSubscribe(cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.keyringService.keyringState;
  }

  // Change master password

  private async keyringChangeMasterPassword (request: RequestChangeMasterPassword): Promise<ResponseChangeMasterPassword> {
    const createNew = request.createNew;

    const callback = () => {
      if (this.#alwaysLock && !createNew) {
        this.keyringLock();
      }
    };

    const response = this.#koniState.keyringService.context.keyringChangeMasterPassword(request, callback);

    if (response.status) {
      await removePasskeyUnlock().catch(console.error);
    }

    return response;
  }

  // Migrate password

  private checkLockAfterMigrate () {
    const pairs = keyring.getPairs();

    const needMigrate = !!pairs
      .filter((acc) => acc.address !== ALL_ACCOUNT_KEY && !acc.meta.isExternal && !acc.meta.isInjected)
      .filter((acc) => !acc.meta.isMasterPassword)
      .length;

    if (!needMigrate) {
      if (this.#alwaysLock) {
        this.keyringLock();
      }
    }
  }

  private keyringMigrateMasterPassword (request: RequestMigratePassword): ResponseMigratePassword {
    const cb = () => {
      this.checkLockAfterMigrate();
    };

    return this.#koniState.keyringService.context.keyringMigrateMasterPassword(request, cb);
  }

  // Unlock wallet

  private keyringUnlock ({ password }: RequestUnlockKeyring): ResponseUnlockKeyring {
    try {
      keyring.unlockKeyring(password);
      // this.#koniState.initMantaPay(password)
      //   .catch(console.error);
    } catch (e) {
      return {
        errors: [(e as Error).message],
        status: false
      };
    }

    this.#koniState.updateKeyringState();

    return {
      status: true,
      errors: []
    };
  }

  private async passkeyUnlockEnroll (request: RequestPasskeyUnlockEnroll, port: chrome.runtime.Port): Promise<ResponseUnlockKeyring> {
    const unlockResponse = this.keyringUnlock({ password: request.password });

    if (!unlockResponse.status) {
      return unlockResponse;
    }

    try {
      await enrollPasskeyUnlock(request);
    } catch (e) {
      return { status: false, errors: [(e as Error).message] };
    }

    // Same as unlocking: the browser drew its prompt outside the toolbar popup, which closed it.
    // Bring it back rather than leaving an unlocked wallet behind an icon the user has to click again.
    if (isActionPopupSender(port)) {
      reopenActionPopup().catch(console.error);
    }

    return { status: true, errors: [] };
  }

  private async passkeyUnlockAuthenticate ({ nextPrfInput, nextUnlockSecret, unlockSecret }: RequestPasskeyUnlockAuthenticate, port: chrome.runtime.Port): Promise<ResponsePasskeyUnlockAuthenticate> {
    if (!isValidUnlockSecret(unlockSecret)) {
      return { status: false, enrolled: true, errors: ['Invalid passkey unlock response'] };
    }

    let password: string | null;

    try {
      password = await recoverPasskeyUnlockPassword(unlockSecret);
    } catch (e) {
      console.error('Unable to decrypt passkey unlock enrollment', e);

      // A stale PRF response can arrive after another window has already rotated the secret.
      // Keep the valid enrollment and let the user retry or fall back to their password.
      return { status: false, enrolled: true, errors: ['Passkey unlock did not complete'] };
    }

    if (!password) {
      return { status: false, enrolled: false, errors: ['Passkey unlock is not enabled'] };
    }

    const unlockResponse = this.keyringUnlock({ password });

    if (!unlockResponse.status) {
      await removePasskeyUnlock().catch(console.error);
    } else if (nextUnlockSecret && nextPrfInput) {
      // The second PRF output comes from the same user-verification ceremony. Re-wrapping here
      // makes the response that just crossed the UI/background boundary useless next time.
      await rotatePasskeyUnlockSecret(password, nextUnlockSecret, nextPrfInput).catch(console.error);
    }

    // The browser drew its prompt outside the toolbar popup, which closed it. Bring it back rather
    // than leaving an unlocked wallet behind an icon the user has to click again.
    if (unlockResponse.status && isActionPopupSender(port)) {
      reopenActionPopup().catch(console.error);
    }

    return {
      ...unlockResponse,
      enrolled: unlockResponse.status
    };
  }

  // Lock wallet

  private keyringLock (): void {
    this.#koniState.keyringService.lock();
    this.#keyringLockSubject.next(true);
    clearTimeout(this.#lockTimeOut);
  }

  public keyringLockSubscribe (cb: (state: boolean) => void): any {
    this.#keyringLockSubject.subscribe(cb);
  }

  // Export mnemonic

  private keyringExportMnemonic ({ address, password }: RequestKeyringExportMnemonic): ResponseKeyringExportMnemonic {
    const pair = keyring.getPair(address);

    const result = pair.exportMnemonic(password);

    return { result };
  }

  // Reset wallet

  private async resetWallet ({ resetAll }: RequestResetWallet): Promise<ResponseResetWallet> {
    try {
      await this.#koniState.resetWallet(resetAll);
      await removePasskeyUnlock().catch(console.error);

      return {
        errors: [],
        status: true
      };
    } catch (e) {
      return {
        errors: [(e as Error).message],
        status: false
      };
    }
  }

  // Signing substrate request
  private async signingApprovePasswordV2 ({ id }: RequestSigningApprovePasswordV2): Promise<boolean> {
    const queued = this.#koniState.getSignRequest(id);

    assert(queued, t('bg.koni.handler.Extension.unableToProceed'));

    const { reject, request, resolve } = queued;
    const signingAddress = (queued.signerAddress || queued.address);
    const pair = keyring.getPair(signingAddress);

    // unlike queued.account.address the following
    // address is encoded with the default prefix
    // which is used for password caching mapping
    const { address } = pair;

    if (!pair) {
      reject(new Error(t('bg.koni.handler.Extension.unableToFindAccount')));

      return false;
    }

    if (pair.isLocked) {
      keyring.unlockPair(address);
    }

    const { payload } = request;

    let registry: Registry = new TypeRegistry();

    if (isJsonPayload(payload)) {
      const [, chainInfo] = this.#koniState.findNetworkKeyByGenesisHash(payload.genesisHash);

      const registries = await Promise.all([
        setupApiRegistry(chainInfo, this.#koniState),
        setupDatabaseRegistry(chainInfo, payload, this.#koniState),
        setupDappRegistry(payload, this.#koniState)
      ]);

      const validRegistries = registries.filter((item): item is RegistrySource => !!item?.registry);

      if (validRegistries.length === 0) {
        registry.setSignedExtensions(payload.signedExtensions);
      } else {
        registry = getSuitableRegistry(validRegistries, payload);
      }
    }

    const result = request.sign(registry as unknown as TypeRegistry, pair);

    let signedTransaction: HexString | undefined;

    if (queued.signerAddress && isJsonPayload(payload)) {
      try {
        const [chain] = this.#koniState.findNetworkKeyByGenesisHash(payload.genesisHash);

        if (chain) {
          const { extrinsic } = await this.buildExtrinsicFromPayload(chain, payload);

          extrinsic.addSignature(payload.address, result.signature, payload);
          signedTransaction = extrinsic.toHex();
        }
      } catch (e) {
        console.error('Failed to build signed transaction for wrapped multisig signing', e);
      }
    }

    resolve({
      id,
      // In case evm chain, must be cut 2 character after 0x
      signature: result.signature,
      signedTransaction
    });

    if (this.#alwaysLock) {
      this.keyringLock();
    }

    return true;
  }

  /// Derive account

  private derivationCreateMultiple (request: RequestDeriveCreateMultiple): boolean {
    return this.#koniState.keyringService.context.derivationCreateMultiple(request);
  }

  private derivationCreateV3 (request: RequestDeriveCreateV3): boolean {
    const rs = this.#koniState.keyringService.context.derivationAccountProxyCreate(request);

    if (this.#alwaysLock) {
      this.keyringLock();
    }

    return rs;
  }

  private validateDerivePath (request: RequestDeriveValidateV2): ResponseDeriveValidateV2 {
    return this.#koniState.keyringService.context.validateDerivePath(request);
  }

  private getDeriveSuggestion (request: RequestGetDeriveSuggestion): ResponseGetDeriveSuggestion {
    return this.#koniState.keyringService.context.getDeriveSuggestion(request);
  }

  private getListDeriveAccounts (request: RequestGetDeriveAccounts): ResponseGetDeriveAccounts {
    return this.#koniState.keyringService.context.getListDeriveAccounts(request);
  }

  // ChainService -------------------------------------------------
  private async subscribeChainInfoMap (id: string, port: chrome.runtime.Port): Promise<Record<string, _ChainInfo>> {
    const cb = createSubscription<'pri(chainService.subscribeChainInfoMap)'>(id, port);
    let ready = false;
    const chainInfoMapSubscription = this.#koniState.subscribeChainInfoMap().subscribe({
      next: (rs) => {
        if (ready) {
          cb(rs);
        }
      }
    });

    this.createUnsubscriptionHandle(id, chainInfoMapSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    await this.#koniState.eventService.waitChainReady;
    ready = true;

    return this.#koniState.getChainInfoMap();
  }

  private subscribeChainStateMap (id: string, port: chrome.runtime.Port): Record<string, _ChainState> {
    const cb = createSubscription<'pri(chainService.subscribeChainStateMap)'>(id, port);
    const chainStateMapSubscription = this.#koniState.subscribeChainStateMap().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, chainStateMapSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getChainStateMap();
  }

  private subscribeChainStatusMap (id: string, port: chrome.runtime.Port): Record<string, _ChainApiStatus> {
    const cb = createSubscription<'pri(chainService.subscribeChainStatusMap)'>(id, port);
    const chainStateMapSubscription = this.#koniState.chainService.subscribeChainStatusMap().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, chainStateMapSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.chainService.getChainStatusMap();
  }

  private async subscribeAssetRegistry (id: string, port: chrome.runtime.Port): Promise<Record<string, _ChainAsset>> {
    const cb = createSubscription<'pri(chainService.subscribeAssetRegistry)'>(id, port);

    await this.#koniState.eventService.waitAssetOnlineReady;

    const assetRegistrySubscription = this.#koniState.subscribeAssetRegistry().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, assetRegistrySubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getAssetRegistry();
  }

  private subscribeMultiChainAssetMap (id: string, port: chrome.runtime.Port): Record<string, _MultiChainAsset> {
    const cb = createSubscription<'pri(chainService.subscribeMultiChainAssetMap)'>(id, port);
    const multiChainAssetSubscription = this.#koniState.subscribeMultiChainAssetMap().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, multiChainAssetSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getMultiChainAssetMap();
  }

  private subscribeXcmRefMap (id: string, port: chrome.runtime.Port): Record<string, _AssetRef> {
    const cb = createSubscription<'pri(chainService.subscribeXcmRefMap)'>(id, port);
    const xcmRefSubscription = this.#koniState.subscribeXcmRefMap().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, xcmRefSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getXcmRefMap();
  }

  private getSupportedSmartContractTypes () {
    return this.#koniState.getSupportedSmartContractTypes();
  }

  private getTransaction ({ id }: RequestGetTransaction): SWTransactionResult {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const { transaction, ...transactionResult } = this.#koniState.transactionService.getTransaction(id);

    return transactionResult;
  }

  private async subscribeTransactions (id: string, port: chrome.runtime.Port): Promise<Record<string, SWTransactionResult>> {
    const cb = createSubscription<'pri(transactions.subscribe)'>(id, port);

    function convertRs (rs: Record<string, SWTransactionBase>, processMap: Record<string, ProcessTransactionData>): Record<string, SWTransactionResult> {
      return Object.fromEntries(Object.entries(rs).map(([key, value]) => {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        const { additionalValidator, emitterTransaction, eventsHandler, step, transaction, ..._transactionResult } = value;
        const transactionResult = _transactionResult as SWTransactionResult;

        if (step?.processId) {
          const process = processMap[step.processId];

          if (process) {
            transactionResult.process = process;
          }
        }

        return [key, transactionResult];
      }));
    }

    const transactionsSubject = this.#koniState.transactionService.getTransactionSubject();
    const transactionsObservable = transactionsSubject.asObservable();
    const processTransactionObservable = this.#koniState.dbService.observableProcessTransactions();

    const subscription = combineLatest({ transactions: transactionsObservable, processMap: processTransactionObservable }).subscribe(({ processMap,
      transactions }) => {
      cb(convertRs(transactions, processMap));
    });

    port.onDisconnect.addListener((): void => {
      subscription.unsubscribe();
      this.cancelSubscription(id);
    });

    return convertRs(transactionsSubject.getValue(), await this.#koniState.dbService.getProcessTransactions());
  }

  private subscribeNotifications (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(notifications.subscribe)'>(id, port);
    const notificationSubject = this.#koniState.notificationService.getNotificationSubject();

    const notificationSubscription = notificationSubject.subscribe((rs) => {
      cb(rs);
    });

    port.onDisconnect.addListener((): void => {
      notificationSubscription.unsubscribe();
      this.cancelSubscription(id);
    });

    return notificationSubject.value;
  }

  private async reloadCron ({ data }: CronReloadRequest) {
    if (data === 'nft') {
      return await this.#koniState.reloadNft();
    } else if (data === 'staking') {
      return await this.#koniState.reloadStaking();
    } else if (data === 'balance') {
      return await this.#koniState.reloadBalance();
    }

    return Promise.resolve(false);
  }

  private async getLogoMap () {
    const [chainLogoMap, assetLogoMap] = await Promise.all([this.#koniState.chainService.getChainLogoMap(), this.#koniState.chainService.getAssetLogoMap()]);

    return {
      chainLogoMap,
      assetLogoMap
    };
  }

  private subscribeAssetLogoMap (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(settings.logo.assets.subscribe)'>(id, port);
    const subscription = this.#koniState.chainService.subscribeAssetLogoMap().subscribe((rs) => {
      cb(rs);
    });

    port.onDisconnect.addListener((): void => {
      subscription.unsubscribe();
      this.cancelSubscription(id);
    });

    return this.#koniState.chainService.getAssetLogoMap();
  }

  private subscribeChainLogoMap (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(settings.logo.chains.subscribe)'>(id, port);
    const subscription = this.#koniState.chainService.subscribeChainLogoMap().subscribe((rs) => {
      cb(rs);
    });

    port.onDisconnect.addListener((): void => {
      subscription.unsubscribe();
      this.cancelSubscription(id);
    });

    return this.#koniState.chainService.getChainLogoMap();
  }

  // Phishing detect
  private async passPhishingPage ({ url }: RequestPassPhishingPage) {
    return await this.#koniState.approvePassPhishingPage(url);
  }

  // Set environment config
  private saveAppConfig (request: RequestSaveAppConfig) {
    this.#koniState.saveEnvConfig('appConfig', request.appConfig);

    return true;
  }

  private saveBrowserConfig (request: RequestSaveBrowserConfig) {
    this.#koniState.saveEnvConfig('browserConfig', request.browserConfig);

    return true;
  }

  private saveOSConfig (request: RequestSaveOSConfig) {
    this.#koniState.saveEnvConfig('osConfig', request.osConfig);

    return true;
  }

  private async saveSubscanApiKey ({ apiKey }: RequestSaveSubscanApiKey) {
    return await this.#koniState.saveSubscanApiKey(apiKey);
  }

  private async getSubscanApiKey () {
    return await this.#koniState.getSubscanApiKey();
  }

  /// Wallet connect

  // Connect
  private async connectWalletConnect ({ uri }: RequestConnectWalletConnect): Promise<boolean> {
    await this.#koniState.walletConnectService.connect(uri);

    return true;
  }

  private connectWCSubscribe (id: string, port: chrome.runtime.Port): WalletConnectSessionRequest[] {
    const cb = createSubscription<'pri(walletConnect.requests.connect.subscribe)'>(id, port);
    const subscription = this.#koniState.requestService.connectWCSubject.subscribe((requests: WalletConnectSessionRequest[]): void =>
      cb(requests)
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
      subscription.unsubscribe();
    });

    return this.#koniState.requestService.allConnectWCRequests;
  }

  private async approveWalletConnectSession ({ accounts: selectedAccounts, id }: RequestApproveConnectWalletSession): Promise<boolean> {
    const request = this.#koniState.requestService.getConnectWCRequest(id);

    if (isProposalExpired(request.request.params)) {
      throw new Error('The proposal has been expired');
    }

    const wcId = request.request.id;
    const params = request.request.params;

    const requiredNamespaces: ProposalTypes.RequiredNamespaces = params.requiredNamespaces || {};
    const optionalNamespaces: ProposalTypes.OptionalNamespaces = params.optionalNamespaces || {};

    const availableNamespaces: ProposalTypes.RequiredNamespaces = {};

    const namespaces: SessionTypes.Namespaces = {};
    const chainInfoMap = this.#koniState.getChainInfoMap();

    Object.entries(requiredNamespaces)
      .forEach(([key, namespace]) => {
        if (isSupportWalletConnectNamespace(key)) {
          if (namespace.chains) {
            const unSupportChains = namespace.chains.filter((chain) => !isSupportWalletConnectChain(chain, chainInfoMap));

            if (unSupportChains.length) {
              throw new Error(getSdkError('UNSUPPORTED_CHAINS').message + ' ' + unSupportChains.toString());
            }

            availableNamespaces[key] = namespace;
          }
        } else {
          throw new Error(getSdkError('UNSUPPORTED_NAMESPACE_KEY').message + ' ' + key);
        }
      });

    Object.entries(optionalNamespaces)
      .forEach(([key, namespace]) => {
        if (isSupportWalletConnectNamespace(key)) {
          if (namespace.chains) {
            const supportChains = namespace.chains.filter((chain) => isSupportWalletConnectChain(chain, chainInfoMap)) || [];

            const requiredNameSpace = availableNamespaces[key];
            const defaultChains: string[] = [];

            if (requiredNameSpace) {
              availableNamespaces[key] = {
                chains: [...(requiredNameSpace.chains || defaultChains), ...(supportChains || defaultChains)],
                events: requiredNameSpace.events,
                methods: requiredNameSpace.methods
              };
            } else {
              if (supportChains.length) {
                availableNamespaces[key] = {
                  chains: supportChains,
                  events: namespace.events,
                  methods: namespace.methods
                };
              }
            }
          }
        }
      });

    Object.entries(availableNamespaces)
      .forEach(([key, namespace]) => {
        if (namespace.chains) {
          const accounts: string[] = selectedAccounts.filter((address) => {
            const [_namespace] = address.split(':');

            return _namespace === key;
          });

          const chains = uniqueStringArray(namespace.chains);

          namespaces[key] = {
            accounts,
            methods: namespace.methods,
            events: namespace.events,
            chains: chains
          };
        }
      });

    const result: ResultApproveWalletConnectSession = {
      id: wcId,
      namespaces: namespaces,
      relayProtocol: params.relays[0].protocol
    };

    await this.#koniState.walletConnectService.approveSession(result);
    request.resolve();

    return true;
  }

  private async rejectWalletConnectSession ({ id }: RequestRejectConnectWalletSession): Promise<boolean> {
    const request = this.#koniState.requestService.getConnectWCRequest(id);

    const wcId = request.request.id;

    if (isProposalExpired(request.request.params)) {
      request.reject(new Error('The proposal has been expired'));

      return true;
    }

    try {
      await this.#koniState.walletConnectService.rejectSession(wcId);
    } catch (e) {
      // The proposal can already be gone on the WalletConnect side (expired pairing, proposal
      // re-delivered by the relay after a restart); the request still has to leave the queue,
      // otherwise the confirmation can never be dismissed.
      console.error('Failed to reject WalletConnect session', e);
    } finally {
      request.reject(new Error('USER_REJECTED'));
    }

    return true;
  }

  private subscribeWalletConnectSessions (id: string, port: chrome.runtime.Port): SessionTypes.Struct[] {
    const cb = createSubscription<'pri(walletConnect.session.subscribe)'>(id, port);

    const subscription = this.#koniState.walletConnectService.sessionSubject.subscribe((rs) => {
      cb(rs);
    });

    port.onDisconnect.addListener((): void => {
      subscription.unsubscribe();
      this.cancelSubscription(id);
    });

    return this.#koniState.walletConnectService.sessions;
  }

  private async disconnectWalletConnectSession ({ topic }: RequestDisconnectWalletConnectSession): Promise<boolean> {
    await this.#koniState.walletConnectService.disconnect(topic);

    return true;
  }

  private WCNotSupportSubscribe (id: string, port: chrome.runtime.Port): WalletConnectNotSupportRequest[] {
    const cb = createSubscription<'pri(walletConnect.requests.notSupport.subscribe)'>(id, port);
    const subscription = this.#koniState.requestService.notSupportWCSubject.subscribe((requests: WalletConnectNotSupportRequest[]): void =>
      cb(requests)
    );

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
      subscription.unsubscribe();
    });

    return this.#koniState.requestService.allNotSupportWCRequests;
  }

  private approveWalletConnectNotSupport ({ id }: RequestApproveWalletConnectNotSupport): boolean {
    const request = this.#koniState.requestService.getNotSupportWCRequest(id);

    request.resolve();

    return true;
  }

  private rejectWalletConnectNotSupport ({ id }: RequestRejectWalletConnectNotSupport): boolean {
    const request = this.#koniState.requestService.getNotSupportWCRequest(id);

    request.reject(new Error('USER_REJECTED'));

    return true;
  }

  /// Manta

  private async enableMantaPay ({ address, password }: MantaPayEnableParams): Promise<MantaPayEnableResponse> { // always takes the current account
    function timeout () {
      return new Promise((resolve) => setTimeout(resolve, 1500));
    }

    try {
      await this.#koniState.chainService.enableChain(_DEFAULT_MANTA_ZK_CHAIN);
      this.#koniState.chainService.setMantaZkAssetSettings(true);

      const mnemonic = this.keyringExportMnemonic({ address, password });
      const { connectionStatus } = this.#koniState.chainService.getChainStatusByKey(_DEFAULT_MANTA_ZK_CHAIN);

      if (connectionStatus !== _ChainConnectionStatus.CONNECTED) { // TODO: do better
        await timeout();
      }

      const result = await this.#koniState.enableMantaPay(true, address, password, mnemonic.result);

      this.#skipAutoLock = true;
      await this.saveCurrentAccountProxy({ address });
      const unsubSyncProgress = await this.#koniState.chainService?.mantaPay?.subscribeSyncProgress();

      console.debug('Start initial sync for MantaPay');

      this.#koniState.initialSyncMantaPay(address)
        .then(() => {
          console.debug('Finished initial sync for MantaPay');

          this.#skipAutoLock = false;
          unsubSyncProgress && unsubSyncProgress();
        })
        .catch((e) => {
          console.error('Error syncing MantaPay', e);

          this.#skipAutoLock = false;
          unsubSyncProgress && unsubSyncProgress();
        });

      return {
        success: !!result,
        message: result ? MantaPayEnableMessage.SUCCESS : MantaPayEnableMessage.UNKNOWN_ERROR
      };
    } catch (e) {
      // @ts-ignore
      // eslint-disable-next-line @typescript-eslint/no-unsafe-call
      if (e.toString() === 'Error: Unable to decode using the supplied passphrase') {
        return {
          success: false,
          message: MantaPayEnableMessage.WRONG_PASSWORD
        };
      }

      return {
        success: false,
        message: MantaPayEnableMessage.UNKNOWN_ERROR
      };
    }
  }

  private async initSyncMantaPay (address: string) {
    if (this.#koniState.chainService?.mantaPay?.getSyncState().isSyncing || !MODULE_SUPPORT.MANTA_ZK) {
      return;
    }

    this.#skipAutoLock = true;
    await this.saveCurrentAccountProxy({ address });
    const unsubSyncProgress = await this.#koniState.chainService?.mantaPay?.subscribeSyncProgress();

    console.debug('Start initial sync for MantaPay');

    this.#koniState.initialSyncMantaPay(address)
      .then(() => {
        console.debug('Finished initial sync for MantaPay');

        this.#skipAutoLock = false;
        unsubSyncProgress && unsubSyncProgress();
        // make sure the sync state is set, just in case it gets unsubscribed
        this.#koniState.chainService?.mantaPay?.setSyncState({
          progress: 100,
          isSyncing: false
        });
      })
      .catch((e) => {
        console.error('Error syncing MantaPay', e);

        this.#skipAutoLock = false;
        unsubSyncProgress && unsubSyncProgress();
        this.#koniState.chainService?.mantaPay?.setSyncState({
          progress: 0,
          isSyncing: false
        });
      });
  }

  private async disableMantaPay (address: string) {
    return this.#koniState.disableMantaPay(address);
  }

  private async isTonBounceableAddress ({ address, chain }: RequestBounceableValidate) {
    try {
      const tonApi = this.#koniState.getTonApi(chain);
      const state = await tonApi.getAccountState(address);

      const isActive = state === 'active';
      const isBounceable = isBounceableAddress(address);

      return !isActive && isBounceable;
    } catch (error) {
      console.error(`Failed to validate address ${address} on chain ${chain}:`, error);

      return false;
    }
  }

  private subscribeMantaPayConfig (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(mantaPay.subscribeConfig)'>(id, port);
    const mantaPayConfigSubscription = this.#koniState.subscribeMantaPayConfig().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, mantaPayConfigSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.getMantaPayConfig('calamari');
  }

  private subscribeMantaPaySyncState (id: string, port: chrome.runtime.Port): MantaPaySyncState {
    const cb = createSubscription<'pri(mantaPay.subscribeSyncingState)'>(id, port);

    const syncingStateSubscription = this.#koniState.subscribeMantaPaySyncState()?.subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, syncingStateSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.chainService?.mantaPay?.getSyncState() || {
      isSyncing: false,
      progress: 0,
      needManualSync: false
    };
  }

  /* Metadata */

  private async findRawMetadata ({ genesisHash }: RequestFindRawMetadata): Promise<ResponseFindRawMetadata> {
    const { metadata, specVersion, types, userExtensions } = await this.#koniState.findMetadata(genesisHash);

    return {
      rawMetadata: metadata,
      specVersion,
      types,
      userExtensions
    };
  }

  private async calculateMetadataHash ({ chain }: RequestMetadataHash): Promise<ResponseMetadataHash> {
    const hash = await this.#koniState.calculateMetadataHash(chain);

    return {
      metadataHash: hash || ''
    };
  }

  private async shortenMetadata ({ chain, txBlob }: RequestShortenMetadata): Promise<ResponseShortenMetadata> {
    const shorten = await this.#koniState.shortenMetadata(chain, txBlob);

    return {
      txMetadata: shorten || ''
    };
  }

  /* Metadata */

  private async resolveDomainByAddress (request: ResolveDomainRequest) {
    const chainApi = this.#koniState.getSubstrateApi(request.chain);

    return await resolveAzeroDomainToAddress(request.domain, request.chain, chainApi.api);
  }

  private async resolveAddressByDomain (request: ResolveAddressToDomainRequest) {
    const chainApi = this.#koniState.getSubstrateApi(request.chain);

    return await resolveAzeroAddressToDomain(request.address, request.chain, chainApi.api);
  }

  /// Inject account
  private addInjects (request: RequestAddInjectedAccounts): boolean {
    this.#koniState.keyringService.context.addInjectAccounts(request.accounts);

    return true;
  }

  private removeInjects (request: RequestRemoveInjectedAccounts): boolean {
    this.#koniState.keyringService.context.removeInjectAccounts(request.addresses);

    return true;
  }

  private async subscribeYieldPoolInfo (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(yield.subscribePoolInfo)'>(id, port);

    await this.#koniState.earningService.waitForStarted();
    const yieldPoolSubscription = this.#koniState.earningService.subscribeYieldPoolInfo().subscribe({
      next: (rs) => {
        cb(Object.values(rs));
      }
    });

    this.createUnsubscriptionHandle(id, yieldPoolSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.earningService.getYieldPoolInfo();
  }

  private async earlyValidateJoin (request: RequestEarlyValidateYield) {
    return await this.#koniState.earningService.earlyValidateJoin(request);
  }

  private async getOptimalYieldPath (request: OptimalYieldPathParams) {
    return await this.#koniState.earningService.generateOptimalSteps(request);
  }

  private async handleYieldStep (inputData: RequestYieldStepSubmit): Promise<SWTransactionResponse> {
    const { data, errorOnTimeOut, isPassConfirmation, onSend, path, processId } = inputData;
    const { address } = data;

    let step: BriefProcessStep | undefined;

    if (processId) {
      const _step = path.steps[inputData.currentStep];

      step = {
        processId,
        stepId: _step.id
      };
    }

    if (!data) {
      if (step) {
        this.#koniState.transactionService.updateProcessStepStatus(step, { status: StepStatus.FAILED });
      }

      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INTERNAL_ERROR)]);
    }

    const isLastStep = inputData.currentStep + 1 === path.steps.length;

    const yieldValidation: TransactionError[] = await this.#koniState.earningService.validateYieldJoin({ data, path }); // TODO: validate, set to fail upon submission

    if (yieldValidation.length > 0) {
      if (step) {
        this.#koniState.transactionService.updateProcessStepStatus(step, { status: StepStatus.FAILED });
      }

      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors(yieldValidation);
    }

    let submitData: HandleYieldStepData;

    try {
      submitData = await this.#koniState.earningService.handleYieldJoin(inputData);
    } catch (e) {
      if (step) {
        this.#koniState.transactionService.updateProcessStepStatus(step, { status: StepStatus.FAILED });
      }

      throw e;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const { chainType, extrinsic, extrinsicType, transferNativeAmount, txChain, txData } = submitData;

    const isPoolSupportAlternativeFee = this.#koniState.earningService.isPoolSupportAlternativeFee(inputData.data.slug);
    const poolHandler = this.#koniState.earningService.getPoolHandler(data.slug);

    const isMintingStep = YIELD_EXTRINSIC_TYPES.includes(extrinsicType);

    const eventsHandler = (eventEmitter: TransactionEmitter) => {
      if (onSend) {
        eventEmitter.on('send', onSend);
      }
    };

    if (processId && poolHandler) {
      const convertFee = (fee: YieldTokenBaseInfo): CommonStepFeeInfo => {
        return {
          feeComponent: [{
            amount: fee.amount || '0',
            // TODO: Add fee type
            feeType: SwapFeeType.NETWORK_FEE,
            tokenSlug: fee.slug
          }],
          defaultFeeToken: fee.slug,
          feeOptions: [fee.slug]
        };
      };

      if (!this.#koniState.transactionService.checkProcessExist(processId) && step) {
        const lastStep = path.steps[path.steps.length - 1];
        const combineInfo: SummaryEarningProcessData = {
          // In real case, only `YIELD` have multiple steps
          type: lastStep.type === YieldStepType.JOIN_NOMINATION_POOL
            ? EarningProcessType.NOMINATION_POOL
            : lastStep.type === YieldStepType.NOMINATE
              ? EarningProcessType.NATIVE_STAKING
              : EarningProcessType.YIELD,
          data,
          brief: {
            amount: data.amount,
            chain: poolHandler.chain,
            token: poolHandler.metadataInfo.inputAsset,
            method: poolHandler.type
          }
        };

        await this.#koniState.transactionService.createProcessIfNeed({
          id: processId,
          address: reformatAddress(address),
          type: ProcessType.EARNING,
          combineInfo,
          currentStepId: step.stepId,
          steps: path.steps
            .map((step, index): ProcessStep => {
              const fee = convertFee(path.totalFee[index]);

              if (![YieldStepType.XCM, YieldStepType.DEFAULT, YieldStepType.TOKEN_APPROVAL].includes(step.type)) {
                const metadata = data;

                return {
                  ...step,
                  status: StepStatus.QUEUED,
                  fee,
                  metadata: metadata as unknown as Record<string, unknown>
                };
              }

              return {
                ...step,
                fee,
                status: StepStatus.QUEUED
              };
            })
            .filter((step) => step.type !== YieldStepType.DEFAULT),
          status: StepStatus.QUEUED
        });
      }
    }

    let balanceTypeForPool = BalanceType.TRANSFERABLE;

    if (!!poolHandler && [YieldPoolType.NATIVE_STAKING, YieldPoolType.NOMINATION_POOL].includes(poolHandler.type)) {
      balanceTypeForPool = BalanceType.TOTAL_MINUS_RESERVED;
    }

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: txChain,
      transaction: extrinsic,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: txData,
      extrinsicType, // change this depends on step
      chainType,
      resolveOnDone: !isLastStep,
      transferNativeAmount,
      balanceType: balanceTypeForPool,
      skipFeeValidation: isMintingStep && isPoolSupportAlternativeFee,
      errorOnTimeOut,
      ...this.createPassConfirmationParams(isPassConfirmation),
      eventsHandler,
      step,
      xcmFeeDryRun: extrinsicType === ExtrinsicType.TRANSFER_XCM ? submitData.xcmStepFee : undefined,
      xcmDestinationFee: submitData.xcmDestinationFee
    });
  }

  private async handleYieldLeave (params: RequestYieldLeave): Promise<SWTransactionResponse> {
    const { address, slug } = params;
    const leaveValidation = await this.#koniState.earningService.validateYieldLeave(params);

    if (leaveValidation.length > 0) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors(leaveValidation);
    }

    const [extrinsicType, extrinsic] = await this.#koniState.earningService.handleYieldLeave(params);
    const handler = this.#koniState.earningService.getPoolHandler(slug);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: handler?.chain || '',
      transaction: extrinsic,
      data: params, // TODO
      extrinsicType,
      chainType: handler?.transactionChainType || ChainType.SUBSTRATE
    });
  }

  private async getYieldPoolTargets (request: RequestGetYieldPoolTargets): Promise<ResponseGetYieldPoolTargets> {
    const { slug } = request;

    await this.#koniState.earningService.waitForStarted();
    const targets = await this.#koniState.earningService.getPoolTargets(slug);

    return {
      slug,
      targets
    };
  }

  private async subscribeYieldPosition (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(yield.subscribeYieldPosition)'>(id, port);

    await this.#koniState.earningService.waitForStarted();
    const yieldPositionSubscription = this.#koniState.earningService.subscribeYieldPosition().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, yieldPositionSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return await this.#koniState.earningService.getYieldPositionInfo();
  }

  private async subscribeYieldReward (id: string, port: chrome.runtime.Port): Promise<EarningRewardJson | null> {
    const cb = createSubscription<'pri(yield.subscribeYieldReward)'>(id, port);

    await this.#koniState.earningService.waitForStarted();
    const stakingRewardSubscription = this.#koniState.earningService.subscribeEarningReward().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, stakingRewardSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.earningService.getEarningRewards();
  }

  private async subscribeYieldRewardHistory (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(yield.subscribeRewardHistory)'>(id, port);

    await this.#koniState.earningService.waitForStarted();
    const rewardHistorySubscription = this.#koniState.earningService.subscribeEarningRewardHistory().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, rewardHistorySubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.earningService.getEarningRewardHistory();
  }

  private async subscribeEarningMinAmountPercent (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(yield.minAmountPercent)'>(id, port);

    await this.#koniState.earningService.waitForStarted();
    const earningMinAmountPercentSubscription = this.#koniState.earningService.subscribeMinAmountPercent().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, earningMinAmountPercentSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.earningService.getMinAmountPercent();
  }

  private handleValidateYieldProcess (inputData: ValidateYieldProcessParams) {
    return this.#koniState.earningService.validateYieldJoin(inputData);
  }

  private async yieldSubmitWithdrawal (params: RequestYieldWithdrawal): Promise<SWTransactionResponse> {
    const { address, slug } = params;
    const poolHandler = this.#koniState.earningService.getPoolHandler(slug);

    if (!poolHandler) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const extrinsic = await this.#koniState.earningService.handleYieldWithdraw(params);

    return await this.#koniState.transactionService.handleTransaction({
      address: address,
      chain: poolHandler.chain,
      transaction: extrinsic,
      data: params,
      extrinsicType: ExtrinsicType.STAKING_WITHDRAW,
      chainType: poolHandler?.transactionChainType || ChainType.SUBSTRATE
    });
  }

  private async yieldSubmitCancelWithdrawal (params: RequestStakeCancelWithdrawal): Promise<SWTransactionResponse> {
    const { address, selectedUnstaking, slug } = params;
    const poolHandler = this.#koniState.earningService.getPoolHandler(slug);

    if (!poolHandler || !selectedUnstaking) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const chain = poolHandler.chain;
    const extrinsic = await this.#koniState.earningService.handleYieldCancelUnstake(params);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      transaction: extrinsic,
      data: params,
      extrinsicType: ExtrinsicType.STAKING_CANCEL_UNSTAKE,
      chainType: poolHandler?.transactionChainType || ChainType.SUBSTRATE
    });
  }

  private async yieldSubmitClaimReward (params: RequestStakeClaimReward): Promise<SWTransactionResponse> {
    const { address, slug } = params;
    const poolHandler = this.#koniState.earningService.getPoolHandler(slug);

    if (!address || !poolHandler) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const extrinsic = await this.#koniState.earningService.handleYieldClaimReward(params);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: poolHandler.chain,
      transaction: extrinsic,
      data: params,
      extrinsicType: ExtrinsicType.STAKING_CLAIM_REWARD,
      chainType: poolHandler?.transactionChainType || ChainType.SUBSTRATE
    });
  }

  private async yieldGetEarningImpact (params: RequestEarningImpact) {
    const { slug } = params;

    const poolHandler = this.#koniState.earningService.getPoolHandler(slug);

    if (!poolHandler) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const slippage = await this.#koniState.earningService.yieldGetEarningImpact(params);

    return slippage;
  }

  private async handleYieldChangeValidator (params: SubmitChangeValidatorStaking) {
    const { address, slug } = params;

    const poolHandler = this.#koniState.earningService.getPoolHandler(slug);

    if (!poolHandler) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INVALID_PARAMS)]);
    }

    const extrinsic = await this.#koniState.earningService.handleYieldChangeValidator(params);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: poolHandler.chain,
      transaction: extrinsic,
      data: params,
      extrinsicType: ExtrinsicType.CHANGE_EARNING_VALIDATOR,
      chainType: ChainType.SUBSTRATE
    });
  }

  /* Campaign */

  private unlockDotCheckCanMint ({ address, network, slug }: RequestUnlockDotCheckCanMint) {
    return this.#koniState.mintCampaignService.unlockDotCampaign.canMint(address, slug, network);
  }

  private unlockDotSubscribeMintedData (id: string, port: chrome.runtime.Port, { transactionId }: RequestUnlockDotSubscribeMintedData) {
    const cb = createSubscription<'pri(campaign.unlockDot.subscribe)'>(id, port);

    const subscription = this.#koniState.mintCampaignService.unlockDotCampaign.subscribeMintedNft(transactionId, cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.mintCampaignService.unlockDotCampaign.getMintedNft(transactionId);
  }

  private async subscribeProcessingBanner (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(campaign.banner.subscribe)'>(id, port);

    const filterBanner = (data: CampaignData[]) => {
      const result: CampaignBanner[] = [];

      for (const item of data) {
        if (item.type === CampaignDataType.BANNER) {
          result.push(item);
        }
      }

      return result;
    };

    const callback = (data: CampaignData[]) => {
      cb(filterBanner(data));
    };

    const subscription = this.#koniState.campaignService.subscribeProcessingCampaign().subscribe({
      next: callback
    });

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return filterBanner(await this.#koniState.campaignService.getProcessingCampaign());
  }

  private async completeCampaignBanner ({ slug }: RequestCampaignBannerComplete) {
    const campaign = await this.#koniState.dbService.getCampaign(slug);

    if (campaign) {
      await this.#koniState.dbService.upsertCampaign({
        ...campaign,
        isDone: true
      });
    }

    return true;
  }

  private async subscribeCampaignPopupVisibility (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(campaign.popup.subscribeVisibility)'>(id, port);

    const popupVisibilitySubscription = this.#koniState.campaignService.subscribeCampaignPopupVisibility().subscribe((rs) => {
      cb(rs);
    });

    this.createUnsubscriptionHandle(id, popupVisibilitySubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return Promise.resolve(this.#koniState.campaignService.getIsPopupVisible());
  }

  private toggleCampaignPopup (value: ShowCampaignPopupRequest) {
    this.#koniState.campaignService.toggleCampaignPopup(value);

    return null;
  }

  private subscribeAppPopupData (id: string, port: chrome.runtime.Port): AppPopupData[] {
    const cb = createSubscription<'pri(campaign.popups.subscribe)'>(id, port);
    let ready = false;

    const callback = (rs: AppPopupData[]) => {
      if (ready) {
        cb(rs);
      }
    };

    const subscription = this.#koniState.mktCampaignService.subscribePopupsData(callback);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });
    ready = true;

    return this.#koniState.mktCampaignService.getAppPopupsData();
  }

  private subscribeAppBannerData (id: string, port: chrome.runtime.Port): AppBannerData[] {
    const cb = createSubscription<'pri(campaign.banners.subscribe)'>(id, port);
    let ready = false;

    const callback = (rs: AppBannerData[]) => {
      if (ready) {
        cb(rs);
      }
    };

    const subscription = this.#koniState.mktCampaignService.subscribeBannersData(callback);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });
    ready = true;

    return this.#koniState.mktCampaignService.getAppBannersData();
  }

  private subscribeAppConfirmationData (id: string, port: chrome.runtime.Port): AppConfirmationData[] {
    const cb = createSubscription<'pri(campaign.confirmations.subscribe)'>(id, port);
    let ready = false;

    const callback = (rs: AppConfirmationData[]) => {
      if (ready) {
        cb(rs);
      }
    };

    const subscription = this.#koniState.mktCampaignService.subscribeConfirmationsData(callback);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });
    ready = true;

    return this.#koniState.mktCampaignService.getAppConfirmationsData();
  }

  /* Campaign */

  /* Buy service */

  private async subscribeBuyTokens (id: string, port: chrome.runtime.Port): Promise<Record<string, BuyTokenInfo>> {
    const cb = createSubscription<'pri(buyService.tokens.subscribe)'>(id, port);
    let ready = false;

    const callback = (rs: Record<string, BuyTokenInfo>) => {
      if (ready) {
        cb(rs);
      }
    };

    const subscription = this.#koniState.buyService.subscribeBuyTokens(callback);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    await this.#koniState.eventService.waitBuyTokenReady;
    ready = true;

    return this.#koniState.buyService.getBuyTokens();
  }

  private async subscribeBuyServices (id: string, port: chrome.runtime.Port): Promise<Record<string, BuyServiceInfo>> {
    const cb = createSubscription<'pri(buyService.services.subscribe)'>(id, port);
    let ready = false;

    const callback = (rs: Record<string, BuyServiceInfo>) => {
      if (ready) {
        cb(rs);
      }
    };

    const subscription = this.#koniState.buyService.subscribeBuyServices(callback);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    await this.#koniState.eventService.waitBuyServiceReady;
    ready = true;

    return this.#koniState.buyService.getBuyServices();
  }

  /* Buy service */

  /* Swap service */
  private async subscribeSwapPairs (id: string, port: chrome.runtime.Port): Promise<SwapPair[]> {
    const cb = createSubscription<'pri(swapService.subscribePairs)'>(id, port);
    let ready = false;

    await this.#koniState.swapService.waitForStarted();

    const callback = (rs: SwapPair[]) => {
      if (ready) {
        cb(rs);
      }
    };

    const subscription = this.#koniState.swapService.subscribeSwapPairs(callback);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    ready = true;

    return this.#koniState.swapService.getSwapPairs();
  }

  /**
   * @deprecated Use function `handleSwapRequestV2` instead.
   */
  private async handleSwapRequest (request: SwapRequestV2): Promise<SwapRequestResult> {
    // @ts-ignore
    return Promise.resolve(null);
  }

  private async handleSwapRequestV2 (request: SwapRequestV2): Promise<SwapRequestResult> {
    return this.#koniState.swapService.handleSwapRequestV2(request);
  }

  private async getLatestSwapQuote (swapRequest: SwapRequestV2): Promise<SwapQuoteResponse> {
    const { swapQuoteResponse } = await this.#koniState.swapService.getLatestQuoteFromSwapRequest(swapRequest);

    return swapQuoteResponse;
  }

  private async validateSwapProcess (params: ValidateSwapProcessParams): Promise<TransactionError[]> {
    return this.#koniState.swapService.validateSwapProcessV2(params);
  }

  private async getBittensorSwapMax (request: RequestBittensorSwapMax): Promise<BittensorSwapMax> {
    return this.#koniState.swapService.getBittensorSwapMax(request);
  }

  private async getBittensorSwapEstimate (request: RequestBittensorSwapEstimate): Promise<BittensorSwapEstimate> {
    return this.#koniState.swapService.getBittensorSwapEstimate(request);
  }

  private async handleSwapStep (inputData: SwapSubmitParams): Promise<SWTransactionResponse> {
    const { address, errorOnTimeOut, isPassConfirmation, onSend, process, processId, quote, recipient } = inputData;
    let step: BriefProcessStep | undefined;

    if (processId) {
      const _step = process.steps[inputData.currentStep];

      step = {
        processId,
        stepId: _step.id
      };
    }

    if (!quote || !address || !process) {
      if (step) {
        this.#koniState.transactionService.updateProcessStepStatus(step, { status: StepStatus.FAILED });
      }

      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors([new TransactionError(BasicTxErrorType.INTERNAL_ERROR)]);
    }

    const isLastStep = inputData.currentStep + 1 === process.steps.length;

    const swapValidations: TransactionError[] = await this.#koniState.swapService.validateSwapProcessV2({ address, process, selectedQuote: quote, recipient, currentStep: inputData.currentStep });

    if (swapValidations.length > 0) {
      if (step) {
        this.#koniState.transactionService.updateProcessStepStatus(step, { status: StepStatus.FAILED });
      }

      return this.#koniState.transactionService
        .generateBeforeHandleResponseErrors(swapValidations);
    }

    let submitData: SwapSubmitStepData;

    try {
      submitData = await this.#koniState.swapService.handleSwapProcess(inputData);
    } catch (e) {
      if (step) {
        this.#koniState.transactionService.updateProcessStepStatus(step, { status: StepStatus.FAILED });
      }

      console.log('Error handling process step', e);

      throw e;
    }

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const { chainType, extrinsic, extrinsicType, isDutch, isPermit, transferNativeAmount, txChain, txData } = submitData;

    const eventsHandler = (eventEmitter: TransactionEmitter) => {
      if (onSend) {
        eventEmitter.on('send', onSend);
      }
    };

    if (processId) {
      if (!this.#koniState.transactionService.checkProcessExist(processId) && step) {
        const combineInfo: SwapBaseTxData = {
          provider: quote.provider,
          slippage: inputData.slippage,
          address,
          recipient,
          quote,
          process
        };

        await this.#koniState.transactionService.createProcessIfNeed({
          id: processId,
          address: reformatAddress(address),
          type: ProcessType.SWAP,
          currentStepId: step.stepId,
          combineInfo,
          steps: inputData.process.steps
            .map((step, index): ProcessStep => {
              const fee = inputData.process.totalFee[index];

              return {
                ...step,
                fee,
                status: StepStatus.QUEUED
              };
            })
            .filter((step) => step.type !== CommonStepType.DEFAULT),
          status: StepStatus.QUEUED
        });
      }
    }

    if (isPermit) {
      return await this.#koniState.transactionService.handlePermitTransaction({
        address,
        chain: txChain,
        transaction: extrinsic as unknown as SWPermitTransaction['transaction'],
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: txData,
        extrinsicType, // change this depends on step
        chainType,
        resolveOnDone: !isLastStep,
        transferNativeAmount,
        ...this.createPassConfirmationParams(isPassConfirmation),
        errorOnTimeOut,
        eventsHandler,
        step
      });
    }

    if (isDutch) {
      return await this.#koniState.transactionService.handleDutchTransaction({
        address,
        chain: txChain,
        transaction: extrinsic as unknown as SWDutchTransaction['transaction'],
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        data: txData,
        extrinsicType, // change this depends on step
        chainType,
        resolveOnDone: !isLastStep,
        transferNativeAmount,
        ...this.createPassConfirmationParams(isPassConfirmation),
        errorOnTimeOut,
        eventsHandler,
        step
      });
    }

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain: txChain,
      transaction: extrinsic,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      data: txData,
      extrinsicType, // change this depends on step
      chainType,
      resolveOnDone: !isLastStep,
      transferNativeAmount,
      ...this.createPassConfirmationParams(isPassConfirmation),
      errorOnTimeOut,
      eventsHandler,
      step
      // skipFeeValidation: chosenFeeToken && allowSkipValidation
    });
  }

  /* Swap service */

  /* Notification service */
  private async subscribeUnreadNotificationCountMap (id: string, port: chrome.runtime.Port): Promise<Record<string, number>> {
    const cb = createSubscription<'pri(inappNotification.subscribeUnreadNotificationCountMap)'>(id, port);

    const callback = (rs: Record<string, number>) => {
      cb(rs);
    };

    const subscription = this.#koniState.inappNotificationService.subscribeUnreadNotificationsCountMap(callback);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return await this.#koniState.inappNotificationService.getUnreadNotificationsCountMap();
  }

  private markAllReadNotification (params: MarkAllReadParams) {
    return this.#koniState.inappNotificationService.markAllRead(params);
  }

  private switchReadNotificationStatus (params: RequestSwitchStatusParams) {
    return this.#koniState.inappNotificationService.switchReadStatus(params);
  }

  private async fetchInappNotifications (params: GetNotificationParams) {
    return this.#koniState.inappNotificationService.fetchNotificationsByParams(params);
  }

  private async getInappNotification (id: string) {
    const result = await this.#koniState.inappNotificationService.getNotificationById(id);

    if (!result) {
      throw new Error('Notification not found');
    }

    return result;
  }

  /* Notification service */

  private async submitClaimAvailBridge (data: RequestClaimBridge) {
    const { address, chain, notification } = data;
    const extrinsicType = ExtrinsicType.CLAIM_BRIDGE;

    let transaction: SubmittableExtrinsic<'promise'> | TransactionConfig | null = null;
    let chainType: ChainType;

    if (isSubstrateAddress(address)) {
      const substrateApi = this.#koniState.getSubstrateApi(chain);

      transaction = await getClaimTxOnAvail(notification, substrateApi);
      chainType = ChainType.SUBSTRATE;
    } else {
      const evmApi = this.#koniState.getEvmApi(chain);
      const feeInfo = await this.#koniState.feeService.subscribeChainFee(getId(), chain, 'evm') as EvmFeeInfo;

      transaction = await getClaimTxOnEthereum(chain, notification, evmApi, feeInfo);
      chainType = ChainType.EVM;
    }

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      transaction,
      data,
      extrinsicType,
      chainType
    });
  }

  private async getIsClaimedPolygonBridge (data: RequestIsClaimedPolygonBridge) {
    if (data.chainslug !== COMMON_CHAIN_SLUGS.ETHEREUM_SEPOLIA) {
      throw new Error('Polygon zkEVM Mainnet Beta has sunset. Please use Polygon official Ethereum claim flow.');
    }

    const evmApi = this.#koniState.getEvmApi(data.chainslug);
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const isClaimed: boolean = await isClaimedPolygonBridge(data.chainslug, data.counter, data.sourceNetwork, evmApi);

    return isClaimed;
  }

  private async submitClaimPolygonBridge (data: RequestClaimBridge) {
    const { address, chain, notification } = data;
    const extrinsicType = ExtrinsicType.CLAIM_BRIDGE;

    let transaction: SubmittableExtrinsic<'promise'> | TransactionConfig | null = null;

    const metadata = notification.metadata as ClaimPolygonBridgeNotificationMetadata;

    if (metadata.bridgeType !== 'POS' && chain !== COMMON_CHAIN_SLUGS.ETHEREUM_SEPOLIA) {
      throw new Error('Polygon zkEVM Mainnet Beta has sunset. Please use Polygon official Ethereum claim flow.');
    }

    const evmApi = this.#koniState.getEvmApi(chain);
    const feeInfo = await this.#koniState.feeService.subscribeChainFee(getId(), chain, 'evm') as EvmFeeInfo;

    if (metadata.bridgeType === 'POS') {
      transaction = await getClaimPosBridge(chain, notification, evmApi, feeInfo);
    } else if (chain === COMMON_CHAIN_SLUGS.ETHEREUM_SEPOLIA) {
      transaction = await getClaimPolygonBridge(chain, notification, evmApi, feeInfo);
    }

    const chainType: ChainType = ChainType.EVM;

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      transaction,
      data,
      extrinsicType,
      chainType
    });
  }

  /* Ledger */

  private async subscribeLedgerGenericAllowChains (id: string, port: chrome.runtime.Port): Promise<string[]> {
    const cb = createSubscription<'pri(ledger.generic.allow)'>(id, port);

    await this.#koniState.eventService.waitLedgerReady;

    const subscription = this.#koniState.chainService.observable.ledgerGenericAllowChains.subscribe(cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.chainService.value.ledgerGenericAllowChains;
  }

  /* Ledger */

  /* Popular tokens */

  private subscribePriorityTokens (id: string, port: chrome.runtime.Port): TokenPriorityDetails {
    const cb = createSubscription<'pri(tokens.subscribePriority)'>(id, port);

    const subscription = this.#koniState.chainService.observable.priorityTokens.subscribe(cb);

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.chainService.value.priorityTokens;
  }

  /* Popular tokens */

  /* Multi process */

  private async handleSubmitProcessTransaction (_request: RequestSubmitProcessTransaction): Promise<SWTransactionResponse> {
    const { address, id: processId, request: requestData, type } = _request;

    const pair = keyring.getPair(address);

    if (!pair) {
      throw new Error('Pair not found');
    }

    const signMode = getAccountSignMode(address, pair.meta);

    if (signMode !== AccountSignMode.PASSWORD) {
      throw new Error('Account can not use this feature');
    }

    const setting = await new Promise<UiSettings>((resolve) => this.#koniState.settingService.getSettings(resolve));

    if (!setting.allowOneSign) {
      throw new Error('Wallet not enable this feature');
    }

    switch (type) {
      case ProcessType.EARNING:

      // eslint-disable-next-line no-fallthrough
      case ProcessType.SWAP: {
        const currentStep = requestData.currentStep;

        type SubmitFunction = (step: number, callback?: (rs: SWTransactionResponse) => void) => Promise<SWTransactionResponse>;

        let stepNums: number;
        let submitData: SubmitFunction;
        let waitXcmData: { chain: string, token: string, targetAmount: string, nextTxType: ExtrinsicType } | undefined;

        if (type === ProcessType.EARNING) {
          const data = requestData as RequestYieldStepSubmit;

          const poolHandler = this.#koniState.earningService.getPoolHandler(data.data.slug);

          if (poolHandler) {
            waitXcmData = {
              targetAmount: data.data.amount,
              chain: poolHandler.chain,
              token: poolHandler.metadataInfo.inputAsset,
              // TODO: Change this depends on pool
              nextTxType: ExtrinsicType.JOIN_YIELD_POOL
            };
          }

          submitData = async (step: number, callback?: (rs: SWTransactionResponse) => void): Promise<SWTransactionResponse> => {
            const isPassConfirmation = !callback;
            const onSend = callback
              // eslint-disable-next-line node/no-callback-literal
              ? (rs: TransactionEventResponse) => callback(rs as SWTransactionResponse)
              : undefined;

            return this.handleYieldStep({
              ...data,
              currentStep: step,
              isPassConfirmation,
              onSend,
              errorOnTimeOut: true,
              processId
            });
          };

          stepNums = data.path.steps.length;
        } else {
          const data = requestData as SwapSubmitParams;

          stepNums = data.process.steps.length;

          const inputAsset = this.#koniState.chainService.getAssetBySlug(data.quote.pair.from);

          waitXcmData = {
            targetAmount: data.quote.fromAmount,
            chain: inputAsset.originChain,
            token: inputAsset.slug,
            nextTxType: ExtrinsicType.SWAP
          };

          submitData = async (step: number, callback?: (rs: SWTransactionResponse) => void): Promise<SWTransactionResponse> => {
            const isPassConfirmation = !callback;

            const onSend = callback
              // eslint-disable-next-line node/no-callback-literal
              ? (rs: TransactionEventResponse) => callback(rs as SWTransactionResponse)
              : undefined;

            return this.handleSwapStep({
              ...data,
              currentStep: step,
              isPassConfirmation,
              onSend,
              errorOnTimeOut: true,
              processId
            });
          };
        }

        if (stepNums < 3) {
          throw new Error('Not need to use this feature');
        }

        const loopSubmit = async (submitFunc: SubmitFunction, step: number, callback?: (rs: SWTransactionResponse) => void): Promise<SWTransactionResponse> => {
          const isLastStep = step === stepNums - 1;

          const rs = await submitFunc(step, callback);

          if (isLastStep) {
            return rs;
          } else {
            if (rs.errors.length || rs.warnings.length) {
              return rs;
            }

            if (rs.extrinsicType === ExtrinsicType.TRANSFER_XCM) {
              await new Promise<void>((resolve) => {
                setTimeout(resolve, 60 * 1000);

                if (waitXcmData) {
                  let unsub = noop;

                  const onRs = (rs: AmountData) => {
                    if ((BigN(rs.value)).gte(BigN(waitXcmData?.targetAmount || '0'))) {
                      unsub();

                      resolve();
                    }
                  };

                  this.#koniState.balanceService.subscribeTransferableBalance(address, waitXcmData.chain, waitXcmData.token, waitXcmData.nextTxType, onRs)
                    .then(([_unsub, rs]) => {
                      unsub = _unsub;
                      onRs(rs);
                    })
                    .catch(console.error);
                }
              });
            }

            return loopSubmit(submitFunc, step + 1);
          }
        };

        return new Promise<SWTransactionResponse>((resolve, reject) => {
          loopSubmit(submitData, currentStep, resolve)
            .then(resolve)
            .catch(reject);
        });
      }
    }
  }

  private createPassConfirmationParams (pass = false): Pick<SWTransactionInput, 'isPassConfirmation' | 'signAfterCreate'> {
    if (pass) {
      return {
        isPassConfirmation: true,
        signAfterCreate: (id: string) => {
          this.signingApprovePasswordV2({ id }).catch(console.log);
        }
      };
    } else {
      return {
        isPassConfirmation: false
      };
    }
  }

  private async subscribeProcessById (request: RequestSubscribeProcessById, id: string, port: chrome.runtime.Port): Promise<ResponseSubscribeProcessById> {
    const cb = createSubscription<'pri(process.subscribe.id)'>(id, port);
    const observable = this.#koniState.dbService.observableProcessTransactionById(request.processId);
    const subscription = observable.subscribe((rs) => {
      // eslint-disable-next-line node/no-callback-literal
      cb({
        process: rs,
        id
      });
    });

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return {
      process: await this.#koniState.dbService.getProcessTransactionById(request.processId),
      id
    };
  }

  private subscribeProcessAlive (id: string, port: chrome.runtime.Port): ResponseSubscribeProcessAlive {
    const cb = createSubscription<'pri(process.subscribe.alive)'>(id, port);
    const observable = this.#koniState.transactionService.observables.aliveProcess;

    const convertData = (rs: Record<string, ProcessTransactionData>): ResponseSubscribeProcessAlive => {
      return {
        processes: rs
      };
    };

    const subscription = observable.subscribe((rs) => {
      cb(convertData(rs));
    });

    this.createUnsubscriptionHandle(id, subscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    const value = this.#koniState.transactionService.values.aliveProcess;

    return convertData(value);
  }

  /* Multi process */

  /* Migrate Unified Account */
  private async migrateUnifiedAndFetchEligibleSoloAccounts (request: RequestMigrateUnifiedAndFetchEligibleSoloAccounts): Promise<ResponseMigrateUnifiedAndFetchEligibleSoloAccounts> {
    const setMigratingMode = () => {
      this.saveUnifiedAccountMigrationInProgress({ isUnifiedAccountMigrationInProgress: true });
    };

    return await this.#koniState.keyringService.context.migrateUnifiedAndFetchEligibleSoloAccounts(request, setMigratingMode);
  }

  private migrateSoloAccount (request: RequestMigrateSoloAccount): ResponseMigrateSoloAccount {
    const proxyIds = request.soloAccounts.map((account) => account.proxyId);

    const response = this.#koniState.keyringService.context.migrateSoloAccount(request);
    const newProxyId = response.migratedUnifiedAccountId; // get from response to ensure account migration is done.
    const newName = request.accountName;

    try {
      this.#koniState.inappNotificationService.migrateNotificationProxyId(proxyIds, newProxyId, newName);
    } catch (error) {
      console.error('Error on migrating notification for unified account migration', error);
    }

    return response;
  }

  private pingSession (request: RequestPingSession): boolean {
    return this.#koniState.keyringService.context.pingSession(request);
  }

  private getSubstrateProxyAccountGroup (request: RequestGetSubstrateProxyAccountGroup) {
    return this.#koniState.substrateProxyAccountService.getSubstrateProxyAccountGroup(request);
  }

  private async handleAddSubstrateProxyAccount (params: RequestAddSubstrateProxyAccount): Promise<SWTransactionResponse> {
    const { address, chain } = params;
    const validationErrors = await this.#koniState.substrateProxyAccountService.validateAddSubstrateProxyAccount(params);

    if (validationErrors.length > 0) {
      return this.#koniState.transactionService.generateBeforeHandleResponseErrors(validationErrors);
    }

    const extrinsic = await this.#koniState.substrateProxyAccountService.addSubstrateProxyAccounts(params);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      transaction: extrinsic,
      data: params,
      extrinsicType: ExtrinsicType.ADD_SUBSTRATE_PROXY_ACCOUNT,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async handleRemoveSubstrateProxyAccount (params: RequestRemoveSubstrateProxyAccount): Promise<SWTransactionResponse> {
    const { address, chain } = params;

    const extrinsic = await this.#koniState.substrateProxyAccountService.removeSubstrateProxyAccounts(params);

    return await this.#koniState.transactionService.handleTransaction({
      address,
      chain,
      transaction: extrinsic,
      data: params,
      extrinsicType: ExtrinsicType.REMOVE_SUBSTRATE_PROXY_ACCOUNT,
      chainType: ChainType.SUBSTRATE
    });
  }

  /* Migrate Unified Account */

  /* Open Gov */

  private async handleVote (request: GovVoteRequest): Promise<SWTransactionResponse> {
    const extrinsic = await this.#koniState.openGovService.handleVote(request);

    return await this.#koniState.transactionService.handleTransaction({
      address: request.address,
      chain: request.chain,
      transaction: extrinsic,
      data: request,
      extrinsicType: ExtrinsicType.GOV_VOTE,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async handleRemoveVote (request: RemoveVoteRequest): Promise<SWTransactionResponse> {
    const extrinsic = await this.#koniState.openGovService.handleRemoveVote(request);

    return await this.#koniState.transactionService.handleTransaction({
      address: request.address,
      chain: request.chain,
      transaction: extrinsic,
      data: request,
      extrinsicType: ExtrinsicType.GOV_UNVOTE,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async handleUnlockVote (request: UnlockVoteRequest): Promise<SWTransactionResponse> {
    const extrinsic = await this.#koniState.openGovService.handleUnlockVote(request);

    return await this.#koniState.transactionService.handleTransaction({
      address: request.address,
      chain: request.chain,
      transaction: extrinsic,
      data: request,
      extrinsicType: ExtrinsicType.GOV_UNLOCK_VOTE,
      chainType: ChainType.SUBSTRATE
    });
  }

  private async subscribeGovLockedInfo (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(openGov.subscribeGovLockedInfo)'>(id, port);

    await this.#koniState.openGovService.waitForStarted();
    const govLockedInfoSubscription = this.#koniState.openGovService.subscribeGovLockedInfoSubject().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, govLockedInfoSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return await this.#koniState.openGovService.getGovLockedInfoInfo();
  }

  /* Open Gov */

  /* Multisig Acocunt */

  private async subscribePendingMultisigTx (id: string, port: chrome.runtime.Port) {
    const cb = createSubscription<'pri(multisig.subscribePendingMultisigTxs)'>(id, port);

    await this.#koniState.multisigService.waitForStarted();
    const pendingTxSubscription = this.#koniState.multisigService.subscribePendingMultisigTxMap().subscribe({
      next: (rs) => {
        cb(rs);
      }
    });

    this.createUnsubscriptionHandle(id, pendingTxSubscription.unsubscribe);

    port.onDisconnect.addListener((): void => {
      this.cancelSubscription(id);
    });

    return this.#koniState.multisigService.getPendingMultisigTxMap();
  }

  /* Multisig Acocunt */

  // --------------------------------------------------------------
  // eslint-disable-next-line @typescript-eslint/require-await
  public async handle<TMessageType extends MessageTypes> (id: string, type: TMessageType, request: RequestTypes[TMessageType], port: chrome.runtime.Port): Promise<ResponseType<TMessageType>> {
    clearTimeout(this.#lockTimeOut);

    if (this.#timeAutoLock > 0) {
      this.#lockTimeOut = setTimeout(() => {
        if (!this.#skipAutoLock) {
          this.keyringLock();
        }
      }, this.#timeAutoLock * 60 * 1000);
    }

    switch (type) {
      case 'pri(ping)':
        return 'pong';
      /// Clone from PolkadotJs
      case 'pri(accounts.export.json)':
        return this.accountsExport(request as RequestAccountExport);

      case 'pri(metadata.approve)':
        return this.metadataApprove(request as RequestMetadataApprove);

      case 'pri(metadata.get)':
        return this.metadataGet(request as string);

      case 'pri(metadata.list)':
        return this.metadataList();

      case 'pri(metadata.reject)':
        return this.metadataReject(request as RequestMetadataReject);

      case 'pri(metadata.requests)':
        return this.metadataSubscribe(id, port);

      case 'pri(signing.approve.signature)':
        return this.signingApproveSignature(request as RequestSigningApproveSignature);

      case 'pri(signing.cancel)':
        return this.signingCancel(request as RequestSigningCancel);

      case 'pri(signing.requests)':
        return this.signingSubscribe(id, port);

      case 'pri(window.open)':
        return this.windowOpen(request as WindowOpenParams);

      ///
      case 'pri(authorize.changeSiteAll)':
        return this.changeAuthorizationAll(request as RequestAuthorization, id, port);
      case 'pri(authorize.changeSite)':
        return this.changeAuthorization(request as RequestAuthorization, id, port);
      case 'pri(authorize.changeSitePerAccount)':
        return this.changeAuthorizationPerAcc(request as RequestAuthorizationPerAccount, id, port);
      case 'pri(authorize.changeSitePerSite)':
        return this.changeAuthorizationPerSite(request as RequestAuthorizationPerSite);
      case 'pri(authorize.changeSiteBlock)':
        return this.changeAuthorizationBlock(request as RequestAuthorizationBlock);
      case 'pri(authorize.forgetSite)':
        return this.forgetSite(request as RequestForgetSite, id, port);
      case 'pri(authorize.forgetAllSite)':
        return this.forgetAllSite(id, port);
      case 'pri(authorize.approveV2)':
        return this.authorizeApproveV2(request as RequestAuthorizeApproveV2);
      case 'pri(authorize.rejectV2)':
        return this.authorizeRejectV2(request as RequestAuthorizeReject);
      case 'pri(authorize.cancelV2)':
        return this.authorizeCancelV2(request as RequestAuthorizeCancel);
      case 'pri(authorize.requestsV2)':
        return this.authorizeSubscribeV2(id, port);
      case 'pri(authorize.listV2)':
        return this.getAuthListV2();
      case 'pri(authorize.toggle)':
        return this.toggleAuthorization2(request as string);
      case 'pri(authorize.switchCurrentNetwork)':
        return this.switchCurrentNetworkAuthorization(request as RequestSwitchCurrentNetworkAuthorization);
      case 'pri(settings.changeBalancesVisibility)':
        return await this.toggleBalancesVisibility();

      // Settings
      case 'pri(settings.subscribe)':
        return await this.subscribeSettings(id, port);
      case 'pri(settings.saveAccountAllLogo)':
        return this.saveAccountAllLogo(request as string, id, port);
      case 'pri(settings.saveCamera)':
        return this.setCamera(request as RequestCameraSettings);
      case 'pri(settings.saveTheme)':
        return this.saveTheme(request as ThemeNames);
      case 'pri(settings.saveBrowserConfirmationType)':
        return this.saveBrowserConfirmationType(request as BrowserConfirmationType);
      case 'pri(settings.saveAutoLockTime)':
        return this.setAutoLockTime(request as RequestChangeTimeAutoLock);
      case 'pri(settings.saveUnlockType)':
        return this.setUnlockType(request as RequestUnlockType);
      case 'pri(settings.saveEnableChainPatrol)':
        return this.setEnableChainPatrol(request as RequestChangeEnableChainPatrol);
      case 'pri(settings.saveNotificationSetup)':
        return this.saveNotificationSetup(request as NotificationSetup);
      case 'pri(settings.saveMigrationAcknowledgedStatus)':
        return this.saveMigrationAcknowledgedStatus(request as RequestSaveMigrationAcknowledgedStatus);
      case 'pri(settings.saveUnifiedAccountMigrationInProgress)':
        return this.saveUnifiedAccountMigrationInProgress(request as RequestSaveUnifiedAccountMigrationInProgress);
      case 'pri(settings.pingUnifiedAccountMigrationDone)':
        return this.pingUnifiedAccountMigrationDone();
      case 'pri(settings.saveShowZeroBalance)':
        return this.setShowZeroBalance(request as RequestChangeShowZeroBalance);
      case 'pri(settings.saveLanguage)':
        return this.setLanguage(request as RequestChangeLanguage);
      case 'pri(settings.saveShowBalance)':
        return this.setShowBalance(request as RequestChangeShowBalance);
      case 'pri(settings.update.allowOneSign)':
        return this.setAllowOneSign(request as RequestChangeAllowOneSign);

      case 'pri(price.getPrice)':
        return await this.getPrice();
      case 'pri(price.getSubscription)':
        return await this.subscribePrice(id, port);
      case 'pri(price.getHistory)':
        return await this.getHistoryTokenPrice(request as RequestGetHistoryTokenPriceData);
      case 'pri(price.checkCoinGeckoPriceSupport)':
        return this.checkCoinGeckoPriceSupport(request as string);
      case 'pri(price.subscribeCurrentTokenPrice)':
        return this.subscribeCurrentTokenPrice(request as string, id, port);
      case 'pri(settings.savePriceCurrency)':
        return await this.setPriceCurrency(request as RequestChangePriceCurrency);
      case 'pri(balance.getBalance)':
        return await this.getBalance();
      case 'pri(balance.getSubscription)':
        return await this.subscribeBalance(id, port);
      case 'pri(crowdloan.getCrowdloan)':
        return this.getCrowdloan();
      case 'pri(crowdloan.getCrowdloanContributions)':
        return this.getCrowdloanContributions(request as RequestCrowdloanContributions);
      case 'pri(crowdloan.getSubscription)':
        return this.subscribeCrowdloan(id, port);
      case 'pri(nft.getSubscription)':
        return await this.subscribeNft(id, port);
      case 'pri(nftCollection.getSubscription)':
        return await this.subscribeNftCollection(id, port);
      case 'pri(nft.getFullList)':
        return await this.handleGetNftFullList(request as NftFullListRequest);
      case 'pri(nft.getNftdetail)':
        return await this.handleGetNftDetail(request as NftDetailRequest);
      case 'pri(staking.getStaking)':
        return this.getStaking();
      case 'pri(staking.getSubscription)':
        return await this.subscribeStaking(id, port);
      case 'pri(stakingReward.getStakingReward)':
        return this.getStakingReward();
      case 'pri(stakingReward.getSubscription)':
        return this.subscribeStakingReward(id, port);
      case 'pri(transaction.history.getSubscription)':
        return await this.subscribeHistory(id, port);
      case 'pri(transaction.history.subscribe)':
        return this.subscribeHistoryByChainAndAddress(request as RequestSubscribeHistory, id, port);

        /* Earning */

        /* Info */

      case 'pri(yield.subscribePoolInfo)':
        return this.subscribeYieldPoolInfo(id, port);
      case 'pri(yield.getTargets)':
        return this.getYieldPoolTargets(request as RequestGetYieldPoolTargets);
      case 'pri(yield.subscribeYieldPosition)':
        return this.subscribeYieldPosition(id, port);
      case 'pri(yield.subscribeYieldReward)':
        return this.subscribeYieldReward(id, port);
      case 'pri(yield.subscribeRewardHistory)':
        return this.subscribeYieldRewardHistory(id, port);
      case 'pri(yield.minAmountPercent)':
        return this.subscribeEarningMinAmountPercent(id, port);

        /* Info */

        /* Actions */

        /* Join */

      case 'pri(yield.join.earlyValidate)':
        return await this.earlyValidateJoin(request as RequestEarlyValidateYield);
      case 'pri(yield.join.getOptimalPath)':
        return await this.getOptimalYieldPath(request as OptimalYieldPathParams);
      case 'pri(yield.join.handleStep)':
        return await this.handleYieldStep(request as RequestYieldStepSubmit);
      case 'pri(yield.join.validateProcess)':
        return await this.handleValidateYieldProcess(request as ValidateYieldProcessParams);

        /* Join */

        /* Others */

      case 'pri(yield.leave.submit)':
        return await this.handleYieldLeave(request as RequestYieldLeave);
      case 'pri(yield.withdraw.submit)':
        return await this.yieldSubmitWithdrawal(request as RequestYieldWithdrawal);
      case 'pri(yield.cancelWithdrawal.submit)':
        return await this.yieldSubmitCancelWithdrawal(request as RequestStakeCancelWithdrawal);
      case 'pri(yield.claimReward.submit)':
        return await this.yieldSubmitClaimReward(request as RequestStakeClaimReward);
      case 'pri(yield.getEarningImpact)':
        return await this.yieldGetEarningImpact(request as RequestEarningImpact);
      case 'pri(yield.getSubnetApr)':
        return await this.#koniState.earningService.getSubnetApr(request as RequestSubnetApr);
      case 'pri(yield.changeValidator.submit)':
        return await this.handleYieldChangeValidator(request as SubmitChangeValidatorStaking);
        /* Others */

        /* Actions */

        /* Earning */

      /* Account management */
      // Add account
      case 'pri(accounts.create.suriV2)':
        return this.accountsCreateSuriV2(request as RequestAccountCreateSuriV2);
      case 'pri(accounts.create.externalV2)':
        return await this.accountsCreateExternalV2(request as RequestAccountCreateExternalV2);
      case 'pri(accounts.create.multisig)':
        return await this.accountsCreateMultisig(request as RequestAccountCreateMultisig);
      case 'pri(accounts.create.hardwareV2)':
        return await this.accountsCreateHardwareV2(request as RequestAccountCreateHardwareV2);
      case 'pri(accounts.create.hardwareMultiple)':
        return await this.accountsCreateHardwareMultiple(request as RequestAccountCreateHardwareMultiple);
      case 'pri(accounts.create.withSecret)':
        return await this.accountsCreateWithSecret(request as RequestAccountCreateWithSecretKey);

      case 'pri(accounts.json.info)':
        return this.parseInfoSingleJson(request as RequestJsonGetAccountInfo);
      case 'pri(accounts.json.restoreV2)':
        return this.jsonRestoreV2(request as RequestJsonRestoreV2);

      case 'pri(accounts.json.batchInfo)':
        return this.parseInfoMultiJson(request as RequestBatchJsonGetAccountInfo);
      case 'pri(accounts.json.batchRestoreV2)':
        return this.batchRestoreV2(request as RequestBatchRestoreV2);
      case 'pri(seed.createV2)':
        return this.seedCreateV2(request as RequestMnemonicCreateV2);

      // Remove account
      case 'pri(accounts.forget)':
        return await this.accountsForgetOverride(request as RequestAccountProxyForget);

      // Validate account
      case 'pri(accounts.validate.seed)':
        return this.seedValidateV2(request as RequestMnemonicValidateV2);
      case 'pri(accounts.validate.privateKey)':
        return this.privateKeyValidateV2(request as RequestPrivateKeyValidateV2);
      case 'pri(accounts.validate.substrate.publicAndPrivateKey)':
        return this.checkPublicAndSecretKey(request as RequestCheckPublicAndSecretKey);
      case 'pri(accounts.validate.name)':
        return this.checkNameExists(request as RequestAccountNameValidate);
      case 'pri(accounts.validate.bounceable)':
        return this.isTonBounceableAddress(request as RequestBounceableValidate);

      // Export account
      case 'pri(accounts.export.privateKey)':
        return this.accountExportPrivateKey(request as RequestAccountExportPrivateKey);
      case 'pri(accounts.export.json.batch)':
        return this.batchExportV2(request as RequestAccountBatchExportV2);
      case 'pri(accounts.export.mnemonic)':
        return this.exportAccountProxyMnemonic(request as RequestExportAccountProxyMnemonic);

      // Subscribe account
      case 'pri(accounts.subscribeWithCurrentProxy)':
        return await this.accountsGetAllWithCurrentAddress(id, port);
      case 'pri(accounts.subscribeAccountsInputAddress)':
        return this.subscribeInputAddressData(request as RequestInputAccountSubscribe, id, port);

      // Save current account
      case 'pri(accounts.saveCurrentProxy)':
        return await this.saveCurrentAccountProxy(request as RequestCurrentAccountAddress);

      // Edit account
      case 'pri(accounts.edit)':
        return this.accountsEdit(request as RequestAccountProxyEdit);
      // Ton change wallet contract version
      case 'pri(accounts.ton.version.map)':
        return this.tonGetAllTonWalletContractVersion(request as RequestGetAllTonWalletContractVersion);
      case 'pri(accounts.ton.version.change)':
        return this.tonAccountChangeWalletContractVersion(request as RequestChangeTonWalletContractVersion);

      // Save contact address
      case 'pri(addressBook.saveRecent)':
        return this.saveRecentAccount(request as RequestSaveRecentAccount);
      case 'pri(addressBook.edit)':
        return this.editContactAccount(request as RequestEditContactAccount);
      case 'pri(addressBook.delete)':
        return this.deleteContactAccount(request as RequestDeleteContactAccount);

      // Subscribe address
      case 'pri(addressBook.subscribe)':
        return this.subscribeAddresses(id, port);

      case 'pri(accounts.resolveDomainToAddress)':
        return await this.resolveDomainByAddress(request as ResolveDomainRequest);
      case 'pri(accounts.resolveAddressToDomain)':
        return await this.resolveAddressByDomain(request as ResolveAddressToDomainRequest);

      // Inject account
      case 'pri(accounts.inject.add)':
        return this.addInjects(request as RequestAddInjectedAccounts);
      case 'pri(accounts.inject.remove)':
        return this.removeInjects(request as RequestRemoveInjectedAccounts);

        /* Account management */

      // ChainService
      case 'pri(chainService.subscribeChainInfoMap)':
        return this.subscribeChainInfoMap(id, port);
      case 'pri(chainService.subscribeChainStateMap)':
        return this.subscribeChainStateMap(id, port);
      case 'pri(chainService.subscribeChainStatusMap)':
        return this.subscribeChainStatusMap(id, port);
      case 'pri(chainService.subscribeXcmRefMap)':
        return this.subscribeXcmRefMap(id, port);
      case 'pri(chainService.getSupportedContractTypes)':
        return this.getSupportedSmartContractTypes();
      case 'pri(chainService.enableChain)':
        return await this.enableChain(request as EnableChainParams);
      case 'pri(chainService.enableChainWithPriorityAssets)':
        return await this.enableChainWithPriorityAssets(request as EnableChainParams);
      case 'pri(chainService.reconnectChain)':
        return await this.reconnectChain(request as string);
      case 'pri(chainService.disableChain)':
        return await this.disableChain(request as string);
      case 'pri(chainService.disableAllChains)':
        return await this.#koniState.disableAllChains();
      case 'pri(chainService.removeChain)':
        return this.removeCustomChain(request as string);
      case 'pri(chainService.validateCustomChain)':
        return await this.validateNetwork(request as ValidateNetworkRequest);
      case 'pri(chainService.upsertChain)':
        return await this.upsertChain(request as _NetworkUpsertParams);
      case 'pri(chainService.resetDefaultChains)':
        return this.resetDefaultNetwork();
      case 'pri(chainService.enableChains)':
        return await this.enableChains(request as EnableMultiChainParams);
      case 'pri(chainService.subscribeAssetRegistry)':
        return this.subscribeAssetRegistry(id, port);
      case 'pri(chainService.subscribeMultiChainAssetMap)':
        return this.subscribeMultiChainAssetMap(id, port);
      case 'pri(chainService.upsertCustomAsset)':
        return await this.upsertCustomToken(request as _ChainAsset);
      case 'pri(chainService.deleteCustomAsset)':
        return this.deleteCustomAsset(request as string);
      case 'pri(chainService.validateCustomAsset)':
        return await this.validateCustomAsset(request as _ValidateCustomAssetRequest);
      case 'pri(assetSetting.getSubscription)':
        return this.subscribeAssetSetting(id, port);
      case 'pri(assetSetting.update)':
        return await this.updateAssetSetting(request as AssetSettingUpdateReq);

      case 'pri(transfer.getAlphaLockedToMove)':
        return this.getAlphaLockedToMove(request as RequestAlphaLockedToMove);
      case 'pri(transfer.subscribe)':
        return this.subscribeMaxTransferable(request as RequestSubscribeTransfer, id, port);
      case 'pri(transfer.confirmation.subscribe)':
        return this.subscribeTransferableWhenConfirmation(request as RequestSubscribeTransfer, id, port);
      case 'pri(freeBalance.get)':
        return this.getAddressTransferableBalance(request as RequestFreeBalance);
      case 'pri(freeBalance.subscribe)':
        return this.subscribeAddressTransferableBalance(request as RequestFreeBalance, id, port);
      case 'pri(availableBalance.getBalanceByType)':
        return this.getAddressAvailableBalanceByType(request as RequestAvailableBalanceByType);
      case 'pri(availableBalance.subscribeBalanceByType)':
        return this.subscribeAddressAvailableBalanceByType(request as RequestAvailableBalanceByType, id, port);
      case 'pri(subscription.cancel)':
        return this.cancelSubscription(request as string);
      case 'pri(chainService.recoverSubstrateApi)':
        return this.recoverDotSamaApi(request as string);

      /// Send NFT
      case 'pri(evmNft.submitTransaction)':
        return this.evmNftSubmitTransaction(request as NftTransactionRequest);
      case 'pri(substrateNft.submitTransaction)':
        return this.substrateNftSubmitTransaction(request as NftTransactionRequest);

      /// Transfer
      case 'pri(accounts.transfer)':
        return await this.makeTransfer(request as RequestSubmitTransfer);
      case 'pri(accounts.bitcoin.dapp.transfer.confirmation)':
        return await this.makeBitcoinDappTransferConfirmation(request as RequestSubmitTransfer);
      case 'pri(accounts.psbt.transfer.confirmation)':
        return await this.makePsbtTransferAfterConfirmation(request as RequestSubmitSignPsbtTransfer);
      case 'pri(accounts.crossChainTransfer)':
        return await this.makeCrossChainTransfer(request as RequestCrossChainTransfer);
      case 'pri(accounts.getOptimalTransferProcess)':
        return await this.getOptimalTransferProcess(request as RequestOptimalTransferProcess);
      case 'pri(accounts.approveSpending)':
        return await this.approveSpending(request as TokenSpendingApprovalParams);
      case 'pri(customFee.getTokensCanPayFee)':
        return this.getTokensCanPayFee(request as RequestGetTokensCanPayFee);
      case 'pri(customFee.getAmountForPair)':
        return this.getAmountForPair(request as RequestGetAmountForPair);

      /// Sign QR
      case 'pri(qr.transaction.parse.substrate)':
        return this.parseSubstrateTransaction(request as RequestParseTransactionSubstrate);
      case 'pri(qr.transaction.parse.evm)':
        return await this.parseEVMRLP(request as RequestQrParseRLP);
      case 'pri(qr.sign.substrate)':
        return this.qrSignSubstrate(request as RequestQrSignSubstrate);
      case 'pri(qr.sign.evm)':
        return await this.qrSignEVM(request as RequestQrSignEvm);

      /// External account request
      case 'pri(account.external.reject)':
        return this.rejectExternalRequest(request as RequestRejectExternalRequest);
      case 'pri(account.external.resolve)':
        return this.resolveQrTransfer(request as RequestResolveExternalRequest);

      case 'pri(confirmations.subscribe)':
        return this.subscribeConfirmations(id, port);
      case 'pri(confirmationsTon.subscribe)':
        return this.subscribeConfirmationsTon(id, port);
      case 'pri(confirmationsCardano.subscribe)':
        return this.subscribeConfirmationsCardano(id, port);
      case 'pri(confirmationsBitcoin.subscribe)':
        return this.subscribeConfirmationsBitcoin(id, port);
      case 'pri(confirmations.complete)':
        return await this.completeConfirmation(request as RequestConfirmationComplete);
      case 'pri(confirmationsTon.complete)':
        return await this.completeConfirmationTon(request as RequestConfirmationCompleteTon);
      case 'pri(confirmationsCardano.complete)':
        return await this.completeConfirmationCardano(request as RequestConfirmationCompleteCardano);
      case 'pri(confirmationsBitcoin.complete)':
        return await this.completeConfirmationBitcoin(request as RequestConfirmationCompleteBitcoin);

      /// Stake
      case 'pri(bonding.getBondingOptions)':
        return await this.getBondingOptions(request as BondingOptionParams);
      case 'pri(bonding.getNominationPoolOptions)':
        return await this.getNominationPoolOptions(request as string);
      case 'pri(bonding.subscribeChainStakingMetadata)':
        return await this.subscribeChainStakingMetadata(id, port);
      case 'pri(bonding.subscribeNominatorMetadata)':
        return await this.subscribeStakingNominatorMetadata(id, port);
      case 'pri(bonding.submitBondingTransaction)':
        return await this.submitBonding(request as RequestBondingSubmit);
      case 'pri(unbonding.submitTransaction)':
        return await this.submitUnbonding(request as RequestUnbondingSubmit);
      case 'pri(staking.submitClaimReward)':
        return await this.submitStakeClaimReward(request as RequestStakeClaimReward);
      case 'pri(staking.submitCancelWithdrawal)':
        return await this.submitCancelStakeWithdrawal(request as RequestStakeCancelWithdrawal);
      case 'pri(staking.submitTuringCompound)':
        return await this.submitTuringStakeCompounding(request as RequestTuringStakeCompound);
      case 'pri(staking.submitTuringCancelCompound)':
        return await this.submitTuringCancelStakeCompound(request as RequestTuringCancelStakeCompound);
      case 'pri(bonding.nominationPool.submitBonding)':
        return await this.submitPoolBonding(request as RequestStakePoolingBonding);
      case 'pri(bonding.nominationPool.submitUnbonding)':
        return await this.submitPoolingUnbonding(request as RequestStakePoolingUnbonding);

      // EVM Transaction
      case 'pri(evm.transaction.parse.input)':
        return await this.parseContractInput(request as RequestParseEvmContractInput);

      // Auth Url subscribe
      case 'pri(authorize.subscribe)':
        return await this.subscribeAuthUrls(id, port);

      // Phishing page
      case 'pri(phishing.pass)':
        return await this.passPhishingPage(request as RequestPassPhishingPage);

      // Set Environment config
      case 'pri(settings.saveAppConfig)':
        return this.saveAppConfig(request as RequestSaveAppConfig);
      case 'pri(settings.saveBrowserConfig)':
        return this.saveBrowserConfig(request as RequestSaveBrowserConfig);
      case 'pri(settings.saveOSConfig)':
        return this.saveOSConfig(request as RequestSaveOSConfig);
      case 'pri(settings.saveSubscanApiKey)':
        return await this.saveSubscanApiKey(request as RequestSaveSubscanApiKey);
      case 'pri(settings.getSubscanApiKey)':
        return await this.getSubscanApiKey();

      /// Keyring state
      case 'pri(keyring.subscribe)':
        return this.keyringStateSubscribe(id, port);
      case 'pri(keyring.change)':
        return await this.keyringChangeMasterPassword(request as RequestChangeMasterPassword);
      case 'pri(keyring.migrate)':
        return this.keyringMigrateMasterPassword(request as RequestMigratePassword);
      case 'pri(keyring.unlock)':
        return this.keyringUnlock(request as RequestUnlockKeyring);

      case 'pri(keyring.passkeyUnlock.get)': {
        const unlockContext: PasskeyUnlockContext | null = await getPasskeyUnlockContext();

        return unlockContext;
      }

      case 'pri(keyring.passkeyUnlock.enroll)':
        return await this.passkeyUnlockEnroll(request as RequestPasskeyUnlockEnroll, port);
      case 'pri(keyring.passkeyUnlock.authenticate)':
        return await this.passkeyUnlockAuthenticate(request as RequestPasskeyUnlockAuthenticate, port);
      case 'pri(keyring.passkeyUnlock.remove)':
        return await removePasskeyUnlock();
      case 'pri(keyring.lock)':
        return this.keyringLock();
      case 'pri(keyring.export.mnemonic)':
        return this.keyringExportMnemonic(request as RequestKeyringExportMnemonic);
      case 'pri(keyring.reset)':
        return await this.resetWallet(request as RequestResetWallet);

      /// Signing external
      case 'pri(signing.approve.passwordV2)':
        return this.signingApprovePasswordV2(request as RequestSigningApprovePasswordV2);

      /// Derive account
      case 'pri(accounts.derive.validateV2)':
        return this.validateDerivePath(request as RequestDeriveValidateV2);
      case 'pri(accounts.derive.getList)':
        return this.getListDeriveAccounts(request as RequestGetDeriveAccounts);
      case 'pri(accounts.derive.create.multiple)':
        return this.derivationCreateMultiple(request as RequestDeriveCreateMultiple);
      case 'pri(accounts.derive.createV3)':
        return this.derivationCreateV3(request as RequestDeriveCreateV3);
      case 'pri(accounts.derive.suggestion)':
        return this.getDeriveSuggestion(request as RequestGetDeriveSuggestion);

      // Transaction
      case 'pri(transactions.getOne)':
        return this.getTransaction(request as RequestGetTransaction);
      case 'pri(transactions.subscribe)':
        return this.subscribeTransactions(id, port);

      // Notification
      case 'pri(notifications.subscribe)':
        return this.subscribeNotifications(id, port);

      case 'pri(cron.reload)':
        return await this.reloadCron(request as CronReloadRequest);

      case 'pri(settings.getLogoMaps)':
        return await this.getLogoMap();
      case 'pri(settings.logo.assets.subscribe)':
        return this.subscribeAssetLogoMap(id, port);
      case 'pri(settings.logo.chains.subscribe)':
        return this.subscribeChainLogoMap(id, port);

      /// Wallet Connect
      case 'pri(walletConnect.connect)':
        return this.connectWalletConnect(request as RequestConnectWalletConnect);
      case 'pri(walletConnect.requests.connect.subscribe)':
        return this.connectWCSubscribe(id, port);
      case 'pri(walletConnect.session.approve)':
        return this.approveWalletConnectSession(request as RequestApproveConnectWalletSession);
      case 'pri(walletConnect.session.reject)':
        return this.rejectWalletConnectSession(request as RequestRejectConnectWalletSession);
      case 'pri(walletConnect.session.subscribe)':
        return this.subscribeWalletConnectSessions(id, port);
      case 'pri(walletConnect.session.disconnect)':
        return this.disconnectWalletConnectSession(request as RequestDisconnectWalletConnectSession);

      // Not support
      case 'pri(walletConnect.requests.notSupport.subscribe)':
        return this.WCNotSupportSubscribe(id, port);
      case 'pri(walletConnect.notSupport.approve)':
        return this.approveWalletConnectNotSupport(request as RequestApproveWalletConnectNotSupport);
      case 'pri(walletConnect.notSupport.reject)':
        return this.rejectWalletConnectNotSupport(request as RequestRejectWalletConnectNotSupport);

      // Manta
      case 'pri(mantaPay.enable)':
        return await this.enableMantaPay(request as MantaPayEnableParams);
      case 'pri(mantaPay.initSyncMantaPay)':
        return await this.initSyncMantaPay(request as string);
      case 'pri(mantaPay.subscribeConfig)':
        return await this.subscribeMantaPayConfig(id, port);
      case 'pri(mantaPay.disable)':
        return await this.disableMantaPay(request as string);
      case 'pri(mantaPay.subscribeSyncingState)':
        return this.subscribeMantaPaySyncState(id, port);

        /* Campaign */

      case 'pri(campaign.unlockDot.canMint)':
        return this.unlockDotCheckCanMint(request as RequestUnlockDotCheckCanMint);
      case 'pri(campaign.unlockDot.subscribe)':
        return this.unlockDotSubscribeMintedData(id, port, request as RequestUnlockDotSubscribeMintedData);
      case 'pri(campaign.popup.subscribeVisibility)':
        return this.subscribeCampaignPopupVisibility(id, port);
      case 'pri(campaign.popup.toggle)':
        return this.toggleCampaignPopup(request as ShowCampaignPopupRequest);
      case 'pri(campaign.popups.subscribe)':
        return this.subscribeAppPopupData(id, port);
      case 'pri(campaign.banners.subscribe)':
        return this.subscribeAppBannerData(id, port);
      case 'pri(campaign.confirmations.subscribe)':
        return this.subscribeAppConfirmationData(id, port);

        /* Campaign */

      // Metadata
      case 'pri(metadata.find)':
        return this.findRawMetadata(request as RequestFindRawMetadata);
      case 'pri(metadata.hash)':
        return this.calculateMetadataHash(request as RequestMetadataHash);
      case 'pri(metadata.transaction.shorten)':
        return this.shortenMetadata(request as RequestShortenMetadata);

      /* Campaign */
      case 'pri(campaign.banner.subscribe)':
        return this.subscribeProcessingBanner(id, port);
      case 'pri(campaign.banner.complete)':
        return this.completeCampaignBanner(request as RequestCampaignBannerComplete);
        /* Campaign */

        /* Buy service */
      case 'pri(buyService.tokens.subscribe)':
        return this.subscribeBuyTokens(id, port);
      case 'pri(buyService.services.subscribe)':
        return this.subscribeBuyServices(id, port);
        /* Buy service */

        /* Database */
      case 'pri(database.export)':
        return this.#koniState.dbService.exportDB();
      case 'pri(database.import)':
        return this.#koniState.dbService.importDB(request as string);
      case 'pri(database.exportJson)':
        return this.#koniState.dbService.getExportJson();
      case 'pri(database.migrateLocalStorage)':
        return this.#koniState.migrateMV3LocalStorage(request as string);
      case 'pri(database.setLocalStorage)':
        return this.#koniState.setStorageFromWS(request as StorageDataInterface);
      case 'pri(database.getLocalStorage)':
        return this.#koniState.getStorageFromWS(request as string);
        /* Database */

        /* Swap service */
      case 'pri(swapService.subscribePairs)':
        return this.subscribeSwapPairs(id, port);
      case 'pri(swapService.handleSwapRequest)':
        return this.handleSwapRequest(request as SwapRequestV2);
      case 'pri(swapService.handleSwapRequestV2)':
        return this.handleSwapRequestV2(request as SwapRequestV2);
      case 'pri(swapService.getLatestQuote)':
        return this.getLatestSwapQuote(request as SwapRequestV2);
      case 'pri(swapService.validateSwapProcess)':
        return this.validateSwapProcess(request as ValidateSwapProcessParams);
      case 'pri(swapService.getBittensorSwapMax)':
        return this.getBittensorSwapMax(request as RequestBittensorSwapMax);
      case 'pri(swapService.getBittensorSwapEstimate)':
        return this.getBittensorSwapEstimate(request as RequestBittensorSwapEstimate);
      case 'pri(swapService.handleSwapStep)':
        return this.handleSwapStep(request as SwapSubmitParams);
        /* Swap service */

        /* Notification service */
      case 'pri(inappNotification.subscribeUnreadNotificationCountMap)':
        return await this.subscribeUnreadNotificationCountMap(id, port);
      case 'pri(inappNotification.markAllReadNotification)':
        return this.markAllReadNotification(request as MarkAllReadParams);
      case 'pri(inappNotification.switchReadNotificationStatus)':
        return this.switchReadNotificationStatus(request as RequestSwitchStatusParams);
      case 'pri(inappNotification.fetch)':
        return this.fetchInappNotifications(request as GetNotificationParams);
      case 'pri(inappNotification.get)':
        return this.getInappNotification(request as string);
      case 'pri(inappNotification.isClaimedPolygonBridge)':
        return this.getIsClaimedPolygonBridge(request as RequestIsClaimedPolygonBridge);
        /* Notification service */

        /* Avail Bridge */
      case 'pri(availBridge.submitClaimAvailBridgeOnAvail)':
        return this.submitClaimAvailBridge(request as RequestClaimBridge);
        /* Avail Bridge */

        /* Polygon Bridge */
      case 'pri(polygonBridge.submitClaimPolygonBridge)':
        return this.submitClaimPolygonBridge(request as RequestClaimBridge);
        /* Polygon Bridge */

        /* Ledger */
      case 'pri(ledger.generic.allow)':
        return this.subscribeLedgerGenericAllowChains(id, port);
        /* Ledger */

        /* Priority tokens */
      case 'pri(tokens.subscribePriority)':
        return this.subscribePriorityTokens(id, port);
        /* Priority tokens */

        /* Multi process */
      case 'pri(process.transaction.submit)':
        return this.handleSubmitProcessTransaction(request as RequestSubmitProcessTransaction);
      case 'pri(process.subscribe.id)':
        return this.subscribeProcessById(request as RequestSubscribeProcessById, id, port);
      case 'pri(process.subscribe.alive)':
        return this.subscribeProcessAlive(id, port);
        /* Multi process */

        /* Migrate Unified Account */
      case 'pri(migrate.migrateUnifiedAndFetchEligibleSoloAccounts)':
        return await this.migrateUnifiedAndFetchEligibleSoloAccounts(request as RequestMigrateUnifiedAndFetchEligibleSoloAccounts);
      case 'pri(migrate.migrateSoloAccount)':
        return this.migrateSoloAccount(request as RequestMigrateSoloAccount);
      case 'pri(migrate.pingSession)':
        return this.pingSession(request as RequestPingSession);
        /* Migrate Unified Account */

      /* Gov */
      case 'pri(openGov.vote)':
        return this.handleVote(request as GovVoteRequest);
      case 'pri(openGov.unvote)':
        return this.handleRemoveVote(request as RemoveVoteRequest);
      case 'pri(openGov.unlockVote)':
        return this.handleUnlockVote(request as UnlockVoteRequest);
      case 'pri(openGov.subscribeGovLockedInfo)':
        return this.subscribeGovLockedInfo(id, port);
        /* Gov */

        /* Multisig Account */
      case 'pri(multisig.subscribePendingMultisigTxs)':
        return await this.subscribePendingMultisigTx(id, port);
      case 'pri(multisig.getPendingMultisigTxs)':
        return this.#koniState.multisigService.getPendingTxsForMultisigAddress(request as RequestGetPendingTxs);
      case 'pri(multisig.approvePendingTx)':
        return await this.approvePendingTx(request as ApprovePendingTxRequest);
      case 'pri(multisig.executePendingTx)':
        return await this.executePendingTx(request as ExecutePendingTxRequest);
      case 'pri(multisig.cancelPendingTx)':
        return await this.cancelPendingTx(request as CancelPendingTxRequest);
      case 'pri(multisig.initMultisigTx)':
        return await this.initMultisigTx(request as InitMultisigTxRequest);
      case 'pri(multisig.prepareSignRequest)':
        return await this.prepareMultisigSignRequest(request as PrepareMultisigSignRequest);
      case 'pri(multisig.getSignableAccountInfos)':
        return this.#koniState.keyringService.context.getSignableAccountInfos(request as RequestGetSignableAccountInfos);
        /* Multisig Account */

      // Proxy
      case 'pri(substrateProxyAccount.getGroupInfo)':
        return this.getSubstrateProxyAccountGroup(request as RequestGetSubstrateProxyAccountGroup);
      case 'pri(substrateProxyAccount.add)':
        return this.handleAddSubstrateProxyAccount(request as RequestAddSubstrateProxyAccount);
      case 'pri(substrateProxyAccount.remove)':
        return this.handleRemoveSubstrateProxyAccount(request as RequestRemoveSubstrateProxyAccount);
      case 'pri(substrateProxyAccount.handleProxyWrappedTx)':
        return this.handleSubstrateProxyWrappedTx(request as HandleSubstrateProxyWrappedTxRequest);
      // Default
      default:
        throw new Error(`Unable to handle message of type ${type}`);
    }
  }
}
