/**
 * The URL that serves a sound: the hashed FLAC file the build wrote for it, or, on the development
 * server, where the build gave it none, its own WAV file (D-67).
 */
export const servedUrl = (files: Readonly<Record<string, string>>, url: string): string =>
  files[url] ?? url;
