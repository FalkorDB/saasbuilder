import { colors } from "src/themeConfig";
import { Text } from "components/Typography/Typography";

import { CostEstimate, formatUSD, TIER_RATES } from "../utils/costEstimate";

type InstanceCostEstimateProps = {
  estimate: CostEstimate | null;
};

const formatNumber = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);

const getBreakdown = (estimate: CostEstimate): string => {
  const { tier, nodeCount, coresPerNode, memoryGBPerNode } = estimate;
  const rates = TIER_RATES[tier];
  const nodes = `${nodeCount} node${nodeCount === 1 ? "" : "s"}`;
  const memory = `${formatNumber(memoryGBPerNode)} GB × ${formatUSD(rates.perGBHour)}/GB`;

  if (tier === "startup") return `${formatNumber(memoryGBPerNode)} GB memory × ${formatUSD(rates.perGBHour)}/GB per hour`;

  return `${nodes} × (${formatNumber(coresPerNode)} vCPU × ${formatUSD(rates.perCoreHour)}/core + ${memory}) per hour`;
};

const InstanceCostEstimate = ({ estimate }: InstanceCostEstimateProps) => {
  if (!estimate) return null;

  return (
    <div data-testid="instance-cost-estimate" className="mx-4 mb-4 p-4 rounded-xl border border-gray-200 bg-gray-50">
      <Text size="small" weight="semibold" color={colors.gray900}>
        Estimated Cost
      </Text>
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <Text size="small" weight="medium" color={colors.gray600}>
          Per hour
        </Text>
        <Text size="small" weight="semibold" color={colors.gray900}>
          ~{formatUSD(estimate.hourly)}
        </Text>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-2">
        <Text size="small" weight="medium" color={colors.gray600}>
          Per month
        </Text>
        <Text size="medium" weight="semibold" color={colors.gray900}>
          ~{formatUSD(estimate.monthly)}
        </Text>
      </div>
      <Text size="xsmall" weight="regular" color={colors.gray500} mt={1}>
        {getBreakdown(estimate)}. Monthly assumes 730 hours. Approximate; your invoice may differ.
      </Text>
    </div>
  );
};

export default InstanceCostEstimate;
