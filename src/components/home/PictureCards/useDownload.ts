import { useMutation } from "@tanstack/react-query";
import { reportError } from "@/lib/interface";
import { saveFile } from "@/lib/saveFile";

export interface Photo {
  /** Address of the picture as it was stored. */
  url: string;
  owner: string;
  /** The post it belongs to. */
  link: string;
}

export function useDownload() {
  return useMutation({
    mutationFn: async ({ url, owner }: Photo) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error("The picture could not be downloaded.");
      saveFile(await response.blob(), `${owner}-${url.slice(url.lastIndexOf("/") + 1)}`);
    },
    onError: reportError,
  });
}
