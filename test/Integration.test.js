const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("Integration Tests - Full Game Flow", function () {
  let farmToken, seedNFT, planetLand, gameLogic;
  let owner, player1, player2;

  const mintPrice = ethers.parseEther("0.01");
  const planetMintPrice = ethers.parseEther("0.02");

  beforeEach(async function () {
    [owner, player1, player2] = await ethers.getSigners();

    // Deploy FarmToken
    const FarmToken = await ethers.getContractFactory("FarmToken");
    farmToken = await FarmToken.deploy(owner.address);
    await farmToken.waitForDeployment();

    // Deploy SeedNFT
    const SeedNFT = await ethers.getContractFactory("SeedNFT");
    seedNFT = await SeedNFT.deploy(owner.address, "ipfs://seeds/");
    await seedNFT.waitForDeployment();

    // Deploy PlanetLand
    const PlanetLand = await ethers.getContractFactory("PlanetLand");
    planetLand = await PlanetLand.deploy(owner.address, "ipfs://planets/");
    await planetLand.waitForDeployment();

    // Deploy GameLogic
    const GameLogic = await ethers.getContractFactory("GameLogic");
    gameLogic = await GameLogic.deploy(
      owner.address,
      await seedNFT.getAddress(),
      await planetLand.getAddress(),
      await farmToken.getAddress()
    );
    await gameLogic.waitForDeployment();

    // Setup permissions
    await farmToken.connect(owner).addMinter(await gameLogic.getAddress());
    await planetLand.connect(owner).setFarmTokenAddress(await farmToken.getAddress());
  });

  describe("Complete Gameplay Scenario", function () {
    it("Should complete full farming cycle", async function () {
      // 1. Player mints a seed
      await seedNFT.connect(player1).mint({ value: mintPrice });
      expect(await seedNFT.ownerOf(0)).to.equal(player1.address);

      // 2. Player mints a planet
      await planetLand.connect(player1).mint({ value: planetMintPrice });
      expect(await planetLand.ownerOf(0)).to.equal(player1.address);

      // 3. Player approves GameLogic to handle their seed
      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);

      // 4. Player plants the seed on their planet
      await gameLogic.connect(player1).plantCrop(0, 0, 0);

      // Verify seed is locked in GameLogic contract
      expect(await seedNFT.ownerOf(0)).to.equal(await gameLogic.getAddress());

      // 5. Check crop status
      const isCropReady = await gameLogic.isCropReady(1);
      expect(isCropReady).to.be.false;

      // 6. Fast forward time to harvest
      const growthTime = await gameLogic.baseGrowthTime();
      await time.increase(growthTime);

      // 7. Harvest the crop
      const balanceBefore = await farmToken.balanceOf(player1.address);
      await gameLogic.connect(player1).harvestCrop(1);

      // 8. Verify rewards received
      const balanceAfter = await farmToken.balanceOf(player1.address);
      expect(balanceAfter).to.be.gt(balanceBefore);

      // 9. Verify seed returned to player
      expect(await seedNFT.ownerOf(0)).to.equal(player1.address);
    });

    it("Should handle breeding and planting hybrid", async function () {
      // Mint two seeds and breed them
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await seedNFT.connect(player1).mint({ value: mintPrice });

      const breedingFee = await seedNFT.breedingFee();
      await seedNFT.connect(player1).breedSeeds(0, 1, { value: breedingFee });

      // Verify hybrid created
      expect(await seedNFT.ownerOf(2)).to.equal(player1.address);
      const traits = await seedNFT.getTraits(2);
      expect(traits.generation).to.equal(1);

      // Plant the hybrid
      await planetLand.connect(player1).mint({ value: planetMintPrice });
      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 2);
      await gameLogic.connect(player1).plantCrop(2, 0, 0);

      // Success - hybrid planted
      const crop = await gameLogic.plantedCrops(1);
      expect(crop.seedId).to.equal(2);
    });

    it("Should handle planet staking for passive rewards", async function () {
      // Mint planet
      await planetLand.connect(player1).mint({ value: planetMintPrice });

      // Stake planet
      await planetLand.connect(player1).stakePlanet(0);

      // Fast forward 1 day
      await time.increase(24 * 60 * 60);

      // Check pending rewards
      const pending = await planetLand.getPendingRewards(0);
      expect(pending).to.be.gt(0);

      // Claim rewards
      await planetLand.connect(player1).claimRewards(0);

      // Verify tokens received
      const balance = await farmToken.balanceOf(player1.address);
      expect(balance).to.be.gt(0);
    });

    it("Should handle planet upgrades", async function () {
      await planetLand.connect(player1).mint({ value: planetMintPrice });

      const attrsBefore = await planetLand.getAttributes(0);
      const yieldBefore = attrsBefore.yieldBonus;

      // Upgrade planet
      const upgradeCost = ethers.parseEther("0.01");
      await planetLand.connect(player1).upgradePlanet(0, { value: upgradeCost });

      const attrsAfter = await planetLand.getAttributes(0);
      expect(attrsAfter.upgradeLevel).to.equal(1);
      expect(attrsAfter.yieldBonus).to.be.gt(yieldBefore);
    });

    it("Should handle multiple plots on one planet", async function () {
      // Mint planet (will have multiple plots based on size)
      await planetLand.connect(player1).mint({ value: planetMintPrice });
      const planetAttrs = await planetLand.getAttributes(0);

      // Mint multiple seeds
      for (let i = 0; i < 3 && i < planetAttrs.plotCount; i++) {
        await seedNFT.connect(player1).mint({ value: mintPrice });
      }

      // Plant on different plots
      if (planetAttrs.plotCount >= 2) {
        await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);
        await gameLogic.connect(player1).plantCrop(0, 0, 0);

        await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 1);
        await gameLogic.connect(player1).plantCrop(1, 0, 1);

        // Verify both crops planted
        const crop1 = await gameLogic.plantedCrops(1);
        const crop2 = await gameLogic.plantedCrops(2);

        expect(crop1.plotIndex).to.equal(0);
        expect(crop2.plotIndex).to.equal(1);
      }
    });

    it("Should prevent planting on occupied plot", async function () {
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await planetLand.connect(player1).mint({ value: planetMintPrice });

      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);
      await gameLogic.connect(player1).plantCrop(0, 0, 0);

      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 1);
      await expect(
        gameLogic.connect(player1).plantCrop(1, 0, 0)
      ).to.be.revertedWith("Plot already occupied");
    });

    it("Should estimate harvest rewards correctly", async function () {
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await planetLand.connect(player1).mint({ value: planetMintPrice });

      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);
      await gameLogic.connect(player1).plantCrop(0, 0, 0);

      const estimate = await gameLogic.estimateHarvestReward(1);
      expect(estimate).to.be.gt(0);

      // Actually harvest and compare
      await time.increase(await gameLogic.baseGrowthTime());

      const balanceBefore = await farmToken.balanceOf(player1.address);
      await gameLogic.connect(player1).harvestCrop(1);
      const balanceAfter = await farmToken.balanceOf(player1.address);

      const actualReward = balanceAfter - balanceBefore;
      // Allow for alien attack variance (50% reduction possible)
      expect(actualReward).to.be.lte(estimate);
      expect(actualReward).to.be.gte(estimate / BigInt(2));
    });
  });

  describe("Edge Cases and Security", function () {
    it("Should prevent harvesting before ready", async function () {
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await planetLand.connect(player1).mint({ value: planetMintPrice });

      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);
      await gameLogic.connect(player1).plantCrop(0, 0, 0);

      await expect(
        gameLogic.connect(player1).harvestCrop(1)
      ).to.be.revertedWith("Crop not ready for harvest");
    });

    it("Should prevent double harvesting", async function () {
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await planetLand.connect(player1).mint({ value: planetMintPrice });

      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);
      await gameLogic.connect(player1).plantCrop(0, 0, 0);

      await time.increase(await gameLogic.baseGrowthTime());
      await gameLogic.connect(player1).harvestCrop(1);

      await expect(
        gameLogic.connect(player1).harvestCrop(1)
      ).to.be.revertedWith("Already harvested");
    });

    it("Should prevent unauthorized harvesting", async function () {
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await planetLand.connect(player1).mint({ value: planetMintPrice });

      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);
      await gameLogic.connect(player1).plantCrop(0, 0, 0);

      await time.increase(await gameLogic.baseGrowthTime());

      await expect(
        gameLogic.connect(player2).harvestCrop(1)
      ).to.be.revertedWith("Not the farmer");
    });

    it("Should handle pausing correctly", async function () {
      await gameLogic.connect(owner).pause();

      await seedNFT.connect(player1).mint({ value: mintPrice });
      await planetLand.connect(player1).mint({ value: planetMintPrice });
      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);

      await expect(
        gameLogic.connect(player1).plantCrop(0, 0, 0)
      ).to.be.revertedWithCustomError(gameLogic, "EnforcedPause");
    });
  });

  describe("Gas Efficiency", function () {
    it("Should mint under 200k gas", async function () {
      const tx = await seedNFT.connect(player1).mint({ value: mintPrice });
      const receipt = await tx.wait();
      expect(receipt.gasUsed).to.be.lt(200000);
    });

    it("Should plant under 200k gas", async function () {
      await seedNFT.connect(player1).mint({ value: mintPrice });
      await planetLand.connect(player1).mint({ value: planetMintPrice });
      await seedNFT.connect(player1).approve(await gameLogic.getAddress(), 0);

      const tx = await gameLogic.connect(player1).plantCrop(0, 0, 0);
      const receipt = await tx.wait();
      expect(receipt.gasUsed).to.be.lt(200000);
    });
  });
});
