import React, { useState, useEffect } from 'react';
import { useAccount, useReadContract, useReadContracts } from 'wagmi';
import { formatEther, parseEther } from 'viem';
import { Sprout, Globe, Coins, TrendingUp } from 'lucide-react';
import { contracts, abis } from '../config/wagmi';

const Dashboard = () => {
  const { address, chain } = useAccount();
  const chainContracts = contracts[chain?.id === 137 ? 'polygon' : 'polygonMumbai'];

  // Read user balances
  const { data: farmBalance } = useReadContract({
    address: chainContracts.farmToken,
    abi: abis.farmToken,
    functionName: 'balanceOf',
    args: [address],
  });

  const { data: seedBalance } = useReadContract({
    address: chainContracts.seedNFT,
    abi: abis.seedNFT,
    functionName: 'balanceOf',
    args: [address],
  });

  const { data: planetBalance } = useReadContract({
    address: chainContracts.planetLand,
    abi: abis.planetLand,
    functionName: 'balanceOf',
    args: [address],
  });

  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">Your Space Farm</h1>
        <p className="text-gray-400">Manage your cosmic agricultural empire</p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          icon={<Coins className="w-8 h-8 text-yellow-400" />}
          title="FARM Tokens"
          value={farmBalance ? parseFloat(formatEther(farmBalance)).toFixed(2) : '0.00'}
          subtitle="Utility Token"
        />
        <StatCard
          icon={<Sprout className="w-8 h-8 text-green-400" />}
          title="Seeds Owned"
          value={seedBalance ? seedBalance.toString() : '0'}
          subtitle="NFT Collection"
        />
        <StatCard
          icon={<Globe className="w-8 h-8 text-blue-400" />}
          title="Planets Owned"
          value={planetBalance ? planetBalance.toString() : '0'}
          subtitle="Farm Plots"
        />
        <StatCard
          icon={<TrendingUp className="w-8 h-8 text-purple-400" />}
          title="Total Harvests"
          value="0"
          subtitle="All Time"
        />
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <QuickAction
          title="Mint Seed"
          description="Get a new cosmic seed NFT"
          buttonText="Mint (0.01 MATIC)"
          onClick={() => console.log('Mint seed')}
        />
        <QuickAction
          title="Buy Planet"
          description="Acquire a new farming planet"
          buttonText="Mint (0.02 MATIC)"
          onClick={() => console.log('Mint planet')}
        />
        <QuickAction
          title="Start Farming"
          description="Plant seeds on your planets"
          buttonText="Go to Farming"
          onClick={() => console.log('Go to farming')}
        />
      </div>

      {/* Recent Activity */}
      <div className="bg-black bg-opacity-50 rounded-lg p-6 border border-purple-500">
        <h2 className="text-2xl font-bold mb-4">Recent Activity</h2>
        <div className="space-y-2 text-gray-400">
          <p>No recent activity. Start farming to see your history here!</p>
        </div>
      </div>
    </div>
  );
};

const StatCard = ({ icon, title, value, subtitle }) => (
  <div className="bg-black bg-opacity-50 rounded-lg p-6 border border-purple-500 hover:border-green-400 transition">
    <div className="flex items-center justify-between mb-4">
      {icon}
      <span className="text-3xl font-bold">{value}</span>
    </div>
    <h3 className="font-semibold mb-1">{title}</h3>
    <p className="text-sm text-gray-400">{subtitle}</p>
  </div>
);

const QuickAction = ({ title, description, buttonText, onClick }) => (
  <div className="bg-black bg-opacity-50 rounded-lg p-6 border border-purple-500">
    <h3 className="text-xl font-bold mb-2">{title}</h3>
    <p className="text-gray-400 mb-4">{description}</p>
    <button
      onClick={onClick}
      className="w-full bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white font-bold py-2 px-4 rounded transition"
    >
      {buttonText}
    </button>
  </div>
);

export default Dashboard;
