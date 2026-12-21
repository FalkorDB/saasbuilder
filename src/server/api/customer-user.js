const axios = require("../axios");
const ProviderAuthError = require("../utils/ProviderAuthError");
const withProviderTokenExpirationHanding = require("../utils/withProviderTokenExpirationHandling");
const { errorSummary } = require("../utils/errorSummary");
const { logger } = require("../utils/logger");

//These apis are supposed to be used on the nextjs server
//The customer user apis require provider's jwt token to be present in the headers for auth
//the withProviderTokenExpirationHanding HOF makes sure that a valid JWT token is available before the requests
//If the server still returns a 401(invalid JWT token), throw a provider auth error which can be used to send appropriate response to the client
function customerUserSignUp(payload, ipHeaders = {}) {
  return axios
    .post("/customer-user-signup", payload, {
      headers: ipHeaders,
    })
    .catch((error) => {
      console.error("Sign up error", errorSummary(error));
      if (error.response && error.response.status === 401) {
        throw new ProviderAuthError();
      } else {
        throw error;
      }
    });
}

function customerUserSignIn(payload, ipHeaders = {}) {
  return axios
    .post("/customer-user-signin", payload, {
      headers: ipHeaders,
    })
    .catch((error) => {
      console.error("Sign in error", errorSummary(error));
      if (error.response && error.response.status === 401) {
        throw new ProviderAuthError();
      } else {
        throw error;
      }
    });
}

function customerSignInWithIdentityProvider(payload, ipHeaders = {}) {
  return axios
    .post("/customer-login-with-identity-provider", payload, {
      headers: ipHeaders,
    })
    .catch((error) => {
      console.error("IDP Sign in error", errorSummary(error));
      if (error.response && error.response.status === 401) {
        throw new ProviderAuthError();
      } else {
        throw error;
      }
    });
}

function customerUserResetPassword(payload, ipHeaders = {}) {
  return axios
    .post("/customer-reset-password", payload, {
      headers: ipHeaders,
    })
    .catch((error) => {
      console.error("Reset password error", errorSummary(error));
      if (error.response && error.response.status === 401) {
        throw new ProviderAuthError();
      } else {
        throw error;
      }
    });
}

function getProviderOrgDetails() {
  return axios.get("/user").catch((error) => {
    // A 401 means the provider token expired; withProviderTokenExpirationHanding refreshes it and retries.
    if (error.response && error.response.status === 401) {
      throw new ProviderAuthError();
    } else {
      logger.error("provider org details request failed", { error: errorSummary(error) });
      throw error;
    }
  });
}

module.exports = {
  customerUserSignUp: withProviderTokenExpirationHanding(customerUserSignUp),
  customerUserSignIn: withProviderTokenExpirationHanding(customerUserSignIn),
  customerUserResetPassword: withProviderTokenExpirationHanding(customerUserResetPassword),
  getProviderOrgDetails: withProviderTokenExpirationHanding(getProviderOrgDetails),
  customerSignInWithIdentityProvider: withProviderTokenExpirationHanding(customerSignInWithIdentityProvider),
};
