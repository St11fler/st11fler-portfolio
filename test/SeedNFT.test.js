const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("SeedNFT", function () {
  let seedNFT;
  let owner;
  let user1;
  let user2;
  const baseURI = "ipfs://QmTest/";
  const mintPrice = ethers.parseEther("0.01");

  beforeEach(async function () {
    [owner, user1, user2] = await ethers.getSigners();

    const SeedNFT = await ethers.getContractFactory("SeedNFT");
    seedNFT = await SeedNFT.deploy(owner.address, baseURI);
    await seedNFT.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await seedNFT.owner()).to.equal(owner.address);
    });

    it("Should have correct name and symbol", async function () {
      expect(await seedNFT.name()).to.equal("Space Farmers Seed");
      expect(await seedNFT.symbol()).to.equal("SEED");
    });

    it("Should have correct mint price", async function () {
      expect(await seedNFT.mintPrice()).to.equal(mintPrice);
    });

    it("Should have correct max supply", async function () {
      expect(await seedNFT.maxSupply()).to.equal(100000);
    });
  });

  describe("Minting", function () {
    it("Should mint a seed NFT", async function () {
      await seedNFT.connect(user1).mint({ value: mintPrice });
      expect(await seedNFT.ownerOf(0)).to.equal(user1.address);
    });

    it("Should require correct payment", async function () {
      await expect(
        seedNFT.connect(user1).mint({ value: ethers.parseEther("0.005") })
      ).to.be.revertedWith("Insufficient payment");
    });

    it("Should generate traits for minted seed", async function () {
      await seedNFT.connect(user1).mint({ value: mintPrice });
      const traits = await seedNFT.getTraits(0);

      expect(traits.generation).to.equal(0);
      expect(traits.breedCount).to.equal(0);
      expect(traits.growthSpeed).to.be.gte(50);
      expect(traits.growthSpeed).to.be.lte(100);
    });

    it("Should emit SeedMinted event", async function () {
      await expect(seedNFT.connect(user1).mint({ value: mintPrice }))
        .to.emit(seedNFT, "SeedMinted")
        .withArgs(user1.address, 0, 0, 0); // Will vary based on random traits
    });

    it("Should track minted count per address", async function () {
      await seedNFT.connect(user1).mint({ value: mintPrice });
      await seedNFT.connect(user1).mint({ value: mintPrice });
      expect(await seedNFT.mintedCount(user1.address)).to.equal(2);
    });

    it("Should enforce max mints per address", async function () {
      const maxMints = await seedNFT.maxMintsPerAddress();

      for (let i = 0; i < maxMints; i++) {
        await seedNFT.connect(user1).mint({ value: mintPrice });
      }

      await expect(
        seedNFT.connect(user1).mint({ value: mintPrice })
      ).to.be.revertedWith("Mint limit reached");
    });
  });

  describe("Breeding", function () {
    const breedingFee = ethers.parseEther("0.005");

    beforeEach(async function () {
      // Mint two parent seeds
      await seedNFT.connect(user1).mint({ value: mintPrice });
      await seedNFT.connect(user1).mint({ value: mintPrice });
    });

    it("Should breed two seeds", async function () {
      await seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee });

      expect(await seedNFT.ownerOf(2)).to.equal(user1.address);
      const traits = await seedNFT.getTraits(2);
      expect(traits.generation).to.equal(1);
      expect(traits.parentId1).to.equal(0);
      expect(traits.parentId2).to.equal(1);
    });

    it("Should require ownership of both parents", async function () {
      await expect(
        seedNFT.connect(user2).breedSeeds(0, 1, { value: breedingFee })
      ).to.be.revertedWith("Not owner of parent1");
    });

    it("Should require breeding fee", async function () {
      await expect(
        seedNFT.connect(user1).breedSeeds(0, 1, { value: ethers.parseEther("0.001") })
      ).to.be.revertedWith("Insufficient breeding fee");
    });

    it("Should update parent breed counts", async function () {
      await seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee });

      const parent1Traits = await seedNFT.getTraits(0);
      const parent2Traits = await seedNFT.getTraits(1);

      expect(parent1Traits.breedCount).to.equal(1);
      expect(parent2Traits.breedCount).to.equal(1);
    });

    it("Should enforce breeding cooldown", async function () {
      await seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee });

      // Try to breed again immediately
      await expect(
        seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee })
      ).to.be.revertedWith("Parent1 on cooldown");
    });

    it("Should allow breeding after cooldown", async function () {
      await seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee });

      // Fast forward past cooldown
      const cooldown = await seedNFT.breedingCooldown();
      await time.increase(cooldown);

      // Should succeed now
      await seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee });
      expect(await seedNFT.ownerOf(3)).to.equal(user1.address);
    });

    it("Should enforce max breeding count", async function () {
      const maxBreedCount = await seedNFT.maxBreedingCount();
      const cooldown = await seedNFT.breedingCooldown();

      for (let i = 0; i < maxBreedCount; i++) {
        if (i > 0) {
          await time.increase(cooldown);
        }
        await seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee });
      }

      await time.increase(cooldown);
      await expect(
        seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee })
      ).to.be.revertedWith("Parent1 breed limit reached");
    });

    it("Should not allow breeding with self", async function () {
      await expect(
        seedNFT.connect(user1).breedSeeds(0, 0, { value: breedingFee })
      ).to.be.revertedWith("Cannot breed with self");
    });

    it("Should emit SeedBred event", async function () {
      await expect(seedNFT.connect(user1).breedSeeds(0, 1, { value: breedingFee }))
        .to.emit(seedNFT, "SeedBred")
        .withArgs(0, 1, 2, 1);
    });
  });

  describe("Admin Functions", function () {
    it("Should allow owner to set mint price", async function () {
      const newPrice = ethers.parseEther("0.02");
      await seedNFT.connect(owner).setMintPrice(newPrice);
      expect(await seedNFT.mintPrice()).to.equal(newPrice);
    });

    it("Should allow owner to set breeding fee", async function () {
      const newFee = ethers.parseEther("0.01");
      await seedNFT.connect(owner).setBreedingFee(newFee);
      expect(await seedNFT.breedingFee()).to.equal(newFee);
    });

    it("Should allow owner to withdraw balance", async function () {
      await seedNFT.connect(user1).mint({ value: mintPrice });

      const balanceBefore = await ethers.provider.getBalance(owner.address);
      await seedNFT.connect(owner).withdraw();
      const balanceAfter = await ethers.provider.getBalance(owner.address);

      expect(balanceAfter).to.be.gt(balanceBefore);
    });

    it("Should allow owner to pause", async function () {
      await seedNFT.connect(owner).pause();
      await expect(
        seedNFT.connect(user1).mint({ value: mintPrice })
      ).to.be.revertedWithCustomError(seedNFT, "EnforcedPause");
    });

    it("Should not allow non-owner to pause", async function () {
      await expect(
        seedNFT.connect(user1).pause()
      ).to.be.revertedWithCustomError(seedNFT, "OwnableUnauthorizedAccount");
    });
  });

  describe("Royalties (ERC2981)", function () {
    it("Should return correct royalty info", async function () {
      await seedNFT.connect(user1).mint({ value: mintPrice });

      const salePrice = ethers.parseEther("1");
      const royaltyInfo = await seedNFT.royaltyInfo(0, salePrice);

      // 5% royalty
      const expectedRoyalty = salePrice * BigInt(500) / BigInt(10000);
      expect(royaltyInfo[1]).to.equal(expectedRoyalty);
      expect(royaltyInfo[0]).to.equal(owner.address);
    });
  });

  describe("Burning", function () {
    it("Should allow owner to burn their seed", async function () {
      await seedNFT.connect(user1).mint({ value: mintPrice });
      await seedNFT.connect(user1).burn(0);

      await expect(seedNFT.ownerOf(0)).to.be.revertedWithCustomError(
        seedNFT,
        "ERC721NonexistentToken"
      );
    });
  });
});
