export type PricingTier = "startup" | "pro" | "enterprise";

type TierRates = {
  perCoreHour: number;
  perGBHour: number;
};

// List prices from the provider's pricing docs. Enterprise is priced per agreement.
export const TIER_RATES: Record<Exclude<PricingTier, "enterprise">, TierRates> = {
  startup: { perCoreHour: 0, perGBHour: 0.1 },
  pro: { perCoreHour: 0.2, perGBHour: 0.01 },
};

export const HOURS_PER_MONTH = 730;

// A Pro cluster always runs 3 shards with 1 replica each.
const DEFAULT_CLUSTER_NODE_COUNT = 6;

// Replicated deployments are also charged for the sentinel component.
export const SENTINEL_CORES = 2;
export const SENTINEL_MEMORY_GB = 2;

type InputParameter = {
  key: string;
  labeledOptions?: Record<string, string>;
};

export type CostEstimate =
  | { tier: "enterprise" }
  | {
      tier: Exclude<PricingTier, "enterprise">;
      nodeCount: number;
      coresPerNode: number;
      memoryGBPerNode: number;
      includesSentinel: boolean;
      hourly: number;
      monthly: number;
    };

export const getPricingTier = (productTierName?: string): PricingTier | null => {
  const name = (productTierName || "").toLowerCase();
  if (name.includes("enterprise")) return "enterprise";
  if (name.includes("startup")) return "startup";
  if (/\bpro\b/.test(name)) return "pro";
  return null;
};

const parseMemoryGB = (text: string): number | null => {
  const match = text.match(/(\d+(?:\.\d+)?)\s*(gib|gi|gb|g|mib|mi|mb|m)\b/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  return unit.startsWith("m") ? amount / 1024 : amount;
};

const parseCores = (text: string): number | null => {
  const match = text.match(/(\d+(?:\.\d+)?)\s*v?cpus?\b/i);
  return match ? Number(match[1]) : null;
};

/** The texts describing a parameter value: the value itself and, when the parameter has labeled options, its label. */
const getValueTexts = (value: string, param?: InputParameter): string[] => {
  const label = Object.entries(param?.labeledOptions || {}).find(([, optionValue]) => optionValue === value)?.[0];
  return label ? [label, value] : [value];
};

const toPositiveInteger = (value: unknown): number | null => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.floor(number) : null;
};

/**
 * Approximates an instance's price from its plan and form values. Enterprise returns no figures,
 * since its pricing comes from the customer's agreement. Returns null when the plan isn't priced
 * or the size can't be read from the selected values.
 */
export const estimateInstanceCost = ({
  productTierName,
  resourceName,
  requestParams,
  inputParameters,
}: {
  productTierName?: string;
  resourceName: string;
  requestParams: Record<string, unknown>;
  inputParameters: InputParameter[];
}): CostEstimate | null => {
  const tier = getPricingTier(productTierName);
  if (!tier) return null;
  if (tier === "enterprise") return { tier };

  const paramsByKey = new Map(inputParameters.map((param) => [param.key, param]));
  const rates = TIER_RATES[tier];

  if (tier === "startup") {
    const memoryValue = requestParams.memoryRequestsAndLimits;
    if (memoryValue === undefined || memoryValue === "") return null;
    const texts = getValueTexts(String(memoryValue), paramsByKey.get("memoryRequestsAndLimits"));
    const memoryGB = texts.map(parseMemoryGB).find((gb) => gb !== null);
    if (memoryGB === undefined || memoryGB === null) return null;

    const hourly = memoryGB * rates.perGBHour;
    return {
      tier,
      nodeCount: 1,
      coresPerNode: 0,
      memoryGBPerNode: memoryGB,
      includesSentinel: false,
      hourly,
      monthly: hourly * HOURS_PER_MONTH,
    };
  }

  const instanceTypeValue = requestParams.nodeInstanceType;
  if (instanceTypeValue === undefined || instanceTypeValue === "") return null;
  const texts = getValueTexts(String(instanceTypeValue), paramsByKey.get("nodeInstanceType"));
  const coresPerNode = texts.map(parseCores).find((cores) => cores !== null);
  const memoryGBPerNode = texts.map(parseMemoryGB).find((gb) => gb !== null);
  if (!coresPerNode || memoryGBPerNode === undefined || memoryGBPerNode === null) return null;

  const isCluster = /cluster/i.test(resourceName);
  const replicas = toPositiveInteger(requestParams.numReplicas);
  const includesSentinel = !isCluster && replicas !== null;
  const nodeCount = isCluster ? DEFAULT_CLUSTER_NODE_COUNT : (replicas ?? 1);

  const nodeHourly = coresPerNode * rates.perCoreHour + memoryGBPerNode * rates.perGBHour;
  const sentinelHourly = includesSentinel
    ? SENTINEL_CORES * rates.perCoreHour + SENTINEL_MEMORY_GB * rates.perGBHour
    : 0;
  const hourly = nodeCount * nodeHourly + sentinelHourly;

  return {
    tier,
    nodeCount,
    coresPerNode,
    memoryGBPerNode,
    includesSentinel,
    hourly,
    monthly: hourly * HOURS_PER_MONTH,
  };
};

export const formatUSD = (amount: number): string =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: amount < 1 ? 3 : 2,
  }).format(amount);
