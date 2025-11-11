// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/common/ERC2981.sol";

/**
 * @title SeedNFT
 * @dev ERC-721 NFTs representing cosmic plant seeds with traits and breeding
 * @notice Seeds can be minted, grown, and bred to create hybrid varieties
 */
contract SeedNFT is
    ERC721,
    ERC721URIStorage,
    ERC721Burnable,
    ERC2981,
    Ownable,
    Pausable,
    ReentrancyGuard
{
    // Seed counter
    uint256 private _nextTokenId;

    // Mint price and limits
    uint256 public mintPrice = 0.01 ether; // ~$0.01 on Polygon
    uint256 public maxSupply = 100000;
    uint256 public maxMintsPerAddress = 50;

    // Breeding configuration
    uint256 public breedingCooldown = 7 days;
    uint256 public breedingFee = 0.005 ether;
    uint256 public maxBreedingCount = 5; // Max times a seed can breed

    // Base URI for metadata
    string private _baseTokenURI;

    // Seed traits
    enum Rarity {
        Common,
        Uncommon,
        Rare,
        Epic,
        Legendary
    }

    enum PlantType {
        CosmicCorn,
        StellarStrawberry,
        NebulaNightshade,
        GalacticGrape,
        AstralApple,
        SolarSunflower,
        MeteorMelon,
        QuasarQuinoa
    }

    struct SeedTraits {
        PlantType plantType;
        Rarity rarity;
        uint16 growthSpeed; // 1-100 (higher = faster)
        uint16 yieldMultiplier; // 1-200 (affects harvest rewards)
        uint16 resistanceLevel; // 1-100 (alien battle defense)
        uint8 generation; // 0 = original, 1+ = bred
        uint256 breedCount; // Times this seed has been used to breed
        uint256 lastBreedTime; // Last breeding timestamp
        uint256 parentId1; // First parent (0 if gen 0)
        uint256 parentId2; // Second parent (0 if gen 0)
    }

    mapping(uint256 => SeedTraits) public seedTraits;
    mapping(address => uint256) public mintedCount;

    // Events
    event SeedMinted(
        address indexed to,
        uint256 indexed tokenId,
        PlantType plantType,
        Rarity rarity
    );
    event SeedBred(
        uint256 indexed parent1,
        uint256 indexed parent2,
        uint256 indexed childId,
        uint8 generation
    );
    event MintPriceUpdated(uint256 newPrice);
    event BreedingFeeUpdated(uint256 newFee);
    event BaseURIUpdated(string newBaseURI);

    /**
     * @dev Constructor
     * @param initialOwner Address of contract owner
     * @param baseURI Base URI for token metadata
     */
    constructor(address initialOwner, string memory baseURI)
        ERC721("Space Farmers Seed", "SEED")
        Ownable(initialOwner)
    {
        _baseTokenURI = baseURI;
        // Set default royalty to 5% (500 basis points)
        _setDefaultRoyalty(initialOwner, 500);
    }

    /**
     * @dev Mint a new seed NFT
     */
    function mint() external payable nonReentrant whenNotPaused {
        require(_nextTokenId < maxSupply, "Max supply reached");
        require(msg.value >= mintPrice, "Insufficient payment");
        require(
            mintedCount[msg.sender] < maxMintsPerAddress,
            "Mint limit reached"
        );

        uint256 tokenId = _nextTokenId++;
        mintedCount[msg.sender]++;

        _safeMint(msg.sender, tokenId);

        // Generate random traits using blockhash
        SeedTraits memory traits = _generateTraits(tokenId, 0, 0, 0);
        seedTraits[tokenId] = traits;

        emit SeedMinted(msg.sender, tokenId, traits.plantType, traits.rarity);
    }

    /**
     * @dev Breed two seeds to create a hybrid
     * @param parent1Id First parent seed token ID
     * @param parent2Id Second parent seed token ID
     */
    function breedSeeds(uint256 parent1Id, uint256 parent2Id)
        external
        payable
        nonReentrant
        whenNotPaused
        returns (uint256)
    {
        require(_nextTokenId < maxSupply, "Max supply reached");
        require(msg.value >= breedingFee, "Insufficient breeding fee");
        require(ownerOf(parent1Id) == msg.sender, "Not owner of parent1");
        require(ownerOf(parent2Id) == msg.sender, "Not owner of parent2");
        require(parent1Id != parent2Id, "Cannot breed with self");

        SeedTraits storage parent1 = seedTraits[parent1Id];
        SeedTraits storage parent2 = seedTraits[parent2Id];

        // Check breeding limits
        require(
            parent1.breedCount < maxBreedingCount,
            "Parent1 breed limit reached"
        );
        require(
            parent2.breedCount < maxBreedingCount,
            "Parent2 breed limit reached"
        );

        // Check cooldown
        require(
            block.timestamp >= parent1.lastBreedTime + breedingCooldown,
            "Parent1 on cooldown"
        );
        require(
            block.timestamp >= parent2.lastBreedTime + breedingCooldown,
            "Parent2 on cooldown"
        );

        // Update parent breeding stats
        parent1.breedCount++;
        parent1.lastBreedTime = block.timestamp;
        parent2.breedCount++;
        parent2.lastBreedTime = block.timestamp;

        // Mint child seed
        uint256 childId = _nextTokenId++;
        _safeMint(msg.sender, childId);

        // Generate hybrid traits
        uint8 newGeneration = parent1.generation > parent2.generation
            ? parent1.generation + 1
            : parent2.generation + 1;

        SeedTraits memory childTraits = _generateTraits(
            childId,
            parent1Id,
            parent2Id,
            newGeneration
        );
        seedTraits[childId] = childTraits;

        emit SeedBred(parent1Id, parent2Id, childId, newGeneration);

        return childId;
    }

    /**
     * @dev Generate traits for a new seed (internal)
     * @param tokenId Token ID
     * @param parent1 Parent 1 ID (0 if gen 0)
     * @param parent2 Parent 2 ID (0 if gen 0)
     * @param generation Generation number
     */
    function _generateTraits(
        uint256 tokenId,
        uint256 parent1,
        uint256 parent2,
        uint8 generation
    ) internal view returns (SeedTraits memory) {
        // Use blockhash for pseudo-randomness (not secure for high-value, but acceptable for game)
        // In production, use Chainlink VRF for true randomness
        uint256 randomSeed = uint256(
            keccak256(
                abi.encodePacked(
                    block.timestamp,
                    block.prevrandao,
                    tokenId,
                    msg.sender
                )
            )
        );

        PlantType plantType;
        Rarity rarity;
        uint16 growthSpeed;
        uint16 yieldMultiplier;
        uint16 resistanceLevel;

        if (generation == 0) {
            // Original seed - random traits
            plantType = PlantType(randomSeed % 8);
            rarity = _determineRarity((randomSeed >> 8) % 100);
            growthSpeed = uint16(50 + (randomSeed >> 16) % 51); // 50-100
            yieldMultiplier = uint16(80 + (randomSeed >> 32) % 121); // 80-200
            resistanceLevel = uint16(40 + (randomSeed >> 48) % 61); // 40-100
        } else {
            // Bred seed - inherit and mutate traits
            SeedTraits memory p1 = seedTraits[parent1];
            SeedTraits memory p2 = seedTraits[parent2];

            // 50% chance to inherit from each parent
            plantType = (randomSeed % 2 == 0) ? p1.plantType : p2.plantType;

            // Rarity can be better or same as parents
            Rarity maxParentRarity = p1.rarity > p2.rarity
                ? p1.rarity
                : p2.rarity;
            uint8 rarityRoll = uint8((randomSeed >> 8) % 100);
            if (rarityRoll < 5 && maxParentRarity < Rarity.Legendary) {
                rarity = Rarity(uint8(maxParentRarity) + 1);
            } else {
                rarity = maxParentRarity;
            }

            // Average parent traits with slight mutation
            growthSpeed = _mutateTraitAverage(
                p1.growthSpeed,
                p2.growthSpeed,
                (randomSeed >> 16) % 100,
                10
            );
            yieldMultiplier = _mutateTraitAverage(
                p1.yieldMultiplier,
                p2.yieldMultiplier,
                (randomSeed >> 32) % 100,
                15
            );
            resistanceLevel = _mutateTraitAverage(
                p1.resistanceLevel,
                p2.resistanceLevel,
                (randomSeed >> 48) % 100,
                10
            );
        }

        return
            SeedTraits({
                plantType: plantType,
                rarity: rarity,
                growthSpeed: growthSpeed,
                yieldMultiplier: yieldMultiplier,
                resistanceLevel: resistanceLevel,
                generation: generation,
                breedCount: 0,
                lastBreedTime: 0,
                parentId1: parent1,
                parentId2: parent2
            });
    }

    /**
     * @dev Determine rarity based on random roll
     */
    function _determineRarity(uint256 roll) internal pure returns (Rarity) {
        if (roll < 1) return Rarity.Legendary; // 1%
        if (roll < 6) return Rarity.Epic; // 5%
        if (roll < 21) return Rarity.Rare; // 15%
        if (roll < 51) return Rarity.Uncommon; // 30%
        return Rarity.Common; // 49%
    }

    /**
     * @dev Mutate trait by averaging parents and adding random variation
     */
    function _mutateTraitAverage(
        uint16 trait1,
        uint16 trait2,
        uint256 randomness,
        uint16 mutationRange
    ) internal pure returns (uint16) {
        uint16 average = (trait1 + trait2) / 2;
        int16 mutation = int16(uint16(randomness % (mutationRange * 2 + 1))) -
            int16(mutationRange);
        int16 result = int16(average) + mutation;

        if (result < 1) return 1;
        if (result > 200) return 200;
        return uint16(result);
    }

    /**
     * @dev Get seed traits
     */
    function getTraits(uint256 tokenId)
        external
        view
        returns (SeedTraits memory)
    {
        require(ownerOf(tokenId) != address(0), "Token does not exist");
        return seedTraits[tokenId];
    }

    /**
     * @dev Set mint price
     */
    function setMintPrice(uint256 newPrice) external onlyOwner {
        mintPrice = newPrice;
        emit MintPriceUpdated(newPrice);
    }

    /**
     * @dev Set breeding fee
     */
    function setBreedingFee(uint256 newFee) external onlyOwner {
        breedingFee = newFee;
        emit BreedingFeeUpdated(newFee);
    }

    /**
     * @dev Set base URI
     */
    function setBaseURI(string memory newBaseURI) external onlyOwner {
        _baseTokenURI = newBaseURI;
        emit BaseURIUpdated(newBaseURI);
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
     * @dev Withdraw contract balance
     */
    function withdraw() external onlyOwner {
        uint256 balance = address(this).balance;
        require(balance > 0, "No balance to withdraw");
        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    /**
     * @dev Override base URI
     */
    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    /**
     * @dev Override tokenURI to return metadata URI
     */
    function tokenURI(uint256 tokenId)
        public
        view
        override(ERC721, ERC721URIStorage)
        returns (string memory)
    {
        return super.tokenURI(tokenId);
    }

    /**
     * @dev Override supportsInterface for ERC2981
     */
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage, ERC2981)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
