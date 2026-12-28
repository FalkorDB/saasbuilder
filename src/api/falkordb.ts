import { TaskBase } from "src/components/ResourceInstance/ImportExportRDB/hooks/useTasks";

import { ApiRequestError, parseBody, requestJSONWithAuth } from "./requestJSON";

const DB_IMPORTER_PATH = "/api/falkordb/db-importer";

export const getInstanceTasks = (instanceId: string) =>
  requestJSONWithAuth<{ data: TaskBase[] }>(`${DB_IMPORTER_PATH}/tasks`, { params: { instanceId } });

export type GCPServiceAccountKey = {
  type: "service_account";
  project_id: string;
  private_key_id: string;
  private_key: string;
  client_email: string;
  client_id: string;
  auth_uri: string;
  token_uri: string;
  auth_provider_x509_cert_url: string;
  client_x509_cert_url: string;
  universe_domain?: string;
};

export type RDBExportTarget =
  | { type?: "default" }
  | { type: "gcs"; bucketName: string; credentials: GCPServiceAccountKey }
  | {
      type: "s3";
      bucketName: string;
      region: string;
      accessKeyId: string;
      secretAccessKey: string;
      sessionToken?: string;
    };

export type RDBExportScheduleTarget = Exclude<RDBExportTarget, { type?: "default" }>;

export type RDBImportSource =
  | { type: "gcs"; bucketName: string; fileName: string; credentials: GCPServiceAccountKey }
  | { type: "url"; url: string }
  | { type: "instance"; instanceId: string }
  | { type: "file" }
  | {
      type: "s3";
      bucketName: string;
      key: string;
      region: string;
      accessKeyId: string;
      secretAccessKey: string;
      sessionToken?: string;
    };

export type RDBImportInstanceSource = Extract<RDBImportSource, { type: "instance" }>;

export type ScheduleType = "RDBExport" | "RDBImport";

export type ScheduleMinuteOfHour = 0 | 15 | 30 | 45;

export type CreateScheduleRequestBody =
  | {
      type: "RDBExport";
      payload: {
        instanceId: string;
        target: RDBExportScheduleTarget;
      };
      periodMinutes: number;
      minuteOfHour: ScheduleMinuteOfHour;
      failureThreshold?: number;
    }
  | {
      type: "RDBImport";
      payload: {
        instanceId: string;
        source: RDBImportInstanceSource;
      };
      periodMinutes: number;
      minuteOfHour: ScheduleMinuteOfHour;
      failureThreshold?: number;
    };

export type PublicSchedule = {
  scheduleId: string;
  requestorId: string;
  type: ScheduleType;
  payload:
    | {
        instanceId: string;
        target?: RDBExportTarget;
      }
    | {
        instanceId: string;
        source?: RDBImportSource;
      };
  periodMinutes: number;
  minuteOfHour: ScheduleMinuteOfHour;
  failureThreshold: number;
  enabled: boolean;
  nextRunAt: string;
  createdAt: string;
  updatedAt: string;
};

export type ListSchedulesResponseBody = {
  data: PublicSchedule[];
};

export type CreateScheduleResponseBody = {
  schedule: PublicSchedule;
};

export type UpdateScheduleRequestBody = {
  enabled: boolean;
};

export type UpdateScheduleResponseBody = {
  schedule: PublicSchedule;
};

export const postInstanceExportRdb = (instanceId: string, target?: RDBExportTarget) =>
  requestJSONWithAuth<unknown>(`${DB_IMPORTER_PATH}/export`, { method: "POST", body: { instanceId, target } });

export const postInstanceImportRdbRequestURL = (instanceId: string, source?: RDBImportSource) =>
  requestJSONWithAuth<{ taskId: string; uploadUrl?: string }>(`${DB_IMPORTER_PATH}/import/request-url`, {
    method: "POST",
    body: { instanceId, source },
  });

export const postInstanceImportRdbConfirmUpload = (instanceId: string, taskId: string) =>
  requestJSONWithAuth<unknown>(`${DB_IMPORTER_PATH}/import/confirm-upload`, {
    method: "POST",
    body: { instanceId, taskId },
  });

export const getSchedules = (params: { instanceId?: string; type?: ScheduleType } = {}) =>
  requestJSONWithAuth<ListSchedulesResponseBody>(`${DB_IMPORTER_PATH}/schedules`, { params });

export const postSchedule = (data: CreateScheduleRequestBody) =>
  requestJSONWithAuth<CreateScheduleResponseBody>(`${DB_IMPORTER_PATH}/schedules`, { method: "POST", body: data });

export const patchSchedule = (scheduleId: string, data: UpdateScheduleRequestBody) =>
  requestJSONWithAuth<UpdateScheduleResponseBody>(`${DB_IMPORTER_PATH}/schedules/${scheduleId}`, {
    method: "PATCH",
    body: data,
  });

export const deleteSchedule = (scheduleId: string) =>
  requestJSONWithAuth<unknown>(`${DB_IMPORTER_PATH}/schedules/${scheduleId}`, { method: "DELETE" });

// fetch can't report upload progress, so the upload uses XMLHttpRequest
export const uploadFile = (url: string, file: ArrayBuffer, onProgress?: (fraction: number) => void) =>
  new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.upload.onprogress = (event) => onProgress?.(event.lengthComputable ? event.loaded / event.total : 0);
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve();
      else reject(new ApiRequestError(request.status, parseBody(request.responseText)));
    };
    request.onerror = () => reject(new Error("Network Error"));
    request.onabort = () => reject(new Error("Upload aborted"));
    request.send(file);
  });

// --- Customer LDAP (User Access) ---

const getUsersPath = (instanceId: string) => `/api/falkordb-ldap/instances/${instanceId}/users`;

export type UserACL = {
  username: string;
  acl: string;
};

export type UsersResponse = {
  users: UserACL[];
};

export const getInstanceUsers = (instanceId: string, subscriptionId: string) =>
  requestJSONWithAuth<UsersResponse>(getUsersPath(instanceId), { params: { subscriptionId } });

export const createInstanceUser = (
  instanceId: string,
  subscriptionId: string,
  data: { username: string; password: string; acl: string }
) =>
  requestJSONWithAuth<{ message: string }>(getUsersPath(instanceId), {
    method: "POST",
    params: { subscriptionId },
    body: data,
  });

export const updateInstanceUser = (
  instanceId: string,
  subscriptionId: string,
  username: string,
  data: { password?: string; acl?: string }
) =>
  requestJSONWithAuth<{ message: string }>(`${getUsersPath(instanceId)}/${username}`, {
    method: "PUT",
    params: { subscriptionId },
    body: data,
  });

export const deleteInstanceUser = (instanceId: string, subscriptionId: string, username: string) =>
  requestJSONWithAuth<{ message: string }>(`${getUsersPath(instanceId)}/${username}`, {
    method: "DELETE",
    params: { subscriptionId },
  });
