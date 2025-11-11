import React, { useState } from 'react';
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { formatEther, parseEther } from 'viem';
import { Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { contracts, abis } from '../config/wagmi';

const Staking = () => {
  const { address, chain } = useAccount();
  const chainContracts = contracts[chain?.id === 137 ? 'polygon' : 'polygonMumbai'];
  const [selectedPlanet, setSelectedPlanet] = useState(null);

  // Get user's planets
  const { data: planetIds } = useReadContract({
    address: chainContracts.planetLand,
    abi: abis.planetLand,
    functionName: 'getPlanetsByOwner',
    args: [address],
  });

  // Write contract hooks
  const { writeContract: stake, data: stakeHash } = useWriteContract();
  const { writeContract: unstake, data: unstakeHash } = useWriteContract();
  const { writeContract: claim, data: claimHash } = useWriteContract();

  // Wait for transaction confirmations
  const { isLoading: isStaking } = useWaitForTransactionReceipt({ hash: stakeHash });
  const { isLoading: isUnstaking } = useWaitForTransactionReceipt({ hash: unstakeHash });
  const { isLoading: isClaiming } = useWaitForTransactionReceipt({ hash: claimHash });

  const handleStake = async (planetId) => {
    try {
      await stake({
        address: chainContracts.planetLand,
        abi: abis.planetLand,
        functionName: 'stakePlanet',
        args: [planetId],
      });
      toast.success('Planet staked successfully!');
    } catch (error) {
      toast.error('Staking failed: ' + error.message);
    }
  };

  const handleUnstake = async (planetId) => {
    try {
      await unstake({
        address: chainContracts.planetLand,
        abi: abis.planetLand,
        functionName: 'unstakePlanet',
        args: [planetId],
      });
      toast.success('Planet unstaked successfully!');
    } catch (error) {
      toast.error('Unstaking failed: ' + error.message);
    }
  };

  const handleClaim = async (planetId) => {
    try {
      await claim({
        address: chainContracts.planetLand,
        abi: abis.planetLand,
        functionName: 'claimRewards',
        args: [planetId],
      });
      toast.success('Rewards claimed successfully!');
    } catch (error) {
      toast.error('Claim failed: ' + error.message);
    }
  };

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">Planet Staking</h1>
        <p className="text-gray-400">Stake your planets to earn passive FARM token rewards</p>
      </div>

      {/* Staking Info */}
      <div className="bg-gradient-to-r from-purple-900 to-blue-900 rounded-lg p-6 border border-purple-500">
        <h2 className="text-2xl font-bold mb-4">How Staking Works</h2>
        <ul className="space-y-2 text-gray-300">
          <li>✅ Stake your planet NFTs to earn FARM tokens</li>
          <li>💰 Earn 10 FARM tokens per day per staked planet</li>
          <li>🔓 Unstake anytime and claim your rewards</li>
          <li>📈 Upgraded planets may earn bonus rewards</li>
        </ul>
      </div>

      {/* Planet Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {planetIds && planetIds.length > 0 ? (
          planetIds.map((planetId) => (
            <PlanetCard
              key={planetId.toString()}
              planetId={planetId}
              chainContracts={chainContracts}
              onStake={handleStake}
              onUnstake={handleUnstake}
              onClaim={handleClaim}
              isLoading={isStaking || isUnstaking || isClaiming}
            />
          ))
        ) : (
          <div className="col-span-3 text-center py-20 text-gray-400">
            <p className="text-xl mb-4">You don't own any planets yet</p>
            <button className="bg-gradient-to-r from-green-500 to-blue-500 text-white px-6 py-3 rounded-lg font-bold hover:from-green-600 hover:to-blue-600">
              Mint Your First Planet
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

const PlanetCard = ({ planetId, chainContracts, onStake, onUnstake, onClaim, isLoading }) => {
  // Get planet pending rewards
  const { data: pendingRewards } = useReadContract({
    address: chainContracts.planetLand,
    abi: abis.planetLand,
    functionName: 'getPendingRewards',
    args: [planetId],
    watch: true, // Auto-refresh
  });

  const isStaked = pendingRewards && pendingRewards > 0n;

  return (
    <div className="bg-black bg-opacity-50 rounded-lg p-6 border border-purple-500 hover:border-green-400 transition">
      <div className="text-center mb-4">
        <div className="text-6xl mb-2">🌍</div>
        <h3 className="text-xl font-bold">Planet #{planetId.toString()}</h3>
      </div>

      <div className="space-y-3">
        <div className="bg-purple-900 bg-opacity-50 rounded p-3">
          <p className="text-sm text-gray-400">Pending Rewards</p>
          <p className="text-2xl font-bold text-green-400">
            {pendingRewards ? parseFloat(formatEther(pendingRewards)).toFixed(2) : '0.00'} FARM
          </p>
        </div>

        <div className="space-y-2">
          {!isStaked ? (
            <button
              onClick={() => onStake(planetId)}
              disabled={isLoading}
              className="w-full bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white font-bold py-2 px-4 rounded transition disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="animate-spin mx-auto" /> : 'Stake Planet'}
            </button>
          ) : (
            <>
              <button
                onClick={() => onClaim(planetId)}
                disabled={isLoading || !pendingRewards || pendingRewards === 0n}
                className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600 text-white font-bold py-2 px-4 rounded transition disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="animate-spin mx-auto" /> : 'Claim Rewards'}
              </button>
              <button
                onClick={() => onUnstake(planetId)}
                disabled={isLoading}
                className="w-full bg-gray-700 hover:bg-gray-600 text-white font-bold py-2 px-4 rounded transition disabled:opacity-50"
              >
                {isLoading ? <Loader2 className="animate-spin mx-auto" /> : 'Unstake'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Staking;
