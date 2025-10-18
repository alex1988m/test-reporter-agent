import { spawn, type ChildProcess } from 'child_process';
import killPort from 'kill-port';
import tcpPortUsed from 'tcp-port-used';
import { OllamaServerError } from '../../../errors.js';

export class OllamaServer {
  private serverProcess?: ChildProcess;
  private port: number;

  constructor(private baseUrl: string) {
    this.port = this.extractPort(baseUrl);
  }

  async isServerRunning(): Promise<boolean> {
    try {
      const response = await fetch(`http://127.0.0.1:${this.port}/api/version`);
      return response.ok;
    } catch (e) {
      return false;
    }
  }

  async ensureRunning(): Promise<void> {
    try {
      if (await this.isServerRunning()) {
        return;
      }
      await this.start();
    } catch (error) {
      throw new OllamaServerError(
        error instanceof Error
          ? error.message
          : 'Failed to start Ollama server',
      );
    }
  }

  private async start(): Promise<void> {
    await this.freePort();

    this.serverProcess = spawn('ollama', ['serve'], {
      detached: true,
      stdio: 'pipe',
      env: { ...process.env, OLLAMA_HOST: `127.0.0.1:${this.port}` },
    });

    // Give the process a moment to start
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Check if process is still running
    if (this.serverProcess.exitCode !== null) {
      throw new Error('Server process failed to start');
    }
  }

  async stopServer(): Promise<void> {
    try {
      if (this.serverProcess) {
        this.serverProcess.kill();
        this.serverProcess = undefined;
      }

      // Give the process a moment to finish
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Ensure the port is freed
      await this.freePort();
    } catch (error) {
      throw new OllamaServerError(
        error instanceof Error ? error.message : 'Failed to stop Ollama server',
      );
    }
  }

  private async freePort() {
    const isPortInUse = await tcpPortUsed.check(this.port);
    if (isPortInUse) {
      await killPort(this.port);
    }
  }

  private extractPort(url: string): number {
    try {
      const urlObj = new URL(url);
      return parseInt(urlObj.port || '11434', 10);
    } catch (error) {
      throw new OllamaServerError('Invalid server URL format', { url });
    }
  }
}
