import type { files } from "@/api/generated/contracts";
import { ApiError, api } from "./apiClient";

export async function uploadFile(
  file: File,
  scope: files.PresignUploadInput["scope"],
): Promise<string> {
  const uploaded = await uploadFileResult(file, scope);
  if (!uploaded.publicUrl) throw new Error("This upload scope does not produce a public URL");
  return uploaded.publicUrl;
}

export async function uploadFileResult(
  file: File,
  scope: files.PresignUploadInput["scope"],
  options?: { signal?: AbortSignal; ownerId?: string; contentType?: string },
): Promise<files.CompleteUploadResponse> {
  const contentType = options?.contentType ?? file.type;
  const presign = await api.post<files.PresignUploadResponse>(
    "/files/presign",
    {
      contentType,
      contentLength: file.size,
      scope,
      ...(options?.ownerId ? { ownerId: options.ownerId } : {}),
    },
    { signal: options?.signal },
  );

  const response = await fetch(presign.uploadUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": contentType },

    credentials: "omit",
    signal: options?.signal,
  });

  if (!response.ok) {
    throw new ApiError(response.status, { message: "Could not upload the file" });
  }

  return api.post<files.CompleteUploadResponse>(
    "/files/complete",
    { key: presign.key, scope, ...(options?.ownerId ? { ownerId: options.ownerId } : {}) },
    { signal: options?.signal },
  );
}
