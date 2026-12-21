/**
 * What may be logged about a mail event: identifiers only. The event payload holds names, email addresses and
 * single-use tokens (sign-up activation, password reset, invitations), none of which belong in logs.
 *
 * @example
 * logger.info("mail sent", eventSummary(event));
 * // {"msg":"mail sent","eventID":"event-123","eventType":"CustomerSignUp","orgID":"org-1","userID":"user-1",...}
 */
function eventSummary(event) {
  return {
    eventID: event?.eventID,
    eventType: event?.eventType,
    orgID: event?.orgID,
    userID: event?.userID,
  };
}

module.exports = { eventSummary };
