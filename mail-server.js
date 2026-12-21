const path = require("path");
const dotenv = require("dotenv");
dotenv.config({
  path: path.resolve(process.cwd(), process.env.NODE_ENV === "production" ? ".env.production" : ".env.local"),
});
const { startMailServiceCron } = require("./src/server/mail-service/mail-cron");
const verifyEnvironmentVariables = require("./src/server/utils/verifyEnvironmentVariables");
const { logger } = require("./src/server/utils/logger");

(async () => {
  const { isVerified, envVariablesStatus } = await verifyEnvironmentVariables();

  logger.info("environment variables status", { envVariablesStatus });
  if (isVerified) {
    startMailServiceCron();
  } else {
    logger.error("mail service cron not started, environment variables could not be verified", { envVariablesStatus });
  }
})();
