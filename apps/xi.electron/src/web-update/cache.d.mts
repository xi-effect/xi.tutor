export interface SignedFile {
  path: string;
  size: number;
  sha256: string;
}
export function verifyFile(bytes: Buffer, file: SignedFile): void;
export class WebCache {
  constructor(root: string, bundled: string, key: string);
  inventory?: ReadonlyMap<string, SignedFile>;
  active: string | null;
  state: { trial: string | null };
  open(): Promise<string>;
  confirm(): Promise<void>;
  check(): Promise<void>;
}
