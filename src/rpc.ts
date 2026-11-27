/**
 * BSC public RPC pool with fallback.
 * Tries each endpoint in order; the first one that answers wins and is
 * recorded in the trace (so a run is reproducible). If ALL endpoints
 * fail, the caller gets an error and the agent fails CLOSED
 * (unverified = quarantined), never open.
 */
import { createPublicClient, http, type PublicClient } from 'viem';
import { bsc } from 'viem/chains';

export const RPC_URLS = [
  'https://bsc-dataseed1.bnbchain.org',
  'https://bsc-dataseed2.bnbchain.org',
  'https://bsc-dataseed3.bnbchain.org',
  'https://bsc-dataseed4.bnbchain.org',
  'https://bsc.publicnode.com',
];

export class RpcPool {
  private clients: Array<{ url: string; client: PublicClient }>;

  constructor(timeoutMs = 10000) {
    this.clients = RPC_URLS.map((url) => ({
      url,
      client: createPublicClient({ chain: bsc, transport: http(url, { timeout: timeoutMs, retryCount: 0 }) }),
    }));
  }

  /** Try fn against each RPC in order; return the first success + the RPC used. */
  async call<T>(fn: (client: PublicClient) => Promise<T>): Promise<{ result: T; rpcUsed: string }> {
    const errors: string[] = [];
    for (const { url, client } of this.clients) {
      try {
        const result = await fn(client);
        return { result, rpcUsed: url };
      } catch (e) {
        errors.push(`${url}: ${String(e).slice(0, 100)}`);
      }
    }
    throw new Error(`all RPCs failed: ${errors.join(' | ')}`);
  }
}
