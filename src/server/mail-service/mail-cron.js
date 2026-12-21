const cron = require("node-cron");
const nodemailer = require("nodemailer");
const { getSignUpMailContent } = require("./templates/signupTemplate");
const { getOrgInviteUserMailContent } = require("./templates/orgInviteUserTemplate");
const { getOrgRevokeUserMailContent } = require("./templates/orgRevokeUserTemplate");
const { eventTypes } = require("./constants");
const { getEventsList, acknowledgeEvent } = require("../api/events");
const { getResetPasswordMailContent } = require("./templates/forgotPasswordTemplate");
const { getApproveSubscriptionMailContent } = require("./templates/approveSubscriptionRequest");
const { getDenySubscriptionMailContent } = require("./templates/denySubscriptionRequest");
const { getSubscriptionResumedMailContent } = require("./templates/resumeSubscription");
const { getSubscriptionSuspendedMailContent } = require("./templates/suspendSubscription");
const { getSubscriptionTerminateMailContent } = require("./templates/terminateSubscription");
const { getInvoiceCreatedTemplate } = require("./templates/invoiceCreatedTemplate");
const { getUpgradeNotificationMailContent } = require("./templates/upgradeNotification");

const { getProviderOrgDetails } = require("../api/customer-user");
const { getNodeMailerConfig } = require("./mail-config");
const { getEnvironmentType } = require("../utils/getEnvironmentType");
const { getDisconnectedAccountCompleteMailContentAWS } = require("./templates/disconnectedAccountcompleteAWS");
const { getConnectedAccountCompleteMailContentAWS } = require("./templates/connectedAccountCompleteAWS");
const { getPendingRevokePermissionsMailContentAWS } = require("./templates/pendingRevokePermissionsAWS");
const { getPendingRestorePermissionsMailContentAWS } = require("./templates/pendingRestorePermissionsAWS");

const { getDisconnectedAccountCompleteMailContentGCP } = require("./templates/disconnectedAccountcompleteGCP");
const { getConnectedAccountCompleteMailContentGCP } = require("./templates/connectedAccountCompleteGCP");
const { getPendingRevokePermissionsMailContentGCP } = require("./templates/pendingRevokePermissionsGCP");
const { getPendingRestorePermissionsMailContentGCP } = require("./templates/pendingRestorePermissionsGCP");
const { errorSummary } = require("../utils/errorSummary");

const { logger } = require("../utils/logger");
const { eventSummary } = require("./eventSummary");

// Pending events are listed again on every cycle until they are acknowledged, so a warning about an event that is
// never sent would repeat every 30 seconds. Remember which events were already reported. Each cycle forgets the ones
// that are no longer pending, so the set never holds more IDs than the pending list and needs no cap.
const reportedEventIDs = new Set();

function reportOnce(eventID, report) {
  if (reportedEventIDs.has(eventID)) return;
  reportedEventIDs.add(eventID);
  report();
}

function forgetEventsNoLongerPending(events) {
  const pendingIDs = new Set(events.map((event) => event?.eventID));
  for (const eventID of reportedEventIDs) {
    if (!pendingIDs.has(eventID)) reportedEventIDs.delete(eventID);
  }
}

let isRunning = false;

function startMailServiceCron() {
  let mailTransporter = null;

  async function mailService() {
    if (isRunning) {
      logger.debug("mail cycle skipped, previous cycle still running");
      return;
    }

    const startedAt = Date.now();
    let stage = "smtp-verify";
    try {
      isRunning = true;
      logger.debug("mail cycle started");
      if (mailTransporter === null) {
        mailTransporter = nodemailer.createTransport(getNodeMailerConfig());
      }
      await mailTransporter.verify();
      const environmentType = getEnvironmentType();

      //Fetch all events
      stage = "list-events";
      const eventsResponse = await getEventsList(environmentType);
      const events = eventsResponse.data.events || [];
      forgetEventsNoLongerPending(events);
      if (events.length === 0) {
        logger.debug("mail cycle complete, no pending events", { durationMs: Date.now() - startedAt });
        return;
      }

      stage = "provider-org-details";
      const orgDetailsResponse = await getProviderOrgDetails();
      const orgLogoURL = orgDetailsResponse.data.orgLogoURL;
      const orgSupportEmail = orgDetailsResponse.data.orgSupportEmail;

      stage = "send-mails";
      const mailPromises = [];
      const counts = { sent: 0, sendFailed: 0, ackFailed: 0, skipped: 0, renderFailed: 0 };

      for (const event of events) {
        try {
          let mailContent = null;
          switch (event.eventType) {
            case eventTypes.CustomerSignUp: {
              mailContent = await getSignUpMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.InviteUser: {
              mailContent = await getOrgInviteUserMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.RevokeUserRole: {
              mailContent = await getOrgRevokeUserMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.ResetPassword: {
              mailContent = await getResetPasswordMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.ApproveSubscriptionRequest: {
              mailContent = await getApproveSubscriptionMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.DenySubscriptionRequest: {
              mailContent = await getDenySubscriptionMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.ResumeSubscription: {
              mailContent = await getSubscriptionResumedMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.SuspendSubscription: {
              mailContent = await getSubscriptionSuspendedMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.TerminateSubscription: {
              mailContent = await getSubscriptionTerminateMailContent(event, orgLogoURL);
              break;
            }

            case eventTypes.InstanceMaintenanceScheduled: {
              mailContent = await getUpgradeNotificationMailContent(
                "upgradeScheduled",
                event,
                orgLogoURL,
                orgSupportEmail
              );
              break;
            }

            case eventTypes.InstanceMaintenanceCompleted: {
              mailContent = await getUpgradeNotificationMailContent(
                "upgradeCompleted",
                event,
                orgLogoURL,
                orgSupportEmail
              );
              break;
            }

            case eventTypes.InvoiceCreated: {
              mailContent = await getInvoiceCreatedTemplate(event, orgLogoURL);
              break;
            }

            case eventTypes.PendingRestorePermissions: {
              if (event?.eventPayload?.gcp_connect_bash_script) {
                mailContent = await getPendingRestorePermissionsMailContentGCP(event, orgLogoURL, orgSupportEmail);
              } else if (event?.eventPayload?.connect_cfn_url) {
                mailContent = await getPendingRestorePermissionsMailContentAWS(event, orgLogoURL, orgSupportEmail);
              } else {
                reportOnce(event.eventID, () =>
                  logger.warn("event skipped, missing cloud provider signature", eventSummary(event))
                );
              }
              break;
            }
            case eventTypes.PendingRevokePermissions: {
              if (event?.eventPayload?.gcp_disconnect_bash_script) {
                mailContent = await getPendingRevokePermissionsMailContentGCP(event, orgLogoURL, orgSupportEmail);
              } else if (event?.eventPayload?.disconnect_cfn_url) {
                mailContent = await getPendingRevokePermissionsMailContentAWS(event, orgLogoURL, orgSupportEmail);
              } else {
                reportOnce(event.eventID, () =>
                  logger.warn("event skipped, missing cloud provider signature", eventSummary(event))
                );
              }
              break;
            }
            case eventTypes.DisconnectAccountComplete: {
              if (event?.eventPayload?.gcp_disconnect_bash_script) {
                mailContent = await getDisconnectedAccountCompleteMailContentGCP(event, orgLogoURL, orgSupportEmail);
              } else if (event?.eventPayload?.disconnect_cfn_url) {
                mailContent = await getDisconnectedAccountCompleteMailContentAWS(event, orgLogoURL, orgSupportEmail);
              } else {
                reportOnce(event.eventID, () =>
                  logger.warn("event skipped, missing cloud provider signature", eventSummary(event))
                );
              }
              break;
            }

            case eventTypes.ConnectAccountComplete: {
              if (event?.eventPayload?.gcp_connect_bash_script) {
                mailContent = await getConnectedAccountCompleteMailContentGCP(event, orgLogoURL, orgSupportEmail);
              } else if (event?.eventPayload?.connect_cfn_url) {
                mailContent = await getConnectedAccountCompleteMailContentAWS(event, orgLogoURL, orgSupportEmail);
              } else {
                reportOnce(event.eventID, () =>
                  logger.warn("event skipped, missing cloud provider signature", eventSummary(event))
                );
              }
              break;
            }

            default:
              reportOnce(event.eventID, () =>
                logger.warn("event skipped, unsupported event type", eventSummary(event))
              );
              break;
          }

          if (!mailContent) {
            counts.skipped++;
            // Templates return no content when the event lacks a field they need (an email address, a token).
            reportOnce(event.eventID, () => logger.warn("event skipped, mail content incomplete", eventSummary(event)));
          } else {
            //use address configured in MAIL_FROM. If not configured fallback to MAIL_USER_EMAIL
            const fromEmailAddress = process.env.MAIL_FROM || process.env.MAIL_USER_EMAIL;

            const mailPromise = mailTransporter
              .sendMail({
                from: `"${mailContent.senderName}" <${fromEmailAddress}>`,
                replyTo: fromEmailAddress,
                to: mailContent.recepientEmail,
                subject: mailContent.subject,
                html: mailContent.message,
              })
              .then(
                async () => {
                  try {
                    //call backend api
                    await acknowledgeEvent(event.eventID);
                    counts.sent++;
                    logger.info("mail sent and event acknowledged", eventSummary(event));
                  } catch (error) {
                    // The mail went out, but the event stays pending, so the next cycle sends it again.
                    counts.ackFailed++;
                    logger.error("mail sent but event acknowledgement failed, it will be sent again", {
                      ...eventSummary(event),
                      error: errorSummary(error),
                    });
                  }
                },
                (error) => {
                  counts.sendFailed++;
                  logger.error("mail send failed", { ...eventSummary(event), error: errorSummary(error) });
                }
              );
            mailPromises.push(mailPromise);
          }
        } catch (error) {
          counts.renderFailed++;
          logger.error("mail content could not be built", { ...eventSummary(event), error: errorSummary(error) });
        }
      }

      await Promise.all(mailPromises);
      // Skipped events stay pending and come back every cycle; they were reported once above, so a cycle that only
      // skipped events is logged at debug level to keep it from repeating every 30 seconds.
      const failed = counts.sendFailed + counts.ackFailed + counts.renderFailed;
      const level = failed > 0 ? "warn" : counts.sent > 0 ? "info" : "debug";
      logger[level]("mail cycle complete", { events: events.length, ...counts, durationMs: Date.now() - startedAt });
    } catch (error) {
      logger.error("mail cycle failed", { stage, error: errorSummary(error), durationMs: Date.now() - startedAt });
    } finally {
      isRunning = false;
    }
  }
  //run cron job after every 30 seconds
  cron.schedule("*/30 * * * * *", mailService);
  logger.info("mail service cron started", { schedule: "*/30 * * * * *" });
}

module.exports = { startMailServiceCron };
