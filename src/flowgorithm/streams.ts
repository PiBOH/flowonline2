import { FgRuntimeError } from './values';

type FlowFileMap = Record<string, string>;
type FlowAccessMode = 'read' | 'write';

type StreamMode = 'Closed' | 'Read' | 'Write';

interface StreamState {
  mode: StreamMode;
  path: string;
  lines: string[];
  position: number;
  buffer: string;
}

const createStreamState = (): StreamState => ({
  mode: 'Closed',
  path: '',
  lines: [],
  position: 0,
  buffer: '',
});

const resetStream = (stream: StreamState): void => {
  stream.mode = 'Closed';
  stream.path = '';
  stream.lines = [];
  stream.position = 0;
  stream.buffer = '';
};

const normalizePath = (path: string): string => path.replace(/\\/g, '/').replace(/\/+/g, '/');

const splitLines = (content: string): string[] => {
  if (content === '') return [];
  const lines = content.split(/\r\n|\n|\r/);
  if (lines[lines.length - 1] === '') lines.pop();
  return lines;
};

export function combineFolderPath(folder: string, fileName: string): string {
  if (folder === '') return fileName;
  return `${folder.replace(/[\\/]+$/, '')}/${fileName}`;
}

const INVALID_FILE_NAME_CHARS = [':', '\\', '/', '<', '>', '|', '*', '?', '"'];
const FORBIDDEN_FILE_SUFFIXES = [
  '.fprg',
  '.fclr',
  '.fcht',
  '.fpgt',
  '.exe',
  '.dll',
  '.zip',
  'jar',
  'iso',
  '.bmp',
  '.gif',
  '.jpg',
  '.jpeg',
  '.png',
  '.mp4',
  '.wmv',
  '.mpg',
  '.mpeg',
  '.mp3',
  '.wma',
  '.wav',
  '.mid',
  '.midi',
  '.doc',
  '.docx',
  '.ppt',
  '.pptx',
  '.xls',
  '.xlsx',
  '.accdb',
];

export function isValidFileName(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  if (INVALID_FILE_NAME_CHARS.some((ch) => lower.includes(ch))) return false;
  return !FORBIDDEN_FILE_SUFFIXES.some((suffix) => lower.endsWith(suffix));
}

export class FileStreams {
  private readonly files = new Map<string, string>();
  private readonly readStream: StreamState = createStreamState();
  private readonly writeStream: StreamState = createStreamState();

  constructor(initialFiles: FlowFileMap) {
    for (const [path, content] of Object.entries(initialFiles)) {
      this.files.set(normalizePath(path), content);
    }
  }

  open(path: string, mode: FlowAccessMode): void {
    const stream = mode === 'read' ? this.readStream : this.writeStream;
    if (stream.mode !== 'Closed') {
      throw new FgRuntimeError(
        'FileAlreadyOpen',
        `File stream is already open in ${stream.mode} mode`
      );
    }
    if (mode === 'read') {
      const content = this.files.get(normalizePath(path));
      if (content === undefined) {
        throw new FgRuntimeError('FileNotFound', `File not found: ${path}`);
      }
      stream.mode = 'Read';
      stream.path = path;
      stream.lines = splitLines(content);
      stream.position = 0;
      return;
    }
    this.files.set(normalizePath(path), '');
    stream.mode = 'Write';
    stream.path = path;
    stream.buffer = '';
  }

  close(mode: FlowAccessMode): void {
    const stream = mode === 'read' ? this.readStream : this.writeStream;
    const expected: StreamMode = mode === 'read' ? 'Read' : 'Write';
    if (stream.mode !== expected) {
      throw new FgRuntimeError(
        'FileInvalidMode',
        `Cannot close the ${mode} stream while current mode is ${stream.mode}`
      );
    }
    if (mode === 'write') {
      this.commitWrite();
    }
    resetStream(stream);
  }

  write(text: string): void {
    if (this.writeStream.mode === 'Closed') {
      throw new FgRuntimeError('FileNotOpen', 'Write stream is not open');
    }
    this.writeStream.buffer += `${text}\n`;
  }

  readLine(): string {
    const stream = this.readStream;
    if (stream.mode === 'Closed') {
      throw new FgRuntimeError('FileNotOpen', 'Read stream is not open');
    }
    if (stream.position >= stream.lines.length) {
      throw new FgRuntimeError('FileReadPastEnd', 'Read past the end of the file');
    }
    const line = stream.lines[stream.position];
    stream.position += 1;
    return line;
  }

  endOfFile(): boolean {
    const stream = this.readStream;
    if (stream.mode === 'Closed') return true;
    return stream.position >= stream.lines.length;
  }

  closeAll(): void {
    if (this.writeStream.mode === 'Write') {
      this.commitWrite();
    }
    resetStream(this.writeStream);
    resetStream(this.readStream);
  }

  snapshot(): FlowFileMap {
    const result: FlowFileMap = {};
    for (const [path, content] of this.files) {
      result[path] = content;
    }
    return result;
  }

  private commitWrite(): void {
    const stream = this.writeStream;
    this.files.set(normalizePath(stream.path), stream.buffer);
    stream.buffer = '';
  }
}
