import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { sepolia } from 'wagmi/chains'; // 导入 Sepolia 测试网
import { RainbowKitProvider } from '@rainbow-me/rainbowkit';
import '@rainbow-me/rainbowkit/styles.css';
import App from './App.jsx';
import './index.css';

// 1. 替换为你的 Sepolia 测试网 RPC 链接（必须包含 sepolia）
const INFURA_RPC_URL = 'https://sepolia.infura.io/v3/2bf0eb1e73f54b928535eca2c62eb019';

// 2. 配置 Wagmi：仅启用 Sepolia 测试网
const config = createConfig({
  chains: [sepolia], // 只加载 Sepolia 测试网（关键）
  defaultChain: sepolia, // 默认链设为 Sepolia（关键）
  transports: {
    [sepolia.id]: http(INFURA_RPC_URL), // Sepolia 链绑定对应的 RPC 链接（关键）
  },
  connectors: [], // 留空，由 RainbowKit 管理钱包连接
});

// 3. 创建 QueryClient（用于数据缓存）
const queryClient = new QueryClient();

// 4. 渲染应用
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>
          <App />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </React.StrictMode>,
);