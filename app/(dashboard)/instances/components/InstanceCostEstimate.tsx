import { colors } from "src/themeConfig";
import getSafeExternalURL from "src/utils/getSafeExternalURL";
import Card from "components/Card/Card";
import { Text } from "components/Typography/Typography";

import { CostEstimate, formatUSD, SENTINEL_CORES, SENTINEL_MEMORY_GB, TIER_RATES } from "../utils/costEstimate";

const DEFAULT_PRICING_DOCS_URL = "https://docs.falkordb.com/cloud";

// Override per deployment; set it to an empty string to hide the link
const PRICING_DOCS_URL = getSafeExternalURL(process.env.NEXT_PUBLIC_PRICING_DOCS_URL ?? DEFAULT_PRICING_DOCS_URL);

const PricingDocsLink = () => {
  if (!PRICING_DOCS_URL) return null;

  return (
    <a href={PRICING_DOCS_URL} target="_blank" rel="noopener noreferrer" className="text-purple-600 underline">
      See pricing details
    </a>
  );
};

const CARD_SX = { mx: 2, mb: 2, p: 2, backgroundColor: colors.gray50, boxShadow: "none" };

type InstanceCostEstimateProps = {
  estimate: CostEstimate | null;
};

type PricedEstimate = Exclude<CostEstimate, { tier: "enterprise" }>;

const formatNumber = (value: number) => new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);

const getBreakdown = (estimate: PricedEstimate): string => {
  const { tier, nodeCount, coresPerNode, memoryGBPerNode, includesSentinel } = estimate;
  const rates = TIER_RATES[tier];

  if (tier === "startup") {
    return `${formatNumber(memoryGBPerNode)} GB memory × ${formatUSD(rates.perGBHour)}/GB per hour`;
  }

  const nodes = `${nodeCount} node${nodeCount === 1 ? "" : "s"}`;
  const perNode = `${formatNumber(coresPerNode)} cores × ${formatUSD(rates.perCoreHour)} + ${formatNumber(memoryGBPerNode)} GB × ${formatUSD(rates.perGBHour)}`;
  const sentinel = includesSentinel
    ? `, plus ${SENTINEL_CORES} cores and ${SENTINEL_MEMORY_GB} GB for replication`
    : "";

  return `${nodes} × (${perNode}) per hour${sentinel}`;
};

const InstanceCostEstimate = ({ estimate }: InstanceCostEstimateProps) => {
  if (!estimate) return null;

  if (estimate.tier === "enterprise") {
    return (
      <Card data-testid="instance-cost-estimate" sx={CARD_SX}>
        <Text size="small" weight="semibold" color={colors.gray900}>
          Estimated Cost
        </Text>
        <Text size="xsmall" weight="regular" color={colors.gray600} sx={{ mt: "8px" }}>
          This plan uses custom pricing. Check your agreement for the rates that apply to this instance.{" "}
          <PricingDocsLink />
        </Text>
      </Card>
    );
  }

  return (
    <Card data-testid="instance-cost-estimate" sx={CARD_SX}>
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
      <Text size="xsmall" weight="regular" color={colors.gray500} sx={{ mt: "8px" }}>
        {getBreakdown(estimate)}. Monthly assumes 730 hours. Approximate; your invoice may differ. <PricingDocsLink />
      </Text>
    </Card>
  );
};

export default InstanceCostEstimate;
