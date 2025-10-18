export interface IFileSystem {
  readDirRecursive(folderPath: string, extension?: string): Promise<string[]>;
  readFile(filePath: string): Promise<string>;
  writeFile(filePath: string, content: string): Promise<void>;
  join(...paths: string[]): string;
  ensureDir(path: string): Promise<void>;
  /**
   * Reads first N lines from a file
   * @param filePath Path to the file
   * @param maxLines Maximum number of lines to read
   * @returns File content limited to specified number of lines
   */
  readFirstNLines(filePath: string, maxLines: number): Promise<string>;
}

export interface IFileProcessor {
  process(folderPath: string): Promise<void>;
}
