type InstanceDeletionReasonPayload = {
  instanceId?: string;
  reason: string;
  userId?: string;
};

export const postInstanceDeletionReason = (payload: InstanceDeletionReasonPayload, signal: AbortSignal) =>
  fetch("/api/instance-deletion-reason", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify(payload),
  });
