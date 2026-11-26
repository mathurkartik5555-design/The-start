declare module 'bun:test' {
  export function test(
    name: string,
    fn: () => void | Promise<void>,
    options?: { timeout?: number }
  ): void;
  export function describe(name: string, fn: () => void): void;
  export function expect<T>(value: T): any;
}
