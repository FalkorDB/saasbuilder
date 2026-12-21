export type PricingTier = "startup" | "pro" | "enterprise";

type TierRates = {
  perCoreHour: number;
  perGBHour: number;
};

export const TIER_RATES: Record<PricingTier, TierRates> = {
  startup: { perCoreHour: 0, perGBHour: 0.1 },
  pro: { perCoreHour: 0.2, perGBHour: 0.01 },
  enterprise: { perCoreHour: 0.226, perGBHour: 0.013 },
};

export const HOURS_PER_MONTH = 730;

// A Pro cluster always runs 3 shards with 1 replica each.
const DEFAULT_CLUSTER_NODE_COUNT = 6;

type InputParameter = {
  key: string;
  labeledOptions?: Record<string, string>;
};

export type CostEstimate = {
  tier: PricingTier;
  nodeCount: number;
  coresPerNode: number;
  memoryGBPerNode: number;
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
  const match = text.match(/(\d+(?:\.\d+)?)\s*(gi|gb|g|mi|mb|m)\b/i);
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

const getNodeCount = (requestParams: Record<string, unknown>, resourceName: string): number => {
  const shards = toPositiveInteger(requestParams.clusterShards);
  if (shards) {
    const replicas = Number(requestParams.clusterReplicas ?? 1);
    return shards * (1 + (Number.isFinite(replicas) && replicas >= 0 ? replicas : 1));
  }
  if (/cluster/i.test(resourceName)) return DEFAULT_CLUSTER_NODE_COUNT;
  return toPositiveInteger(requestParams.numReplicas) ?? 1;
};

/**
 * Approximates an instance's price from its plan and form values. Returns null when the plan
 * isn't priced or the size can't be read from the selected values.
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

  const paramsByKey = new Map(inputParameters.map((param) => [param.key, param]));
  let coresPerNode = 0;
  let memoryGBPerNode: number | null = null;

  const memoryValue = requestParams.memoryRequestsAndLimits;
  const instanceTypeValue = requestParams.nodeInstanceType;

  if (tier === "startup") {
    if (memoryValue === undefined || memoryValue === "") return null;
    const texts = getValueTexts(String(memoryValue), paramsByKey.get("memoryRequestsAndLimits"));
    memoryGBPerNode = texts.map(parseMemoryGB).find((gb) => gb !== null) ?? null;
  } else {
    if (instanceTypeValue === undefined || instanceTypeValue === "") return null;
    const texts = getValueTexts(String(instanceTypeValue), paramsByKey.get("nodeInstanceType"));
    coresPerNode = texts.map(parseCores).find((cores) => cores !== null) ?? 0;
    memoryGBPerNode = texts.map(parseMemoryGB).find((gb) => gb !== null) ?? null;
    if (!coresPerNode) return null;
  }

  if (memoryGBPerNode === null) return null;

  const nodeCount = tier === "startup" ? 1 : getNodeCount(requestParams, resourceName);
  const rates = TIER_RATES[tier];
  const hourly = nodeCount * (coresPerNode * rates.perCoreHour + memoryGBPerNode * rates.perGBHour);

  return {
    tier,
    nodeCount,
    coresPerNode,
    memoryGBPerNode,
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
