// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./SeedNFT.sol";
import "./PlanetLand.sol";
import "./FarmToken.sol";

/**
 * @title GameLogic
 * @dev Core game mechanics: planting, growing, harvesting, and alien battles
 * @notice This contract orchestrates the main gameplay loop
 */
contract GameLogic is Ownable, Pausable, ReentrancyGuard {
    // Contract references
    SeedNFT public seedNFT;
    PlanetLand public planetLand;
    FarmToken public farmToken;

    // Planting configuration
    struct PlantedCrop {
        uint256 seedId;
        uint256 planetId;
        uint256 plotIndex; // Which plot on the planet (0 to plotCount-1)
        uint256 plantedAt;
        uint256 harvestableAt;
        bool harvested;
        address farmer;
    }

    // Battle system
    struct AlienAttack {
        uint256 planetId;
        uint256 attackTime;
        uint8 alienStrength; // 1-100
        bool defended;
        uint256 defenseTokenId; // Seed used for defense
    }

    // Storage
    mapping(uint256 => PlantedCrop) public plantedCrops; // cropId => PlantedCrop
    mapping(uint256 => mapping(uint8 => uint256)) public planetPlots; // planetId => plotIndex => cropId
    mapping(uint256 => uint256[]) public activeCropsByPlanet; // planetId => cropIds[]
    mapping(uint256 => AlienAttack) public alienAttacks; // attackId => AlienAttack

    uint256 public nextCropId;
    uint256 public nextAttackId;

    // Game parameters
    uint256 public baseGrowthTime = 3 days; // Base time for crops to grow
    uint256 public baseHarvestReward = 100 * 10**18; // 100 FARM tokens
    uint256 public alienAttackChance = 10; // 10% chance per harvest
    uint256 public defenseSuccessBonus = 50 * 10**18; // Bonus for defending

    // Battle cooldowns and limits
    mapping(uint256 => uint256) public lastAttackTime; // planetId => timestamp
    uint256 public attackCooldown = 1 days;

    // Events
    event CropPlanted(
        uint256 indexed cropId,
        address indexed farmer,
        uint256 seedId,
        uint256 planetId,
        uint256 plotIndex,
        uint256 harvestableAt
    );
    event CropHarvested(
        uint256 indexed cropId,
        address indexed farmer,
        uint256 reward,
        bool alienAttack
    );
    event AlienAttackTriggered(
        uint256 indexed attackId,
        uint256 indexed planetId,
        uint8 alienStrength
    );
    event AlienDefended(
        uint256 indexed attackId,
        address indexed defender,
        bool success,
        uint256 reward
    );
    event CropWithered(uint256 indexed cropId, uint256 planetId);

    /**
     * @dev Constructor
     */
    constructor(
        address initialOwner,
        address _seedNFT,
        address _planetLand,
        address _farmToken
    ) Ownable(initialOwner) {
        require(_seedNFT != address(0), "Invalid SeedNFT address");
        require(_planetLand != address(0), "Invalid PlanetLand address");
        require(_farmToken != address(0), "Invalid FarmToken address");

        seedNFT = SeedNFT(_seedNFT);
        planetLand = PlanetLand(_planetLand);
        farmToken = FarmToken(_farmToken);
    }

    /**
     * @dev Plant a seed on a planet plot
     * @param seedId Seed NFT token ID
     * @param planetId Planet NFT token ID
     * @param plotIndex Which plot on the planet (0 to plotCount-1)
     */
    function plantCrop(
        uint256 seedId,
        uint256 planetId,
        uint8 plotIndex
    ) external nonReentrant whenNotPaused {
        // Verify ownership
        require(seedNFT.ownerOf(seedId) == msg.sender, "Not seed owner");
        require(planetLand.ownerOf(planetId) == msg.sender, "Not planet owner");

        // Verify plot availability
        PlanetLand.PlanetAttributes memory planetAttrs = planetLand
            .getAttributes(planetId);
        require(plotIndex < planetAttrs.plotCount, "Invalid plot index");
        require(
            planetPlots[planetId][plotIndex] == 0,
            "Plot already occupied"
        );

        // Get seed traits
        SeedNFT.SeedTraits memory seedTraits = seedNFT.getTraits(seedId);

        // Calculate growth time based on seed and planet bonuses
        uint256 growthTime = _calculateGrowthTime(seedTraits, planetAttrs);
        uint256 harvestableAt = block.timestamp + growthTime;

        // Create planted crop record
        uint256 cropId = ++nextCropId;
        plantedCrops[cropId] = PlantedCrop({
            seedId: seedId,
            planetId: planetId,
            plotIndex: plotIndex,
            plantedAt: block.timestamp,
            harvestableAt: harvestableAt,
            harvested: false,
            farmer: msg.sender
        });

        // Update mappings
        planetPlots[planetId][plotIndex] = cropId;
        activeCropsByPlanet[planetId].push(cropId);

        // Lock seed NFT (transfer to this contract)
        seedNFT.transferFrom(msg.sender, address(this), seedId);

        emit CropPlanted(
            cropId,
            msg.sender,
            seedId,
            planetId,
            plotIndex,
            harvestableAt
        );
    }

    /**
     * @dev Harvest a mature crop
     * @param cropId Crop ID to harvest
     */
    function harvestCrop(uint256 cropId)
        external
        nonReentrant
        whenNotPaused
    {
        PlantedCrop storage crop = plantedCrops[cropId];

        require(crop.farmer == msg.sender, "Not the farmer");
        require(!crop.harvested, "Already harvested");
        require(
            block.timestamp >= crop.harvestableAt,
            "Crop not ready for harvest"
        );

        // Mark as harvested
        crop.harvested = true;

        // Clear the plot
        planetPlots[crop.planetId][crop.plotIndex] = 0;

        // Get seed and planet attributes
        SeedNFT.SeedTraits memory seedTraits = seedNFT.getTraits(crop.seedId);
        PlanetLand.PlanetAttributes memory planetAttrs = planetLand
            .getAttributes(crop.planetId);

        // Calculate harvest rewards
        uint256 reward = _calculateHarvestReward(seedTraits, planetAttrs);

        // Check for alien attack
        bool attackOccurred = _rollForAlienAttack(crop.planetId);

        // If attack occurred, reduce rewards
        if (attackOccurred) {
            reward = reward / 2; // 50% penalty
        }

        // Return seed NFT to farmer
        seedNFT.transferFrom(address(this), msg.sender, crop.seedId);

        // Mint FARM token rewards
        farmToken.mint(msg.sender, reward);

        emit CropHarvested(cropId, msg.sender, reward, attackOccurred);
    }

    /**
     * @dev Calculate growth time based on seed and planet bonuses
     */
    function _calculateGrowthTime(
        SeedNFT.SeedTraits memory seedTraits,
        PlanetLand.PlanetAttributes memory planetAttrs
    ) internal view returns (uint256) {
        // Base growth time modified by seed growthSpeed and planet growthBonus
        uint256 seedSpeedFactor = (10000 * 100) / uint256(seedTraits.growthSpeed); // Inverse relationship
        uint256 planetSpeedFactor = uint256(planetAttrs.growthBonus); // 100 = normal

        uint256 adjustedTime = (baseGrowthTime * seedSpeedFactor * 100) /
            (10000 * planetSpeedFactor);

        // Ensure minimum 1 hour
        if (adjustedTime < 1 hours) adjustedTime = 1 hours;

        return adjustedTime;
    }

    /**
     * @dev Calculate harvest reward based on seed and planet
     */
    function _calculateHarvestReward(
        SeedNFT.SeedTraits memory seedTraits,
        PlanetLand.PlanetAttributes memory planetAttrs
    ) internal view returns (uint256) {
        // Base reward * seed yieldMultiplier * planet yieldBonus
        uint256 reward = (baseHarvestReward *
            uint256(seedTraits.yieldMultiplier) *
            uint256(planetAttrs.yieldBonus)) / (100 * 100);

        // Rarity bonus
        uint256 rarityMultiplier = 100;
        if (seedTraits.rarity == SeedNFT.Rarity.Uncommon)
            rarityMultiplier = 110;
        else if (seedTraits.rarity == SeedNFT.Rarity.Rare)
            rarityMultiplier = 125;
        else if (seedTraits.rarity == SeedNFT.Rarity.Epic)
            rarityMultiplier = 150;
        else if (seedTraits.rarity == SeedNFT.Rarity.Legendary)
            rarityMultiplier = 200;

        reward = (reward * rarityMultiplier) / 100;

        return reward;
    }

    /**
     * @dev Roll for alien attack (pseudo-random)
     */
    function _rollForAlienAttack(uint256 planetId)
        internal
        returns (bool)
    {
        // Check cooldown
        if (block.timestamp < lastAttackTime[planetId] + attackCooldown) {
            return false;
        }

        uint256 randomValue = uint256(
            keccak256(
                abi.encodePacked(
                    block.timestamp,
                    block.prevrandao,
                    planetId,
                    msg.sender
                )
            )
        ) % 100;

        if (randomValue < alienAttackChance) {
            // Trigger attack
            uint8 alienStrength = uint8((randomValue % 50) + 30); // 30-80 strength

            uint256 attackId = ++nextAttackId;
            alienAttacks[attackId] = AlienAttack({
                planetId: planetId,
                attackTime: block.timestamp,
                alienStrength: alienStrength,
                defended: false,
                defenseTokenId: 0
            });

            lastAttackTime[planetId] = block.timestamp;

            emit AlienAttackTriggered(attackId, planetId, alienStrength);

            return true;
        }

        return false;
    }

    /**
     * @dev Defend against an alien attack using a seed's resistance
     * @param attackId Attack to defend against
     * @param defenseTokenId Seed NFT to use for defense
     */
    function defendAgainstAlien(uint256 attackId, uint256 defenseTokenId)
        external
        nonReentrant
    {
        AlienAttack storage attack = alienAttacks[attackId];
        require(!attack.defended, "Already defended");
        require(
            planetLand.ownerOf(attack.planetId) == msg.sender,
            "Not planet owner"
        );
        require(seedNFT.ownerOf(defenseTokenId) == msg.sender, "Not seed owner");

        // Check defense time window (must defend within 1 hour)
        require(
            block.timestamp <= attack.attackTime + 1 hours,
            "Defense window expired"
        );

        attack.defended = true;
        attack.defenseTokenId = defenseTokenId;

        // Get seed resistance
        SeedNFT.SeedTraits memory seedTraits = seedNFT.getTraits(defenseTokenId);

        // Defense success based on resistance vs alien strength
        bool success = uint256(seedTraits.resistanceLevel) >
            uint256(attack.alienStrength);

        uint256 reward = 0;
        if (success) {
            reward = defenseSuccessBonus;
            farmToken.mint(msg.sender, reward);
        }

        emit AlienDefended(attackId, msg.sender, success, reward);
    }

    /**
     * @dev Get active crops for a planet
     */
    function getActiveCrops(uint256 planetId)
        external
        view
        returns (uint256[] memory)
    {
        return activeCropsByPlanet[planetId];
    }

    /**
     * @dev Check if crop is ready to harvest
     */
    function isCropReady(uint256 cropId) external view returns (bool) {
        PlantedCrop memory crop = plantedCrops[cropId];
        return
            !crop.harvested &&
            block.timestamp >= crop.harvestableAt;
    }

    /**
     * @dev Get time until harvest
     */
    function getTimeUntilHarvest(uint256 cropId)
        external
        view
        returns (uint256)
    {
        PlantedCrop memory crop = plantedCrops[cropId];
        if (crop.harvested) return 0;
        if (block.timestamp >= crop.harvestableAt) return 0;
        return crop.harvestableAt - block.timestamp;
    }

    /**
     * @dev Estimate harvest reward for a crop
     */
    function estimateHarvestReward(uint256 cropId)
        external
        view
        returns (uint256)
    {
        PlantedCrop memory crop = plantedCrops[cropId];
        SeedNFT.SeedTraits memory seedTraits = seedNFT.getTraits(crop.seedId);
        PlanetLand.PlanetAttributes memory planetAttrs = planetLand
            .getAttributes(crop.planetId);

        return _calculateHarvestReward(seedTraits, planetAttrs);
    }

    // Admin functions

    /**
     * @dev Set base growth time
     */
    function setBaseGrowthTime(uint256 newTime) external onlyOwner {
        baseGrowthTime = newTime;
    }

    /**
     * @dev Set base harvest reward
     */
    function setBaseHarvestReward(uint256 newReward) external onlyOwner {
        baseHarvestReward = newReward;
    }

    /**
     * @dev Set alien attack chance
     */
    function setAlienAttackChance(uint256 newChance) external onlyOwner {
        require(newChance <= 100, "Invalid percentage");
        alienAttackChance = newChance;
    }

    /**
     * @dev Set defense success bonus
     */
    function setDefenseSuccessBonus(uint256 newBonus) external onlyOwner {
        defenseSuccessBonus = newBonus;
    }

    /**
     * @dev Pause contract
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev Unpause contract
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @dev Emergency withdrawal (for migrating locked NFTs if needed)
     */
    function emergencyWithdrawNFT(
        address nftContract,
        uint256 tokenId,
        address to
    ) external onlyOwner {
        require(paused(), "Must be paused for emergency withdrawal");
        IERC721(nftContract).transferFrom(address(this), to, tokenId);
    }
}

interface IERC721 {
    function transferFrom(address from, address to, uint256 tokenId) external;
}
