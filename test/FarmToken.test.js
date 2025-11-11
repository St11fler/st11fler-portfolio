const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("FarmToken", function () {
  let farmToken;
  let owner;
  let minter;
  let user1;
  let user2;

  beforeEach(async function () {
    [owner, minter, user1, user2] = await ethers.getSigners();

    const FarmToken = await ethers.getContractFactory("FarmToken");
    farmToken = await FarmToken.deploy(owner.address);
    await farmToken.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right owner", async function () {
      expect(await farmToken.owner()).to.equal(owner.address);
    });

    it("Should have correct name and symbol", async function () {
      expect(await farmToken.name()).to.equal("Space Farmers Token");
      expect(await farmToken.symbol()).to.equal("FARM");
    });

    it("Should have correct max supply", async function () {
      const maxSupply = await farmToken.MAX_SUPPLY();
      expect(maxSupply).to.equal(ethers.parseEther("1000000000"));
    });

    it("Should mint initial allocation to owner", async function () {
      const expectedInitial = ethers.parseEther("250000000"); // 25%
      const balance = await farmToken.balanceOf(owner.address);
      expect(balance).to.equal(expectedInitial);
    });
  });

  describe("Minting", function () {
    beforeEach(async function () {
      await farmToken.connect(owner).addMinter(minter.address);
    });

    it("Should allow minter to mint tokens", async function () {
      const amount = ethers.parseEther("1000");
      await farmToken.connect(minter).mint(user1.address, amount);
      expect(await farmToken.balanceOf(user1.address)).to.equal(amount);
    });

    it("Should not allow non-minter to mint", async function () {
      const amount = ethers.parseEther("1000");
      await expect(
        farmToken.connect(user1).mint(user2.address, amount)
      ).to.be.revertedWith("Not a minter");
    });

    it("Should emit TokensMinted event", async function () {
      const amount = ethers.parseEther("1000");
      await expect(farmToken.connect(minter).mint(user1.address, amount))
        .to.emit(farmToken, "TokensMinted")
        .withArgs(user1.address, amount);
    });

    it("Should not exceed max supply", async function () {
      const maxSupply = await farmToken.MAX_SUPPLY();
      const currentSupply = await farmToken.totalSupply();
      const toMint = maxSupply - currentSupply + ethers.parseEther("1");

      await expect(
        farmToken.connect(minter).mint(user1.address, toMint)
      ).to.be.revertedWithCustomError(farmToken, "ERC20ExceededCap");
    });
  });

  describe("Minter Management", function () {
    it("Should allow owner to add minter", async function () {
      await farmToken.connect(owner).addMinter(minter.address);
      expect(await farmToken.minters(minter.address)).to.be.true;
    });

    it("Should emit MinterAdded event", async function () {
      await expect(farmToken.connect(owner).addMinter(minter.address))
        .to.emit(farmToken, "MinterAdded")
        .withArgs(minter.address);
    });

    it("Should allow owner to remove minter", async function () {
      await farmToken.connect(owner).addMinter(minter.address);
      await farmToken.connect(owner).removeMinter(minter.address);
      expect(await farmToken.minters(minter.address)).to.be.false;
    });

    it("Should not allow non-owner to add minter", async function () {
      await expect(
        farmToken.connect(user1).addMinter(minter.address)
      ).to.be.revertedWithCustomError(farmToken, "OwnableUnauthorizedAccount");
    });
  });

  describe("Vesting", function () {
    const vestAmount = ethers.parseEther("1000000");
    const duration = 365 * 24 * 60 * 60; // 1 year
    const cliff = 30 * 24 * 60 * 60; // 30 days

    beforeEach(async function () {
      const startTime = await time.latest();
      await farmToken
        .connect(owner)
        .createVestingSchedule(user1.address, vestAmount, startTime, duration, cliff);
    });

    it("Should create vesting schedule", async function () {
      const schedule = await farmToken.vestingSchedules(user1.address);
      expect(schedule.totalAmount).to.equal(vestAmount);
      expect(schedule.releasedAmount).to.equal(0);
    });

    it("Should not release tokens before cliff", async function () {
      const vested = await farmToken.getVestedAmount(user1.address);
      expect(vested).to.equal(0);
    });

    it("Should release proportional tokens after cliff", async function () {
      await time.increase(cliff + 30 * 24 * 60 * 60); // Cliff + 30 days
      const vested = await farmToken.getVestedAmount(user1.address);
      expect(vested).to.be.gt(0);
      expect(vested).to.be.lt(vestAmount);
    });

    it("Should release all tokens after full duration", async function () {
      await time.increase(duration + 1);
      const vested = await farmToken.getVestedAmount(user1.address);
      expect(vested).to.equal(vestAmount);
    });

    it("Should allow beneficiary to claim vested tokens", async function () {
      await time.increase(duration + 1);
      await farmToken.connect(user1).releaseVestedTokens();
      expect(await farmToken.balanceOf(user1.address)).to.equal(vestAmount);
    });

    it("Should not allow double claiming", async function () {
      await time.increase(duration + 1);
      await farmToken.connect(user1).releaseVestedTokens();
      await expect(
        farmToken.connect(user1).releaseVestedTokens()
      ).to.be.revertedWith("No tokens to release");
    });
  });

  describe("Burning", function () {
    it("Should allow users to burn their tokens", async function () {
      const amount = ethers.parseEther("1000");
      await farmToken.connect(owner).transfer(user1.address, amount);

      await farmToken.connect(user1).burn(amount);
      expect(await farmToken.balanceOf(user1.address)).to.equal(0);
    });

    it("Should emit TokensBurned event", async function () {
      const amount = ethers.parseEther("1000");
      await farmToken.connect(owner).transfer(user1.address, amount);

      await expect(farmToken.connect(user1).burn(amount))
        .to.emit(farmToken, "TokensBurned")
        .withArgs(user1.address, amount);
    });
  });

  describe("Pause", function () {
    it("Should allow owner to pause", async function () {
      await farmToken.connect(owner).pause();
      expect(await farmToken.paused()).to.be.true;
    });

    it("Should prevent transfers when paused", async function () {
      await farmToken.connect(owner).pause();
      await expect(
        farmToken.connect(owner).transfer(user1.address, ethers.parseEther("100"))
      ).to.be.revertedWithCustomError(farmToken, "EnforcedPause");
    });

    it("Should allow owner to unpause", async function () {
      await farmToken.connect(owner).pause();
      await farmToken.connect(owner).unpause();
      expect(await farmToken.paused()).to.be.false;
    });
  });
});
