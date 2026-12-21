const axios = require("../axios");
const ProviderAuthError = require("../utils/ProviderAuthError");
const withProviderTokenExpirationHanding = require("../utils/withProviderTokenExpirationHandling");

function getEventsList(environmentType) {
  const queryParams = {};

  if (environmentType) {
    queryParams["environmentType"] = environmentType;
  }

  return axios.get("/fleet/events", { params: queryParams }).catch((error) => {
    // Callers log the failure. A 401 means the provider token expired; withProviderTokenExpirationHanding refreshes
    // it and retries.
    if (error.response && error.response.status === 401) {
      throw new ProviderAuthError();
    } else {
      throw error;
    }
  });
}

function acknowledgeEvent(eventID) {
  return axios.delete(`/fleet/events/${eventID}`).catch((error) => {
    // Callers log the failure. A 401 means the provider token expired; withProviderTokenExpirationHanding refreshes
    // it and retries.
    if (error.response && error.response.status === 401) {
      throw new ProviderAuthError();
    } else {
      throw error;
    }
  });
}

module.exports = {
  getEventsList: withProviderTokenExpirationHanding(getEventsList),
  acknowledgeEvent: withProviderTokenExpirationHanding(acknowledgeEvent),
};
