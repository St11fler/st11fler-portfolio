// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Capped.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title FarmToken
 * @dev ERC-20 token for Space Farmers game economy
 * @notice $FARM token with capped supply and controlled minting
 *
 * Tokenomics:
 * - Total Supply: 1,000,000,000 FARM (1 billion)
 * - 40% (400M) - Farming rewards (vested over 5 years)
 * - 20% (200M) - Team (locked 2 years, then vested 2 years)
 * - 15% (150M) - Ecosystem & partnerships
 * - 15% (150M) - Public sale
 * - 10% (100M) - Liquidity pools
 */
contract FarmToken is ERC20, ERC20Burnable, ERC20Capped, Ownable, Pausable {
    // Minting roles
    mapping(address => bool) public minters;

    // Vesting schedules
    struct VestingSchedule {
        uint256 totalAmount;
        uint256 releasedAmount;
        uint256 startTime;
        uint256 duration;
        uint256 cliffDuration;
    }

    mapping(address => VestingSchedule) public vestingSchedules;

    // Events
    event MinterAdded(address indexed account);
    event MinterRemoved(address indexed account);
    event TokensMinted(address indexed to, uint256 amount);
    event TokensBurned(address indexed from, uint256 amount);
    event VestingScheduleCreated(
        address indexed beneficiary,
        uint256 amount,
        uint256 startTime,
        uint256 duration
    );
    event TokensReleased(address indexed beneficiary, uint256 amount);

    // Constants
    uint256 public constant MAX_SUPPLY = 1_000_000_000 * 10**18; // 1 billion tokens
    uint256 public constant TEAM_ALLOCATION = 200_000_000 * 10**18; // 20%
    uint256 public constant REWARDS_ALLOCATION = 400_000_000 * 10**18; // 40%
    uint256 public constant ECOSYSTEM_ALLOCATION = 150_000_000 * 10**18; // 15%
    uint256 public constant PUBLIC_SALE_ALLOCATION = 150_000_000 * 10**18; // 15%
    uint256 public constant LIQUIDITY_ALLOCATION = 100_000_000 * 10**18; // 10%

    uint256 public teamLockPeriod = 730 days; // 2 years lock
    uint256 public teamVestingDuration = 730 days; // 2 years vesting after lock

    /**
     * @dev Constructor mints initial supply to deployer
     * @param initialOwner Address of the contract owner
     */
    constructor(address initialOwner)
        ERC20("Space Farmers Token", "FARM")
        ERC20Capped(MAX_SUPPLY)
        Ownable(initialOwner)
    {
        // Mint initial allocations to owner for distribution
        // Owner will set up vesting and distribute accordingly
        _mint(initialOwner, PUBLIC_SALE_ALLOCATION + LIQUIDITY_ALLOCATION);
    }

    /**
     * @dev Modifier to check if caller is a minter
     */
    modifier onlyMinter() {
        require(minters[msg.sender] || msg.sender == owner(), "Not a minter");
        _;
    }

    /**
     * @dev Add a new minter (typically GameLogic contract)
     * @param account Address to grant minter role
     */
    function addMinter(address account) external onlyOwner {
        require(account != address(0), "Invalid address");
        require(!minters[account], "Already a minter");
        minters[account] = true;
        emit MinterAdded(account);
    }

    /**
     * @dev Remove a minter
     * @param account Address to revoke minter role
     */
    function removeMinter(address account) external onlyOwner {
        require(minters[account], "Not a minter");
        minters[account] = false;
        emit MinterRemoved(account);
    }

    /**
     * @dev Mint tokens for game rewards (only by authorized minters)
     * @param to Recipient address
     * @param amount Amount to mint
     */
    function mint(address to, uint256 amount) external onlyMinter whenNotPaused {
        require(to != address(0), "Invalid address");
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }

    /**
     * @dev Create vesting schedule for team/advisors
     * @param beneficiary Address of the beneficiary
     * @param amount Total amount to vest
     * @param startTime Vesting start time
     * @param duration Vesting duration
     * @param cliffDuration Cliff period
     */
    function createVestingSchedule(
        address beneficiary,
        uint256 amount,
        uint256 startTime,
        uint256 duration,
        uint256 cliffDuration
    ) external onlyOwner {
        require(beneficiary != address(0), "Invalid beneficiary");
        require(amount > 0, "Amount must be > 0");
        require(duration > 0, "Duration must be > 0");
        require(vestingSchedules[beneficiary].totalAmount == 0, "Schedule exists");

        vestingSchedules[beneficiary] = VestingSchedule({
            totalAmount: amount,
            releasedAmount: 0,
            startTime: startTime,
            duration: duration,
            cliffDuration: cliffDuration
        });

        // Mint tokens to this contract for vesting
        _mint(address(this), amount);

        emit VestingScheduleCreated(beneficiary, amount, startTime, duration);
    }

    /**
     * @dev Calculate vested amount for a beneficiary
     * @param beneficiary Address to check
     * @return Vested amount available to release
     */
    function getVestedAmount(address beneficiary) public view returns (uint256) {
        VestingSchedule memory schedule = vestingSchedules[beneficiary];

        if (schedule.totalAmount == 0) {
            return 0;
        }

        if (block.timestamp < schedule.startTime + schedule.cliffDuration) {
            return 0;
        }

        if (block.timestamp >= schedule.startTime + schedule.duration) {
            return schedule.totalAmount;
        }

        uint256 timeFromStart = block.timestamp - schedule.startTime;
        uint256 vestedAmount = (schedule.totalAmount * timeFromStart) / schedule.duration;

        return vestedAmount;
    }

    /**
     * @dev Release vested tokens to beneficiary
     */
    function releaseVestedTokens() external {
        VestingSchedule storage schedule = vestingSchedules[msg.sender];
        require(schedule.totalAmount > 0, "No vesting schedule");

        uint256 vested = getVestedAmount(msg.sender);
        uint256 releasable = vested - schedule.releasedAmount;

        require(releasable > 0, "No tokens to release");

        schedule.releasedAmount += releasable;
        _transfer(address(this), msg.sender, releasable);

        emit TokensReleased(msg.sender, releasable);
    }

    /**
     * @dev Pause token transfers (emergency only)
     */
    function pause() external onlyOwner {
        _pause();
    }

    /**
     * @dev Unpause token transfers
     */
    function unpause() external onlyOwner {
        _unpause();
    }

    /**
     * @dev Override to add pause functionality
     */
    function _update(address from, address to, uint256 value)
        internal
        virtual
        override(ERC20, ERC20Capped)
        whenNotPaused
    {
        super._update(from, to, value);
    }

    /**
     * @dev Burn tokens (reduce supply)
     * @param amount Amount to burn
     */
    function burn(uint256 amount) public virtual override {
        super.burn(amount);
        emit TokensBurned(msg.sender, amount);
    }
}
