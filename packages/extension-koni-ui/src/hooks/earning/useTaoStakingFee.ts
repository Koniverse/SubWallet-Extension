// Copyright 2019-2022 @polkadot/extension-koni-ui authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { ExtrinsicType } from '@subwallet/extension-base/background/KoniTypes';
import { YieldPoolInfo, YieldPoolType } from '@subwallet/extension-base/types';
import { balanceNoPrefixFormater } from '@subwallet/extension-base/utils';
import { getEarningImpact } from '@subwallet/extension-koni-ui/messaging';
import { formatNumber } from '@subwallet/react-ui';
import BigN from 'bignumber.js';
import { useEffect, useMemo, useState } from 'react';

const useTaoStakingFee = (
  poolInfo: YieldPoolInfo,
  amount: string,
  decimals: number,
  netuid: number,
  type: ExtrinsicType,
  setLoadingExternal?: (loading: boolean) => void
) => {
  const [stakingFee, setStakingFee] = useState<string | undefined>();
  const [earningSlippage, setEarningSlippage] = useState<number>(0);
  const [earningRate, setEarningRate] = useState<number>(0);
  // What the trade returns after its fee and price impact, in the output's smallest unit, and the amount it is for
  const [simulated, setSimulated] = useState<{ amount: string, out?: string }>();

  const isSubnetStaking = useMemo(() => [YieldPoolType.SUBNET_STAKING].includes(poolInfo.type), [poolInfo.type]);

  useEffect(() => {
    let isSync = true;

    const timeout = setTimeout(() => {
      if (!poolInfo || !isSubnetStaking) {
        return;
      }

      setLoadingExternal?.(true);

      getEarningImpact({
        slug: poolInfo.slug,
        value: amount,
        netuid,
        type
      })
        .then((impact) => {
          if (!isSync) {
            return;
          }

          // A fee under the 6 decimals the formatter shows reads "0 TAO": leave it out so no fee notice shows
          const isFeeShown = new BigN(impact.stakingTaoFee || 0).gte(new BigN(10).pow(decimals - 6));

          setStakingFee(isFeeShown ? formatNumber(impact.stakingTaoFee || '0', decimals, balanceNoPrefixFormater) : undefined);
          setEarningSlippage(impact.slippage);
          setEarningRate(impact.rate);
          setSimulated({ amount, out: impact.expectedOut });
        })
        .catch((error) => {
          console.error('Failed to get earning impact:', error);
        })
        .finally(() => {
          if (isSync) {
            setLoadingExternal?.(false);
          }
        });
    }, 300);

    return () => {
      isSync = false;
      clearTimeout(timeout);
    };
  }, [poolInfo, amount, decimals, type, netuid, setLoadingExternal, isSubnetStaking]);

  // Only for the amount simulated: until the new amount's arrives, callers show the amount at spot
  const expectedOut = simulated && simulated.amount === amount ? simulated.out : undefined;

  return { stakingFee, earningRate, earningSlippage, expectedOut };
};

export default useTaoStakingFee;
