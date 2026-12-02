import { parseEther, toHex } from 'viem';

export type WalletProviderId = 'metamask' | 'trust_wallet' | 'walletconnect';

export const POLYGON_MAINNET_CHAIN_ID = 137 as const;
export const MIN_DONATION_POL = 10 as const;

export interface Eip1193Provider {
  isMetaMask?: boolean;
  isTrust?: boolean;
  isTrustWallet?: boolean;
  providers?: Eip1193Provider[];
  disconnect?: () => Promise<void>;
  request: (args: { method: string; params?: unknown[] | Record<string, unknown> }) => Promise<unknown>;
}

interface Eip6963Detail {
  info: {
    uuid: string;
    name: string;
    rdns: string;
    icon: string;
  };
  provider: Eip1193Provider;
}

const discoveredProviders = new Map<string, Eip6963Detail>();
let discoveryStarted = false;

export function startEip6963Discovery(): void {
  if (discoveryStarted || typeof window === 'undefined') return;
  discoveryStarted = true;
  window.addEventListener('eip6963:announceProvider', ((event: Event) => {
    const custom = event as CustomEvent<Eip6963Detail>;
    if (custom?.detail?.info?.rdns && custom.detail.provider) {
      discoveredProviders.set(custom.detail.info.rdns.toLowerCase(), custom.detail);
    }
  }) as EventListener);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
}

export function findInjectedProvider(providerId: WalletProviderId): Eip1193Provider | null {
  startEip6963Discovery();
  if (typeof window === 'undefined') return null;

  for (const [rdns, detail] of discoveredProviders.entries()) {
    const nameLower = detail.info.name.toLowerCase();
    if (providerId === 'metamask' && (rdns.includes('metamask') || nameLower.includes('metamask'))) {
      return detail.provider;
    }
    if (providerId === 'trust_wallet' && (rdns.includes('trust') || nameLower.includes('trust'))) {
      return detail.provider;
    }
    if (providerId === 'walletconnect' && (rdns.includes('walletconnect') || nameLower.includes('walletconnect'))) {
      return detail.provider;
    }
  }

  const win = window as unknown as {
    ethereum?: Eip1193Provider;
    trustwallet?: Eip1193Provider;
  };
  if (providerId === 'trust_wallet' && win.trustwallet) {
    return win.trustwallet;
  }

  const eth = win.ethereum;
  if (!eth) return null;

  if (Array.isArray(eth.providers) && eth.providers.length > 0) {
    for (const p of eth.providers) {
      if (providerId === 'metamask' && p.isMetaMask && !p.isTrust && !p.isTrustWallet) return p;
      if (providerId === 'trust_wallet' && (p.isTrust || p.isTrustWallet)) return p;
    }
  }

  if (providerId === 'metamask' && eth.isMetaMask && !eth.isTrust && !eth.isTrustWallet) return eth;
  if (providerId === 'trust_wallet' && (eth.isTrust || eth.isTrustWallet)) return eth;
  if (providerId === 'walletconnect' && !eth.isMetaMask && !eth.isTrust && !eth.isTrustWallet) return eth;
  return null;
}

export async function switchToPolygonMainnet(provider: Eip1193Provider): Promise<void> {
  const hexChainId = '0x89'; // 137 Polygon Mainnet
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: hexChainId }],
    });
  } catch (err) {
    const code = (err as { code?: number })?.code;
    if (code === 4902) {
      await provider.request({
        method: 'wallet_addEthereumChain',
        params: [
          {
            chainId: '0x89',
            chainName: 'Polygon Mainnet',
            nativeCurrency: { name: 'POL', symbol: 'POL', decimals: 18 },
            rpcUrls: ['https://polygon-rpc.com', 'https://polygon-bor-rpc.publicnode.com'],
            blockExplorerUrls: ['https://polygonscan.com'],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export interface WalletSignerSession {
  address: string;
  providerId: WalletProviderId;
  signMessage: (message: string) => Promise<`0x${string}`>;
  sendPolDeposit: (treasuryAddress: string, polAmount: string) => Promise<string>;
  sendPolDonation: (treasuryAddress: string, polAmount: string) => Promise<string>;
  disconnect?: () => Promise<void>;
}

async function initWalletConnectProvider(customProjectId?: string): Promise<Eip1193Provider> {
  const projectId =
    (customProjectId || (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined) || '').trim();
  if (!projectId) {
    throw new Error('WALLETCONNECT_PROJECT_ID_REQUIRED');
  }
  const { EthereumProvider } = await import('@walletconnect/ethereum-provider');
  const wcProvider = await EthereumProvider.init({
    projectId,
    chains: [POLYGON_MAINNET_CHAIN_ID],
    showQrModal: true,
    rpcMap: {
      137: 'https://polygon-rpc.com',
    },
    metadata: {
      name: 'Randor RTS',
      description: 'Randor RTS Competitive Arena (Polygon POL)',
      url: typeof window !== 'undefined' ? window.location.origin : 'https://randor.app',
      icons: [],
    },
  });
  await wcProvider.enable();
  return wcProvider as unknown as Eip1193Provider;
}

export async function connectWeb3Signer(
  providerId: WalletProviderId,
  options?: { walletConnectProjectId?: string }
): Promise<WalletSignerSession> {
  let provider: Eip1193Provider | null = findInjectedProvider(providerId);

  if (!provider && providerId === 'walletconnect') {
    provider = await initWalletConnectProvider(options?.walletConnectProjectId);
  }

  if (!provider) {
    if (providerId === 'trust_wallet') throw new Error('TRUST_WALLET_NOT_DETECTED');
    if (providerId === 'metamask') throw new Error('METAMASK_NOT_DETECTED');
    throw new Error('WALLETCONNECT_NOT_AVAILABLE');
  }

  const accounts = (await provider.request({ method: 'eth_requestAccounts' })) as string[];
  const address = accounts?.[0]?.toLowerCase();
  if (!address || !/^0x[a-f0-9]{40}$/.test(address)) {
    throw new Error('NO_WALLET_ACCOUNT_RETURNED');
  }

  await switchToPolygonMainnet(provider).catch(() => {
    // Allow signing verification even if user delays chain switch; POL deposit switches strictly
  });

  const activeProvider = provider;

  return {
    address,
    providerId,
    signMessage: async (message: string) => {
      const sig = (await activeProvider.request({
        method: 'personal_sign',
        params: [message, address],
      })) as string;
      return sig as `0x${string}`;
    },
    sendPolDeposit: async (treasuryAddress: string, polAmount: string) => {
      const normalizedTreasury = treasuryAddress.trim().toLowerCase();
      if (!/^0x[a-f0-9]{40}$/.test(normalizedTreasury)) {
        throw new Error('TREASURY_WALLET_NOT_CONFIGURED');
      }
      await switchToPolygonMainnet(activeProvider);
      const valueWei = parseEther(polAmount);
      if (valueWei <= 0n) {
        throw new Error('INVALID_POL_AMOUNT');
      }
      const txHash = (await activeProvider.request({
        method: 'eth_sendTransaction',
        params: [
          {
            from: address,
            to: normalizedTreasury,
            value: toHex(valueWei),
          },
        ],
      })) as string;
      return txHash;
    },
    sendPolDonation: async (treasuryAddress: string, polAmount: string) => {
      const normalizedTreasury = treasuryAddress.trim().toLowerCase();
      if (!/^0x[a-f0-9]{40}$/.test(normalizedTreasury)) {
        throw new Error('TREASURY_WALLET_NOT_CONFIGURED');
      }
      const valueWei = parseEther(polAmount);
      const minWei = parseEther(String(MIN_DONATION_POL));
      if (valueWei < minWei) {
        throw new Error('DONATION_BELOW_MINIMUM_10_POL');
      }
      await switchToPolygonMainnet(activeProvider);
      const txHash = (await activeProvider.request({
        method: 'eth_sendTransaction',
        params: [
          {
            from: address,
            to: normalizedTreasury,
            value: toHex(valueWei),
          },
        ],
      })) as string;
      return txHash;
    },
    disconnect: async () => {
      if (typeof activeProvider.disconnect === 'function') {
        await activeProvider.disconnect().catch(() => {});
      }
    },
  };
}

export function getWalletDeepLink(providerId: WalletProviderId): string | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.host;
  const href = window.location.href;
  if (providerId === 'metamask') {
    return `https://metamask.app.link/dapp/${host}`;
  }
  if (providerId === 'trust_wallet') {
    return `https://link.trustwallet.com/open_url?coin_id=966&url=${encodeURIComponent(href)}`;
  }
  return null;
}
