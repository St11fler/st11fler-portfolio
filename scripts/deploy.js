const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("🚀 Starting Space Farmers deployment...\n");

  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", hre.ethers.formatEther(balance), "MATIC\n");

  // Deployment configuration
  const config = {
    seedBaseURI: "ipfs://QmSpaceFarmersSeeds/",
    planetBaseURI: "ipfs://QmSpaceFarmersPlanets/",
  };

  const deployedAddresses = {};

  // 1. Deploy FarmToken
  console.log("📝 Deploying FarmToken...");
  const FarmToken = await hre.ethers.getContractFactory("FarmToken");
  const farmToken = await FarmToken.deploy(deployer.address);
  await farmToken.waitForDeployment();
  const farmTokenAddress = await farmToken.getAddress();
  deployedAddresses.FarmToken = farmTokenAddress;
  console.log("✅ FarmToken deployed to:", farmTokenAddress);
  console.log("   Initial supply minted to deployer\n");

  // 2. Deploy SeedNFT
  console.log("📝 Deploying SeedNFT...");
  const SeedNFT = await hre.ethers.getContractFactory("SeedNFT");
  const seedNFT = await SeedNFT.deploy(deployer.address, config.seedBaseURI);
  await seedNFT.waitForDeployment();
  const seedNFTAddress = await seedNFT.getAddress();
  deployedAddresses.SeedNFT = seedNFTAddress;
  console.log("✅ SeedNFT deployed to:", seedNFTAddress);
  console.log("   Base URI:", config.seedBaseURI, "\n");

  // 3. Deploy PlanetLand
  console.log("📝 Deploying PlanetLand...");
  const PlanetLand = await hre.ethers.getContractFactory("PlanetLand");
  const planetLand = await PlanetLand.deploy(
    deployer.address,
    config.planetBaseURI
  );
  await planetLand.waitForDeployment();
  const planetLandAddress = await planetLand.getAddress();
  deployedAddresses.PlanetLand = planetLandAddress;
  console.log("✅ PlanetLand deployed to:", planetLandAddress);
  console.log("   Base URI:", config.planetBaseURI, "\n");

  // 4. Deploy GameLogic
  console.log("📝 Deploying GameLogic...");
  const GameLogic = await hre.ethers.getContractFactory("GameLogic");
  const gameLogic = await GameLogic.deploy(
    deployer.address,
    seedNFTAddress,
    planetLandAddress,
    farmTokenAddress
  );
  await gameLogic.waitForDeployment();
  const gameLogicAddress = await gameLogic.getAddress();
  deployedAddresses.GameLogic = gameLogicAddress;
  console.log("✅ GameLogic deployed to:", gameLogicAddress, "\n");

  // 5. Setup permissions and connections
  console.log("🔧 Setting up permissions and connections...\n");

  console.log("   Adding GameLogic as FarmToken minter...");
  await farmToken.addMinter(gameLogicAddress);
  console.log("   ✅ GameLogic can now mint FARM tokens\n");

  console.log("   Connecting PlanetLand to FarmToken...");
  await planetLand.setFarmTokenAddress(farmTokenAddress);
  console.log("   ✅ PlanetLand can now mint staking rewards\n");

  // Add deployer as minter for testing/emergency
  console.log("   Adding deployer as FarmToken minter...");
  await farmToken.addMinter(deployer.address);
  console.log("   ✅ Deployer can mint tokens for testing\n");

  // 6. Save deployment info
  const deploymentInfo = {
    network: hre.network.name,
    chainId: (await hre.ethers.provider.getNetwork()).chainId.toString(),
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    contracts: deployedAddresses,
    configuration: config,
  };

  const deploymentsDir = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }

  const filename = `${hre.network.name}-${Date.now()}.json`;
  const filepath = path.join(deploymentsDir, filename);
  fs.writeFileSync(filepath, JSON.stringify(deploymentInfo, null, 2));

  console.log("💾 Deployment info saved to:", filepath, "\n");

  // 7. Display summary
  console.log("=" .repeat(60));
  console.log("🎉 DEPLOYMENT COMPLETE!");
  console.log("=" .repeat(60));
  console.log("\n📋 Contract Addresses:\n");
  Object.entries(deployedAddresses).forEach(([name, address]) => {
    console.log(`   ${name.padEnd(20)}: ${address}`);
  });

  console.log("\n🔗 Network:", hre.network.name);
  console.log("⛓️  Chain ID:", deploymentInfo.chainId);

  if (hre.network.name === "mumbai" || hre.network.name === "polygon") {
    console.log("\n📊 Verify contracts on PolygonScan:");
    console.log(
      `   npx hardhat verify --network ${hre.network.name} ${farmTokenAddress} "${deployer.address}"`
    );
    console.log(
      `   npx hardhat verify --network ${hre.network.name} ${seedNFTAddress} "${deployer.address}" "${config.seedBaseURI}"`
    );
    console.log(
      `   npx hardhat verify --network ${hre.network.name} ${planetLandAddress} "${deployer.address}" "${config.planetBaseURI}"`
    );
    console.log(
      `   npx hardhat verify --network ${hre.network.name} ${gameLogicAddress} "${deployer.address}" "${seedNFTAddress}" "${planetLandAddress}" "${farmTokenAddress}"`
    );
  }

  console.log("\n🎮 Next Steps:");
  console.log("   1. Verify contracts on block explorer");
  console.log("   2. Update frontend config with contract addresses");
  console.log("   3. Upload NFT metadata to IPFS");
  console.log("   4. Test minting on testnet");
  console.log("   5. Configure OpenSea collection\n");

  return deployedAddresses;
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
