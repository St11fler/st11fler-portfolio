import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { polygon, polygonMumbai } from 'wagmi/chains';

export const config = getDefaultConfig({
  appName: 'Space Farmers',
  projectId: 'YOUR_WALLETCONNECT_PROJECT_ID', // Get from https://cloud.walletconnect.com
  chains: [polygon, polygonMumbai],
  ssr: false,
});

// Contract addresses (update after deployment)
export const contracts = {
  polygon: {
    farmToken: '0x...',
    seedNFT: '0x...',
    planetLand: '0x...',
    gameLogic: '0x...',
  },
  polygonMumbai: {
    farmToken: '0x...',
    seedNFT: '0x...',
    planetLand: '0x...',
    gameLogic: '0x...',
  },
};

// Contract ABIs (simplified)
export const abis = {
  farmToken: [
    'function balanceOf(address account) view returns (uint256)',
    'function approve(address spender, uint256 amount) returns (bool)',
    'function transfer(address to, uint256 amount) returns (bool)',
  ],
  seedNFT: [
    'function mint() payable',
    'function balanceOf(address owner) view returns (uint256)',
    'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
    'function getTraits(uint256 tokenId) view returns (tuple(uint8 plantType, uint8 rarity, uint16 growthSpeed, uint16 yieldMultiplier, uint16 resistanceLevel, uint8 generation, uint256 breedCount, uint256 lastBreedTime, uint256 parentId1, uint256 parentId2))',
    'function breedSeeds(uint256 parent1Id, uint256 parent2Id) payable returns (uint256)',
    'function approve(address to, uint256 tokenId)',
  ],
  planetLand: [
    'function mint() payable',
    'function balanceOf(address owner) view returns (uint256)',
    'function getPlanetsByOwner(address owner) view returns (uint256[])',
    'function getAttributes(uint256 tokenId) view returns (tuple(uint8 planetType, uint8 size, uint8 plotCount, uint16 yieldBonus, uint16 growthBonus, uint8 specialBonus, uint256 lastUpgradeTime, uint8 upgradeLevel))',
    'function stakePlanet(uint256 tokenId)',
    'function unstakePlanet(uint256 tokenId)',
    'function claimRewards(uint256 tokenId)',
    'function getPendingRewards(uint256 tokenId) view returns (uint256)',
    'function upgradePlanet(uint256 tokenId) payable',
  ],
  gameLogic: [
    'function plantCrop(uint256 seedId, uint256 planetId, uint8 plotIndex)',
    'function harvestCrop(uint256 cropId)',
    'function isCropReady(uint256 cropId) view returns (bool)',
    'function getTimeUntilHarvest(uint256 cropId) view returns (uint256)',
    'function estimateHarvestReward(uint256 cropId) view returns (uint256)',
    'function getActiveCrops(uint256 planetId) view returns (uint256[])',
  ],
};
