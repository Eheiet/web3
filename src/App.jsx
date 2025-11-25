import { useState, useEffect } from 'react';
import { useAccount, useWriteContract, useReadContract, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { parseEther, parseUnits, formatUnits } from 'viem';

// ERC20 合约配置
const ERC20_CONFIG = {
  address: '0xa7d726B7F1085F943056C2fB91abE0204eC6d6DA',
  abi: [
    { constant: true, inputs: [], name: 'name', outputs: [{ name: '', type: 'string' }], type: 'function' },
    { constant: true, inputs: [], name: 'symbol', outputs: [{ name: '', type: 'string' }], type: 'function' },
    { constant: true, inputs: [], name: 'decimals', outputs: [{ name: '', type: 'uint8' }], type: 'function' },
    { constant: true, inputs: [], name: 'totalSupply', outputs: [{ name: '', type: 'uint256' }], type: 'function' },
    { constant: true, inputs: [{ name: '_owner', type: 'address' }], name: 'balanceOf', outputs: [{ name: 'balance', type: 'uint256' }], type: 'function' },
    { constant: true, inputs: [], name: 'owner', outputs: [{ name: '', type: 'address' }], type: 'function' },
    { constant: false, inputs: [{ name: '_to', type: 'address' }, { name: '_amount', type: 'uint256' }], name: 'mint', outputs: [], type: 'function' },
  ],
};

function App() {
  const { address, isConnected } = useAccount();
  const [transferAmount, setTransferAmount] = useState('0.001');
  const [mintAmount, setMintAmount] = useState('10000');
  const [contractData, setContractData] = useState(null);

  // ------------------- 将所有 useReadContract 调用移至组件顶层 -------------------
  const nameQuery = useReadContract({ ...ERC20_CONFIG, functionName: 'name', enabled: isConnected });
  const symbolQuery = useReadContract({ ...ERC20_CONFIG, functionName: 'symbol', enabled: isConnected });
  const decimalsQuery = useReadContract({ ...ERC20_CONFIG, functionName: 'decimals', enabled: isConnected });
  const totalSupplyQuery = useReadContract({ ...ERC20_CONFIG, functionName: 'totalSupply', enabled: isConnected });
  const ownerQuery = useReadContract({ ...ERC20_CONFIG, functionName: 'owner', enabled: isConnected });
  const myBalanceQuery = useReadContract({
    ...ERC20_CONFIG,
    functionName: 'balanceOf',
    args: [address],
    enabled: isConnected,
  });

  // 当所有数据查询完成后，合并数据
  useEffect(() => {
    if (!isConnected) return;

    // 检查所有查询是否都已成功完成
    if (
      nameQuery.isSuccess &&
      symbolQuery.isSuccess &&
      decimalsQuery.isSuccess &&
      totalSupplyQuery.isSuccess &&
      ownerQuery.isSuccess &&
      myBalanceQuery.isSuccess
    ) {
      setContractData({
        name: nameQuery.data,
        symbol: symbolQuery.data,
        decimals: decimalsQuery.data,
        totalSupply: totalSupplyQuery.data,
        owner: ownerQuery.data,
        myBalance: myBalanceQuery.data,
      });
    }

    // 检查是否有任何查询失败
    const allQueries = [nameQuery, symbolQuery, decimalsQuery, totalSupplyQuery, ownerQuery, myBalanceQuery];
    if (allQueries.some(q => q.isError)) {
      console.error("One or more contract queries failed.");
      // 可以在这里设置一个错误状态
    }
  }, [
    isConnected,
    nameQuery.isSuccess, nameQuery.data,
    symbolQuery.isSuccess, symbolQuery.data,
    decimalsQuery.isSuccess, decimalsQuery.data,
    totalSupplyQuery.isSuccess, totalSupplyQuery.data,
    ownerQuery.isSuccess, ownerQuery.data,
    myBalanceQuery.isSuccess, myBalanceQuery.data,
  ]);

  // ------------------- ETH 转账 -------------------
  const { sendTransaction, data: ethTxHash } = useSendTransaction({
    to: address,
    value: parseEther(transferAmount),
    enabled: isConnected,
  });

  // ------------------- Mint ERC20 Token -------------------
  const { writeContract, data: mintTxHash } = useWriteContract({
    ...ERC20_CONFIG,
    functionName: 'mint',
    args: [address, parseUnits(mintAmount, decimalsQuery.data || 18)],
    enabled: isConnected && !!decimalsQuery.data,
  });

  // ------------------- 等待交易确认 -------------------
  const { isLoading: ethTxLoading } = useWaitForTransactionReceipt({ hash: ethTxHash, enabled: !!ethTxHash });
  const { isLoading: mintTxLoading } = useWaitForTransactionReceipt({ hash: mintTxHash, enabled: !!mintTxHash });

  // 数据加载失败时的重试函数
  const handleRetryFetch = () => {
    // 简单的重试逻辑：刷新页面
    window.location.reload();
  };

  // 检查是否正在加载
  const isDataLoading = [nameQuery, symbolQuery, decimalsQuery, totalSupplyQuery, ownerQuery, myBalanceQuery].some(q => q.isLoading);
  
  return (
    <div className="app">
      <header className="header">
        <h1>ERC20 合约交互工具</h1>
        <ConnectButton />
      </header>

      {!isConnected ? (
        <div className="connect-prompt">请连接钱包开始操作</div>
      ) : (
        <div className="content">
          <div className="wallet-info">
            <p>当前地址: <span>{address}</span></p>
          </div>

          <div className="contract-data">
            <h2>ERC20 合约信息</h2>
            {isDataLoading ? (
              <div>正在查询合约数据...</div>
            ) : contractData ? (
              <div className="data-grid">
                <div>合约名称: {contractData.name}</div>
                <div>合约符号: {contractData.symbol}</div>
                <div>小数位数: {contractData.decimals}</div>
                <div>总发行量: {formatUnits(contractData.totalSupply, contractData.decimals)} {contractData.symbol}</div>
                <div>我的余额: {formatUnits(contractData.myBalance, contractData.decimals)} {contractData.symbol}</div>
                <div>合约所有者: {contractData.owner}</div>
              </div>
            ) : (
              <div>
                数据查询失败或合约不存在。
                <button onClick={handleRetryFetch}>重试</button>
              </div>
            )}
          </div>

          <div className="actions">
            <div className="action-card">
              <h3>1. ETH 转账（给自己）</h3>
              <input
                type="text" value={transferAmount} onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="输入 ETH 金额" disabled={ethTxLoading}
              />
              <button onClick={() => sendTransaction()} disabled={ethTxLoading}>
                {ethTxLoading ? '转账中...' : `转账 ${transferAmount} ETH`}
              </button>
              {ethTxHash && <p>交易哈希: <a href={`https://sepolia.etherscan.io/tx/${ethTxHash}`} target="_blank" rel="noreferrer">{ethTxHash.slice(0, 10)}...</a></p>}
            </div>

            <div className="action-card">
              <h3>2. Mint ERC20 Token</h3>
              <input
                type="text" value={mintAmount} onChange={(e) => setMintAmount(e.target.value)}
                placeholder="输入 Mint 数量（最多10000）" disabled={mintTxLoading} max="10000"
              />
              <button onClick={() => writeContract()} disabled={mintTxLoading || Number(mintAmount) > 10000}>
                {mintTxLoading ? 'Mint 中...' : `Mint ${mintAmount} ${contractData?.symbol}`}
              </button>
              {mintTxHash && <p>交易哈希: <a href={`https://sepolia.etherscan.io/tx/${mintTxHash}`} target="_blank" rel="noreferrer">{mintTxHash.slice(0, 10)}...</a></p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;