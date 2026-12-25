import { useQuery } from "@tanstack/react-query";
import api from "./axiosInstance";

/** Read-only view of the Markdown memory vault. */
export interface VaultFile {
  /** Path from the vault root, for example "Lively-Notes/_index.md". */
  path: string;
  size: number;
  updatedAt: string;
}

export interface VaultDocument {
  path: string;
  content: string;
  updatedAt: string;
}

export function useVaultFiles(enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["vault", "files"],
    queryFn: async () => (await api.get<VaultFile[]>("/api/vault/files")).data,
    staleTime: 60 * 1000,
  });
}

export function useVaultDocument(path: string | undefined) {
  return useQuery({
    queryKey: ["vault", "file", path],
    queryFn: async () =>
      (await api.get<VaultDocument>("/api/vault/file", { params: { path } })).data,
    enabled: !!path,
    staleTime: 60 * 1000,
  });
}
