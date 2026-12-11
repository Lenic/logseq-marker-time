// Readable text for anything thrown: Error objects, strings from the plugin API, or other values.
export function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  if (typeof e === 'string') return e;
  try {
    // Typed as string, but it is undefined for undefined, functions and symbols
    const json: unknown = JSON.stringify(e);
    return typeof json === 'string' ? json : String(e);
  } catch {
    return String(e);
  }
}
