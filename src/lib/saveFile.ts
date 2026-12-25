/** Downloads a file that was made or fetched in the app. */
export function saveFile(file: Blob, name: string) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Some phones read the file only after a while.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
