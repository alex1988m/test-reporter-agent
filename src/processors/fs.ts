import fs from 'fs/promises';
import path from 'path';
import * as readline from 'readline';
import { createReadStream } from 'fs';
import { IFileSystem } from './types.js';
import { AppLogger } from '../logger.js';

export class FileSystem implements IFileSystem {
  constructor(private readonly logger: AppLogger) {}

  async readDirRecursive(
    folderPath: string,
    extension?: string,
  ): Promise<string[]> {
    let files: string[] = [];
    try {
      const entries = await fs.readdir(folderPath, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(folderPath, entry.name);
        if (entry.isDirectory()) {
          const subFiles = await this.readDirRecursive(fullPath, extension);
          files = files.concat(subFiles);
        } else if (!extension || entry.name.endsWith(extension)) {
          files.push(fullPath);
        }
      }
    } catch (error: any) {
      this.logger.error(
        { err: error },
        `Error reading directory: ${folderPath}`,
      );
      throw new Error(`Failed to read directory: ${folderPath}`);
    }
    return files;
  }

  async readFile(filePath: string): Promise<string> {
    if (!filePath || filePath.trim() === '') {
      throw new Error('File path cannot be empty.');
    }
    try {
      await fs.access(filePath);
      return await fs.readFile(filePath, 'utf-8');
    } catch (error: any) {
      this.logger.error(
        { err: error },
        `Error reading file: ${filePath}`,
      );
      throw new Error(`Failed to read file: ${filePath}`);
    }
  }

  join(...paths: string[]): string {
    return path.join(...paths);
  }

  async writeFile(filePath: string, content: string): Promise<void> {
    if (!filePath || filePath.trim() === '') {
      throw new Error('File path cannot be empty.');
    }
    try {
      await fs.writeFile(filePath, content, 'utf-8');
    } catch (error: any) {
      this.logger.error(
        { err: error },
        `Error writing file: ${filePath}`,
      );
      throw new Error(`Failed to write file: ${filePath}`);
    }
  }

  async ensureDir(dirPath: string): Promise<void> {
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      this.logger.error(
        { err: error },
        `Error creating directory: ${dirPath}`,
      );
      throw new Error(`Failed to create directory: ${dirPath}`);
    }
  }

  async readFirstNLines(filePath: string, maxLines: number): Promise<string> {
    if (!filePath || filePath.trim() === '') {
      throw new Error('File path cannot be empty.');
    }

    try {
      await fs.access(filePath);
      
      const fileStream = createReadStream(filePath, { encoding: 'utf-8' });
      const rl = readline.createInterface({
        input: fileStream,
        crlfDelay: Infinity
      });

      const lines: string[] = [];
      let lineCount = 0;

      for await (const line of rl) {
        lines.push(line);
        lineCount++;
        
        if (lineCount >= maxLines) {
          break;
        }
      }

      return lines.join('\n');
    } catch (error: any) {
      this.logger.error(
        { err: error },
        `Error reading first ${maxLines} lines from file: ${filePath}`,
      );
      throw new Error(`Failed to read first ${maxLines} lines from file: ${filePath}`);
    }
  }
}
