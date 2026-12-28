import { fromProvider } from "cloud-regions-country-flags";

// cloud-regions-country-flags has no Azure data, so Azure regions are mapped to ISO country codes here
const AZURE_REGION_COUNTRY_CODES: Record<string, string> = {
  // Americas
  eastus: "US",
  eastus2: "US",
  centralus: "US",
  northcentralus: "US",
  southcentralus: "US",
  westcentralus: "US",
  westus: "US",
  westus2: "US",
  westus3: "US",
  canadacentral: "CA",
  canadaeast: "CA",
  mexicocentral: "MX",
  brazilsouth: "BR",
  brazilsoutheast: "BR",
  chilecentral: "CL",
  // Europe
  northeurope: "IE",
  westeurope: "NL",
  uksouth: "GB",
  ukwest: "GB",
  francecentral: "FR",
  francesouth: "FR",
  germanywestcentral: "DE",
  germanynorth: "DE",
  switzerlandnorth: "CH",
  switzerlandwest: "CH",
  norwayeast: "NO",
  norwaywest: "NO",
  swedencentral: "SE",
  swedensouth: "SE",
  polandcentral: "PL",
  italynorth: "IT",
  spaincentral: "ES",
  austriaeast: "AT",
  belgiumcentral: "BE",
  denmarkeast: "DK",
  // Middle East and Africa
  uaenorth: "AE",
  uaecentral: "AE",
  qatarcentral: "QA",
  israelcentral: "IL",
  southafricanorth: "ZA",
  southafricawest: "ZA",
  // Asia Pacific
  centralindia: "IN",
  southindia: "IN",
  westindia: "IN",
  jioindiawest: "IN",
  jioindiacentral: "IN",
  japaneast: "JP",
  japanwest: "JP",
  koreacentral: "KR",
  koreasouth: "KR",
  eastasia: "HK",
  southeastasia: "SG",
  indonesiacentral: "ID",
  malaysiawest: "MY",
  taiwannorth: "TW",
  newzealandnorth: "NZ",
  australiaeast: "AU",
  australiasoutheast: "AU",
  australiacentral: "AU",
  australiacentral2: "AU",
};

// A flag emoji is the two letters of the country code written as regional indicator symbols
const countryCodeToFlag = (countryCode: string): string =>
  String.fromCodePoint(...[...countryCode].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - "A".charCodeAt(0)));

export const getRegionFlag = (region: string, cloudProvider: string): string => {
  const provider = cloudProvider.toUpperCase();
  const azureCountryCode = provider === "AZURE" ? AZURE_REGION_COUNTRY_CODES[region] : undefined;

  return azureCountryCode ? countryCodeToFlag(azureCountryCode) : fromProvider(region, provider).flag;
};
