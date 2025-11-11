# Space Farmers - Tokenomics & Economic Model

## Overview

Space Farmers implements a sustainable Play-to-Earn (P2E) economy built on the Polygon blockchain, featuring the $FARM utility token and dual NFT collections (Seeds and Planets).

## $FARM Token

### Token Specifications

- **Name**: Space Farmers Token
- **Symbol**: FARM
- **Standard**: ERC-20
- **Total Supply**: 1,000,000,000 FARM (1 billion)
- **Network**: Polygon (MATIC)
- **Decimal**: 18

### Token Distribution

| Allocation | Amount | Percentage | Vesting Schedule |
|------------|--------|------------|------------------|
| Farming Rewards | 400,000,000 | 40% | 5 years linear emission |
| Team & Advisors | 200,000,000 | 20% | 2 years lock + 2 years vesting |
| Ecosystem & Partnerships | 150,000,000 | 15% | Strategic release |
| Public Sale | 150,000,000 | 15% | Immediate liquidity |
| Liquidity Pools | 100,000,000 | 10% | DEX liquidity |

### Vesting Details

**Team Allocation (200M FARM)**
- **Lock Period**: 730 days (2 years) from launch
- **Vesting**: Linear over 730 days (2 years) after lock
- **Cliff**: 2 years
- **Purpose**: Align team incentives with long-term success

**Farming Rewards (400M FARM)**
- **Year 1**: 120M FARM (33 tokens/minute)
- **Year 2**: 100M FARM (27 tokens/minute)
- **Year 3**: 80M FARM (22 tokens/minute)
- **Year 4**: 60M FARM (16 tokens/minute)
- **Year 5**: 40M FARM (11 tokens/minute)
- **Emission Model**: Decreasing rewards encourage early adoption

## NFT Collections

### 1. Seed NFTs (ERC-721)

**Specifications:**
- Max Supply: 100,000 seeds
- Mint Price: 0.01 MATIC (~$0.01)
- Royalty: 5% on secondary sales

**Rarity Distribution:**
- Common: 49%
- Uncommon: 30%
- Rare: 15%
- Epic: 5%
- Legendary: 1%

**Traits System:**
- Plant Type: 8 varieties (CosmicCorn, StellarStrawberry, etc.)
- Growth Speed: 50-100 (affects time to harvest)
- Yield Multiplier: 80-200% (affects FARM rewards)
- Resistance Level: 40-100 (defense in alien battles)
- Generation: 0 (original) to 10+ (bred)

**Breeding Mechanics:**
- Fee: 0.005 MATIC per breeding
- Cooldown: 7 days between breedings
- Max Breeds: 5 per seed
- Trait Inheritance: Average parent traits + mutation
- Rarity Upgrade: 5% chance to increase rarity

### 2. Planet NFTs (ERC-721)

**Specifications:**
- Max Supply: 50,000 planets
- Mint Price: 0.02 MATIC (~$0.02)
- Royalty: 5% on secondary sales

**Planet Types (8 types):**
1. Desert - High sun, special heat-resistant crops
2. Ocean - Water-based farming
3. Forest - Shade-loving plants
4. Ice - Cold-resistant varieties
5. Volcanic - Rare high-yield crops
6. Garden - Balanced, all-purpose
7. Crystal - Magical bonuses
8. Toxic - Dangerous but rewarding

**Size Distribution:**
- Small (1-3 plots): 50%
- Medium (4-6 plots): 30%
- Large (7-10 plots): 15%
- Massive (11-15 plots): 5%

**Upgrade System:**
- 5 upgrade levels
- Cost: 0.01 MATIC × level
- Benefits: +10% yield, +5% growth speed per level

## Game Economy

### Earning Mechanisms

**1. Active Farming (Primary)**
- Plant seeds on planets
- Wait for growth (1-7 days based on traits)
- Harvest for FARM tokens
- Base Reward: 100 FARM per harvest
- Modified by: Seed traits × Planet bonuses × Rarity

**Example Harvest Calculation:**
```
Base Reward: 100 FARM
Seed Yield Multiplier: 150%
Planet Yield Bonus: 120%
Rarity Bonus (Epic): 150%

Final Reward = 100 × 1.5 × 1.2 × 1.5 = 270 FARM
```

**2. Passive Staking**
- Stake Planet NFTs
- Earn: 10 FARM per day per planet
- No lock period - unstake anytime
- Upgrades may increase staking rewards

**3. Alien Battles (Bonus)**
- 10% chance on harvest
- Defend with Seed's resistance level
- Win: +50 FARM bonus
- Lose: -50% harvest penalty

**4. Breeding Revenue**
- Breed rare seeds
- Sell on marketplace
- Higher generation = higher value
- Legendary breeds = premium pricing

### Spending Mechanisms (Token Sinks)

**1. Breeding Fees**
- 0.005 MATIC per breed (in MATIC, not FARM)
- Potentially add FARM cost in future

**2. Planet Upgrades**
- 0.01-0.05 MATIC per upgrade
- Could add FARM burning requirement

**3. Marketplace Fees**
- 2.5% trading fee (50% to treasury, 50% buyback & burn)

**4. Future Mechanics (Roadmap)**
- Fertilizers (consumables using FARM)
- Speed-ups (burn FARM to accelerate growth)
- Special events (entry fees in FARM)
- Guild wars (staking FARM for territory)

## Revenue Model (Year 1 Projection)

### Revenue Streams

| Source | Units | Price | Revenue (USD) |
|--------|-------|-------|---------------|
| Seed Mints | 50,000 | $0.01 | $500 |
| Planet Mints | 25,000 | $0.02 | $500 |
| Breeding Fees | 100,000 | $0.005 | $500 |
| Marketplace Fees (2.5%) | $20,000 volume | 2.5% | $500 |
| NFT Royalties (5%) | $10,000 | 5% | $500 |
| **TOTAL** | | | **$2,500** |

**Note**: Above assumes low MATIC prices. With market growth and 100k users:

### Optimistic Scenario (100k Users)

| Source | Revenue (USD) |
|--------|---------------|
| NFT Mints | $500,000 |
| Breeding | $150,000 |
| Marketplace | $250,000 |
| Royalties | $100,000 |
| **TOTAL** | **$1,000,000** |

## Economic Sustainability

### Inflation Control

**Emission Reduction**
- Year 1: High emissions to bootstrap economy
- Year 5: 66% reduction in emissions
- Long-term: Sustainable equilibrium

**Token Burns**
- Marketplace fees: 50% burned
- Future fertilizer purchases: 100% burned
- Upgrade failures: Tokens burned

### Anti-Whale Measures

- Max 50 seed mints per wallet
- Max 10 planet mints per wallet
- Use multiple wallets allowed (permissionless)

### Sybil Resistance

- Transaction costs (Polygon gas fees)
- Time-locked rewards (can't instant harvest)
- Breeding cooldowns

## Token Utility

### Primary Uses

1. **Rewards Currency**: Earned from farming
2. **Governance** (Future): Vote on game parameters
3. **Staking**: Lock FARM for boosted rewards
4. **Consumables**: Purchase in-game items
5. **Trading**: Primary trading pair on DEX

### Secondary Uses

6. **Guild Entry**: Pay FARM to join guilds
7. **Tournaments**: Entry fees for competitions
8. **NFT Upgrades**: Burn FARM for trait rerolls
9. **Land Expansion**: Buy additional plot slots

## Market Analysis

### Comparable Projects

| Project | Market Cap | Monthly Active Users | Revenue Model |
|---------|-----------|---------------------|---------------|
| Axie Infinity | $1.2B (peak) | 2.7M (peak) | NFT sales, breeding |
| The Sandbox | $850M | 500k | Land sales, marketplace |
| Decentraland | $600M | 300k | Land sales, events |
| **Space Farmers** | $500k (target) | 100k (target) | NFT sales, fees |

### Growth Strategy

**Phase 1: Launch (Months 1-3)**
- 10,000 users
- $100k revenue
- Focus: Community building

**Phase 2: Expansion (Months 4-6)**
- 50,000 users
- $500k revenue
- Add: Guild system, tournaments

**Phase 3: Maturity (Months 7-12)**
- 100,000 users
- $1M revenue
- Add: Land expansion, advanced breeding

## Risk Mitigation

### Economic Risks

**1. Token Dumping**
- Mitigation: Vesting schedules, emission reduction

**2. Bot Farming**
- Mitigation: Captcha, pattern detection, account limits

**3. Market Crash**
- Mitigation: Multi-chain expansion, fiat on-ramps

**4. Hyperinflation**
- Mitigation: Token burns, dynamic emission rates

### Technical Risks

**1. Smart Contract Exploit**
- Mitigation: Audits (Certik, OpenZeppelin), bug bounty

**2. Polygon Network Issues**
- Mitigation: Multi-chain strategy (Ethereum L2s)

**3. Front-running**
- Mitigation: Commit-reveal schemes, private mempools

## Long-term Vision

### Decentralization Roadmap

**Year 1**: Core team governance
**Year 2**: DAO formation, gradual transition
**Year 3**: Full community governance

### Cross-chain Expansion

- **Q3 2024**: Polygon zkEVM
- **Q4 2024**: Arbitrum
- **Q1 2025**: Optimism
- **Q2 2025**: Ethereum L1 (high-value NFTs)

### Metaverse Integration

- Partnership with The Sandbox / Decentraland
- 3D planet exploration
- VR farming experiences

## Conclusion

Space Farmers implements a carefully balanced tokenomics model designed for long-term sustainability. By combining:

- **Decreasing emission schedule** (controls inflation)
- **Multiple token sinks** (removes supply)
- **Engaging gameplay** (drives demand)
- **Low entry cost** (Polygon's cheap gas)

We aim to create a thriving P2E ecosystem that rewards players while maintaining economic health over a 5+ year horizon.

---

**Disclaimer**: Cryptocurrency investments carry risk. Token prices may fluctuate. Play responsibly.
