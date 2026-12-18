interface Window {
  dataworkbookStartup?: {
    log(phase: string, message: string): void;
    ready(): void;
    report(): Promise<string>;
    fail(error: unknown): void;
    /** `0.1.17 (a361963)`: the app's version and commit, from build-info.js. */
    version(): string;
  };
}
