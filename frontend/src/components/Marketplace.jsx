import React from 'react';

const Marketplace = () => {
  return (
    <div className="space-y-8">
      <div className="text-center">
        <h1 className="text-4xl font-bold mb-2">NFT Marketplace</h1>
        <p className="text-gray-400">Buy, sell, and trade seeds & planets</p>
      </div>

      <div className="bg-gradient-to-r from-purple-900 to-blue-900 rounded-lg p-12 text-center border border-purple-500">
        <p className="text-2xl mb-4">🛒 Coming Soon</p>
        <p className="text-gray-300">
          Integrated marketplace with OpenSea and in-game trading features
        </p>
      </div>
    </div>
  );
};

export default Marketplace;
