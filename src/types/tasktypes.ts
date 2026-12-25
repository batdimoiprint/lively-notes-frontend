export interface Note {
  _id: string;
  title: string;
  body: string;
  sectionId?: string;
  order?: number;
  createdAt?: string;
  /** Counts content edits on the server. Notes older than the counter have none. */
  revision?: number;
  /** Set only on notes the server has not stored yet. */
  sync?: "queued" | "failed";
}

export type Tasks = Note;

export interface Inputs {
  title: string;
  body: string;
  sectionId?: string;
}
