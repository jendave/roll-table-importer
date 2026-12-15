export interface UserData {
  clipboardInput?: string;
  foundryFile?: string; // single file path on Foundry server
  foundryDirectory?: string; // directory path on Foundry server
  selectedFiles?: FileList; // local file(s) from browser
  directoryFiles?: FileList; // local directory from browser
}

export type Handler = (data: UserData) => Promise<void>;

/** Did the user paste something or pick a file or directory? */
export function hasInput(data: UserData): boolean {
  return Boolean(
    data.clipboardInput?.trim() ||
      data.foundryFile?.trim() ||
      data.foundryDirectory?.trim() ||
      data.selectedFiles?.length ||
      data.directoryFiles?.length,
  );
}
