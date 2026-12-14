/*
 * Eén controller op één seriële poort: leest regels JSON en geeft ze door.
 */

export type ControllerMessage = Record<string, unknown>;

interface Handlers {
  onMessage(message: ControllerMessage): void;
  onClose(): void;
}

const MAX_BUFFER = 4096;

export class SerialController {
  readonly players = new Map<number, 1 | 2>();
  private reader?: ReadableStreamDefaultReader<string>;
  private closing = false;

  constructor(
    readonly port: SerialPort,
    private readonly handlers: Handlers,
  ) {}

  async open(baudRate: number) {
    await this.port.open({ baudRate });
    void this.readLoop();
  }

  async close() {
    this.closing = true;
    try {
      await this.reader?.cancel();
    } catch {
      // Al gesloten.
    }
  }

  private async readLoop() {
    const readable = this.port.readable;
    if (!readable) {
      this.handlers.onClose();
      return;
    }

    const decoder = new TextDecoderStream();
    const piped = readable.pipeTo(decoder.writable as WritableStream<Uint8Array>).catch(() => {
      // Fout bij losgetrokken kabel of afsluiten: verwacht.
    });
    const reader = decoder.readable.getReader();
    this.reader = reader;
    let buffer = '';

    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;

        let newline: number;
        while ((newline = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, newline).trim();
          buffer = buffer.slice(newline + 1);
          if (line) this.parse(line);
        }
        if (buffer.length > MAX_BUFFER) buffer = '';
      }
    } catch (error) {
      if (!this.closing) console.warn('[controller] read stopped:', error);
    } finally {
      reader.releaseLock();
      await piped;
      try {
        await this.port.close();
      } catch {
        // Poort is al weg.
      }
      this.handlers.onClose();
    }
  }

  private parse(line: string) {
    try {
      const message: unknown = JSON.parse(line);
      if (message && typeof message === 'object') this.handlers.onMessage(message as ControllerMessage);
    } catch {
      // Halve of kapotte regel: overslaan.
    }
  }
}
