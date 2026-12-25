import { useMutation, useQuery } from "@tanstack/react-query";
import { reordered, useOptimisticList } from "@/lib/optimistic";
import api from "./axiosInstance";
import { queryClient } from "./queryClient";

export interface Section {
  _id: string;
  title: string;
  order: number;
  noteCount?: number;
  createdAt: string;
}

export async function getSections() {
  const res = await api.get<Section[]>("/api/sections/");
  return res.data;
}

export async function createSection(title: string, id?: string, order?: number) {
  const res = await api.post<Section>("/api/sections/", { title, _id: id, order });
  return res.data;
}

export async function deleteSection(id: string) {
  const res = await api.delete("/api/sections/", { data: { _id: id } });
  return res.status;
}

export async function updateSection(section: Partial<Section> & { _id: string }) {
  const res = await api.put("/api/sections/", section);
  return res.status;
}

export async function reorderSections(orderedIds: string[]) {
  const res = await api.patch("/api/sections/reorder", { orderedIds });
  return res.data;
}

export async function initializeSections() {
  const res = await api.post("/api/sections/initialize");
  return res.data;
}

export const SECTIONS_KEY = ["sections"] as const;

export function useSections() {
  return useQuery({ queryKey: SECTIONS_KEY, queryFn: getSections });
}

export function useCreateSection() {
  return useMutation({
    mutationFn: (title: string) => createSection(title),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: SECTIONS_KEY }),
  });
}

export function useRenameSection() {
  return useOptimisticList<Section, { _id: string; title: string }>(
    SECTIONS_KEY,
    updateSection,
    (sections, { _id, title }) =>
      sections.map((section) => (section._id === _id ? { ...section, title } : section))
  );
}

export function useReorderSections() {
  return useOptimisticList<Section, string[]>(SECTIONS_KEY, reorderSections, reordered);
}

/** The server moves the notes of a deleted section to the default one. */
export function useDeleteSection() {
  return useOptimisticList<Section, string>(SECTIONS_KEY, deleteSection, (sections, id) =>
    sections.filter((section) => section._id !== id)
  );
}
