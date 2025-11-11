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
 * @title PlanetLand
 * @dev ERC-721 NFTs representing farm plots on different planets
 * @notice Each planet has unique attributes affecting farming yields
 */
contract PlanetLand is
    ERC721,
    ERC721URIStorage,
    ERC721Burnable,
    ERC2981,
    Ownable,
    Pausable,
    ReentrancyGuard
{
    uint256 private _nextTokenId;

    // Planet configuration
    uint256 public mintPrice = 0.02 ether; // ~$0.02 on Polygon
    uint256 public maxSupply = 50000;
    uint256 public maxMintsPerAddress = 10;

    string private _baseTokenURI;

    // Planet types
    enum PlanetType {
        Desert, // Low water, high sun
        Ocean, // High water, moderate sun
        Forest, // Moderate water, low sun
        Ice, // Low temp, special crops
        Volcanic, // High temp, rare crops
        Garden, // Balanced, all-purpose
        Crystal, // Magical properties
        Toxic // Dangerous but high yield
    }

    enum PlanetSize {
        Small, // 1-3 plots
        Medium, // 4-6 plots
        Large, // 7-10 plots
        Massive // 11-15 plots
    }

    struct PlanetAttributes {
        PlanetType planetType;
        PlanetSize size;
        uint8 plotCount; // Number of farming plots
        uint16 yieldBonus; // 100 = normal, 150 = 1.5x yield
        uint16 growthBonus; // 100 = normal, 120 = 20% faster
        uint8 specialBonus; // Unique per planet type
        uint256 lastUpgradeTime;
        uint8 upgradeLevel; // 0-5, increases bonuses
    }

    // Staking for passive rewards
    struct StakeInfo {
        uint256 stakedAt;
        uint256 lastClaimTime;
        bool isStaked;
    }

    mapping(uint256 => PlanetAttributes) public planetAttributes;
    mapping(uint256 => StakeInfo) public stakedPlanets;
    mapping(address => uint256) public mintedCount;
    mapping(address => uint256[]) public ownerPlanets;

    // Staking rewards
    uint256 public dailyRewardPerPlanet = 10 * 10**18; // 10 FARM per day
    address public farmTokenAddress;

    // Events
    event PlanetMinted(
        address indexed to,
        uint256 indexed tokenId,
        PlanetType planetType,
        PlanetSize size
    );
    event PlanetStaked(address indexed owner, uint256 indexed tokenId);
    event PlanetUnstaked(address indexed owner, uint256 indexed tokenId);
    event RewardsClaimed(
        address indexed owner,
        uint256 indexed tokenId,
        uint256 amount
    );
    event PlanetUpgraded(
        uint256 indexed tokenId,
        uint8 newLevel,
        uint16 newYieldBonus,
        uint16 newGrowthBonus
    );

    /**
     * @dev Constructor
     */
    constructor(address initialOwner, string memory baseURI)
        ERC721("Space Farmers Planet", "PLANET")
        Ownable(initialOwner)
    {
        _baseTokenURI = baseURI;
        _setDefaultRoyalty(initialOwner, 500); // 5% royalty
    }

    /**
     * @dev Set FARM token address for rewards
     */
    function setFarmTokenAddress(address tokenAddress) external onlyOwner {
        require(tokenAddress != address(0), "Invalid address");
        farmTokenAddress = tokenAddress;
    }

    /**
     * @dev Mint a new planet NFT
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

        // Generate random attributes
        PlanetAttributes memory attrs = _generateAttributes(tokenId);
        planetAttributes[tokenId] = attrs;

        // Track owner's planets
        ownerPlanets[msg.sender].push(tokenId);

        emit PlanetMinted(msg.sender, tokenId, attrs.planetType, attrs.size);
    }

    /**
     * @dev Generate planet attributes
     */
    function _generateAttributes(uint256 tokenId)
        internal
        view
        returns (PlanetAttributes memory)
    {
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

        PlanetType planetType = PlanetType(randomSeed % 8);
        PlanetSize size = _determinePlanetSize((randomSeed >> 8) % 100);

        uint8 plotCount;
        if (size == PlanetSize.Small) plotCount = uint8(1 + (randomSeed >> 16) % 3);
        else if (size == PlanetSize.Medium)
            plotCount = uint8(4 + (randomSeed >> 16) % 3);
        else if (size == PlanetSize.Large)
            plotCount = uint8(7 + (randomSeed >> 16) % 4);
        else plotCount = uint8(11 + (randomSeed >> 16) % 5);

        // Base bonuses depend on planet type
        uint16 yieldBonus = _getBaseYieldBonus(planetType, randomSeed);
        uint16 growthBonus = _getBaseGrowthBonus(planetType, randomSeed);
        uint8 specialBonus = uint8((randomSeed >> 24) % 20) + 10; // 10-30

        return
            PlanetAttributes({
                planetType: planetType,
                size: size,
                plotCount: plotCount,
                yieldBonus: yieldBonus,
                growthBonus: growthBonus,
                specialBonus: specialBonus,
                lastUpgradeTime: 0,
                upgradeLevel: 0
            });
    }

    /**
     * @dev Determine planet size rarity
     */
    function _determinePlanetSize(uint256 roll)
        internal
        pure
        returns (PlanetSize)
    {
        if (roll < 5) return PlanetSize.Massive; // 5%
        if (roll < 20) return PlanetSize.Large; // 15%
        if (roll < 50) return PlanetSize.Medium; // 30%
        return PlanetSize.Small; // 50%
    }

    /**
     * @dev Get base yield bonus for planet type
     */
    function _getBaseYieldBonus(PlanetType planetType, uint256 randomSeed)
        internal
        pure
        returns (uint16)
    {
        uint16 base = 100;
        if (planetType == PlanetType.Garden) base = 110;
        else if (planetType == PlanetType.Toxic) base = 130;
        else if (planetType == PlanetType.Crystal) base = 120;
        else if (planetType == PlanetType.Volcanic) base = 115;

        // Add random variation
        return base + uint16((randomSeed >> 32) % 21); // +0 to +20
    }

    /**
     * @dev Get base growth bonus for planet type
     */
    function _getBaseGrowthBonus(PlanetType planetType, uint256 randomSeed)
        internal
        pure
        returns (uint16)
    {
        uint16 base = 100;
        if (planetType == PlanetType.Garden) base = 105;
        else if (planetType == PlanetType.Forest) base = 110;
        else if (planetType == PlanetType.Ocean) base = 108;

        return base + uint16((randomSeed >> 48) % 11); // +0 to +10
    }

    /**
     * @dev Stake planet for passive rewards
     */
    function stakePlanet(uint256 tokenId) external nonReentrant {
        require(ownerOf(tokenId) == msg.sender, "Not planet owner");
        require(!stakedPlanets[tokenId].isStaked, "Already staked");

        stakedPlanets[tokenId] = StakeInfo({
            stakedAt: block.timestamp,
            lastClaimTime: block.timestamp,
            isStaked: true
        });

        emit PlanetStaked(msg.sender, tokenId);
    }

    /**
     * @dev Unstake planet
     */
    function unstakePlanet(uint256 tokenId) external nonReentrant {
        require(ownerOf(tokenId) == msg.sender, "Not planet owner");
        require(stakedPlanets[tokenId].isStaked, "Not staked");

        // Claim rewards before unstaking
        _claimRewards(tokenId);

        stakedPlanets[tokenId].isStaked = false;

        emit PlanetUnstaked(msg.sender, tokenId);
    }

    /**
     * @dev Claim staking rewards
     */
    function claimRewards(uint256 tokenId) external nonReentrant {
        require(ownerOf(tokenId) == msg.sender, "Not planet owner");
        require(stakedPlanets[tokenId].isStaked, "Not staked");
        _claimRewards(tokenId);
    }

    /**
     * @dev Internal claim rewards
     */
    function _claimRewards(uint256 tokenId) internal {
        StakeInfo storage stakeInfo = stakedPlanets[tokenId];
        uint256 timeStaked = block.timestamp - stakeInfo.lastClaimTime;
        uint256 rewards = (timeStaked * dailyRewardPerPlanet) / 1 days;

        if (rewards > 0) {
            stakeInfo.lastClaimTime = block.timestamp;

            // Mint FARM tokens as rewards (requires farmTokenAddress to be set)
            if (farmTokenAddress != address(0)) {
                // Call mint function on FARM token
                (bool success, ) = farmTokenAddress.call(
                    abi.encodeWithSignature(
                        "mint(address,uint256)",
                        msg.sender,
                        rewards
                    )
                );
                require(success, "Reward minting failed");
                emit RewardsClaimed(msg.sender, tokenId, rewards);
            }
        }
    }

    /**
     * @dev Calculate pending rewards for a planet
     */
    function getPendingRewards(uint256 tokenId)
        external
        view
        returns (uint256)
    {
        if (!stakedPlanets[tokenId].isStaked) return 0;

        StakeInfo memory stakeInfo = stakedPlanets[tokenId];
        uint256 timeStaked = block.timestamp - stakeInfo.lastClaimTime;
        return (timeStaked * dailyRewardPerPlanet) / 1 days;
    }

    /**
     * @dev Upgrade planet to increase bonuses
     */
    function upgradePlanet(uint256 tokenId) external payable nonReentrant {
        require(ownerOf(tokenId) == msg.sender, "Not planet owner");

        PlanetAttributes storage attrs = planetAttributes[tokenId];
        require(attrs.upgradeLevel < 5, "Max upgrade level reached");

        uint256 upgradeCost = (attrs.upgradeLevel + 1) * 0.01 ether;
        require(msg.value >= upgradeCost, "Insufficient upgrade fee");

        attrs.upgradeLevel++;
        attrs.yieldBonus += 10; // +10% yield per level
        attrs.growthBonus += 5; // +5% growth speed per level
        attrs.lastUpgradeTime = block.timestamp;

        emit PlanetUpgraded(
            tokenId,
            attrs.upgradeLevel,
            attrs.yieldBonus,
            attrs.growthBonus
        );
    }

    /**
     * @dev Get planet attributes
     */
    function getAttributes(uint256 tokenId)
        external
        view
        returns (PlanetAttributes memory)
    {
        require(ownerOf(tokenId) != address(0), "Token does not exist");
        return planetAttributes[tokenId];
    }

    /**
     * @dev Get all planets owned by an address
     */
    function getPlanetsByOwner(address owner)
        external
        view
        returns (uint256[] memory)
    {
        return ownerPlanets[owner];
    }

    /**
     * @dev Set mint price
     */
    function setMintPrice(uint256 newPrice) external onlyOwner {
        mintPrice = newPrice;
    }

    /**
     * @dev Set daily reward rate
     */
    function setDailyReward(uint256 newReward) external onlyOwner {
        dailyRewardPerPlanet = newReward;
    }

    /**
     * @dev Set base URI
     */
    function setBaseURI(string memory newBaseURI) external onlyOwner {
        _baseTokenURI = newBaseURI;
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
        require(balance > 0, "No balance");
        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "Withdrawal failed");
    }

    /**
     * @dev Base URI override
     */
    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    /**
     * @dev Override tokenURI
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
     * @dev Override supportsInterface
     */
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721URIStorage, ERC2981)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    /**
     * @dev Override _update to track ownership changes
     */
    function _update(address to, uint256 tokenId, address auth)
        internal
        override
        returns (address)
    {
        address from = super._update(to, tokenId, auth);

        // Update ownerPlanets tracking
        if (from != address(0) && from != to) {
            // Remove from old owner
            uint256[] storage fromPlanets = ownerPlanets[from];
            for (uint256 i = 0; i < fromPlanets.length; i++) {
                if (fromPlanets[i] == tokenId) {
                    fromPlanets[i] = fromPlanets[fromPlanets.length - 1];
                    fromPlanets.pop();
                    break;
                }
            }
        }

        if (to != address(0) && from != to) {
            // Add to new owner
            ownerPlanets[to].push(tokenId);
        }

        return from;
    }
}
