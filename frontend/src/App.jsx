import React from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import { useAccount } from 'wagmi';

import Dashboard from './components/Dashboard';
import Marketplace from './components/Marketplace';
import Staking from './components/Staking';
import Breeding from './components/Breeding';
import Farming from './components/Farming';

function App() {
  const { isConnected } = useAccount();

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-black text-white">
      {/* Header */}
      <header className="bg-black bg-opacity-50 backdrop-blur-md border-b border-purple-500">
        <div className="container mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <Link to="/" className="flex items-center space-x-2">
              <span className="text-3xl">🌾</span>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
                Space Farmers
              </h1>
            </Link>

            <nav className="hidden md:flex space-x-6">
              <Link to="/" className="hover:text-green-400 transition">Dashboard</Link>
              <Link to="/farming" className="hover:text-green-400 transition">Farming</Link>
              <Link to="/marketplace" className="hover:text-green-400 transition">Marketplace</Link>
              <Link to="/breeding" className="hover:text-green-400 transition">Breeding</Link>
              <Link to="/staking" className="hover:text-green-400 transition">Staking</Link>
            </nav>

            <ConnectButton />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        {!isConnected ? (
          <div className="text-center py-20">
            <h2 className="text-4xl font-bold mb-4">Welcome to Space Farmers</h2>
            <p className="text-xl text-gray-300 mb-8">
              Connect your wallet to start farming on the blockchain
            </p>
            <ConnectButton />
          </div>
        ) : (
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/farming" element={<Farming />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/breeding" element={<Breeding />} />
            <Route path="/staking" element={<Staking />} />
          </Routes>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-black bg-opacity-50 border-t border-purple-500 py-8 mt-20">
        <div className="container mx-auto px-4 text-center text-gray-400">
          <p>&copy; 2024 Space Farmers. Built on Polygon.</p>
          <div className="mt-4 space-x-4">
            <a href="#" className="hover:text-green-400">Twitter</a>
            <a href="#" className="hover:text-green-400">Discord</a>
            <a href="#" className="hover:text-green-400">Docs</a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
