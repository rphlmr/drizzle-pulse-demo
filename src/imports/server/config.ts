// This limits worker processes, not Pulse subscriptions or rows.
export const maxConcurrentImports = Number(process.env.MAX_CONCURRENT_IMPORTS ?? 4);
