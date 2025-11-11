using System;
using System.Collections;
using System.Numerics;
using UnityEngine;
using Nethereum.Web3;
using Nethereum.Web3.Accounts;
using Nethereum.Contracts;
using Nethereum.Hex.HexTypes;
using System.Threading.Tasks;

/// <summary>
/// Web3Manager handles all blockchain interactions for Space Farmers
/// Connects to Polygon network and manages contract calls
/// </summary>
public class Web3Manager : MonoBehaviour
{
    public static Web3Manager Instance { get; private set; }

    [Header("Network Configuration")]
    [SerializeField] private string rpcUrl = "https://polygon-rpc.com";
    [SerializeField] private int chainId = 137; // Polygon mainnet

    [Header("Contract Addresses")]
    [SerializeField] private string farmTokenAddress;
    [SerializeField] private string seedNFTAddress;
    [SerializeField] private string planetLandAddress;
    [SerializeField] private string gameLogicAddress;

    private Web3 web3;
    private Account account;
    private string userAddress;

    // Contract ABIs (simplified for key functions)
    private const string SEED_NFT_ABI = @"[
        {""inputs"":[],""name"":""mint"",""outputs"":[],""stateMutability"":""payable"",""type"":""function""},
        {""inputs"":[{""internalType"":""uint256"",""name"":""tokenId"",""type"":""uint256""}],""name"":""getTraits"",""outputs"":[{""components"":[{""internalType"":""enum SeedNFT.PlantType"",""name"":""plantType"",""type"":""uint8""},{""internalType"":""enum SeedNFT.Rarity"",""name"":""rarity"",""type"":""uint8""},{""internalType"":""uint16"",""name"":""growthSpeed"",""type"":""uint16""},{""internalType"":""uint16"",""name"":""yieldMultiplier"",""type"":""uint16""},{""internalType"":""uint16"",""name"":""resistanceLevel"",""type"":""uint16""},{""internalType"":""uint8"",""name"":""generation"",""type"":""uint8""},{""internalType"":""uint256"",""name"":""breedCount"",""type"":""uint256""},{""internalType"":""uint256"",""name"":""lastBreedTime"",""type"":""uint256""},{""internalType"":""uint256"",""name"":""parentId1"",""type"":""uint256""},{""internalType"":""uint256"",""name"":""parentId2"",""type"":""uint256""}],""internalType"":""struct SeedNFT.SeedTraits"",""name"":"""",""type"":""tuple""}],""stateMutability"":""view"",""type"":""function""},
        {""inputs"":[{""internalType"":""uint256"",""name"":""parent1Id"",""type"":""uint256""},{""internalType"":""uint256"",""name"":""parent2Id"",""type"":""uint256""}],""name"":""breedSeeds"",""outputs"":[{""internalType"":""uint256"",""name"":"""",""type"":""uint256""}],""stateMutability"":""payable"",""type"":""function""}
    ]";

    private const string GAME_LOGIC_ABI = @"[
        {""inputs"":[{""internalType"":""uint256"",""name"":""seedId"",""type"":""uint256""},{""internalType"":""uint256"",""name"":""planetId"",""type"":""uint256""},{""internalType"":""uint8"",""name"":""plotIndex"",""type"":""uint8""}],""name"":""plantCrop"",""outputs"":[],""stateMutability"":""nonpayable"",""type"":""function""},
        {""inputs"":[{""internalType"":""uint256"",""name"":""cropId"",""type"":""uint256""}],""name"":""harvestCrop"",""outputs"":[],""stateMutability"":""nonpayable"",""type"":""function""},
        {""inputs"":[{""internalType"":""uint256"",""name"":""cropId"",""type"":""uint256""}],""name"":""isCropReady"",""outputs"":[{""internalType"":""bool"",""name"":"""",""type"":""bool""}],""stateMutability"":""view"",""type"":""function""},
        {""inputs"":[{""internalType"":""uint256"",""name"":""cropId"",""type"":""uint256""}],""name"":""getTimeUntilHarvest"",""outputs"":[{""internalType"":""uint256"",""name"":"""",""type"":""uint256""}],""stateMutability"":""view"",""type"":""function""}
    ]";

    void Awake()
    {
        if (Instance == null)
        {
            Instance = this;
            DontDestroyOnLoad(gameObject);
        }
        else
        {
            Destroy(gameObject);
        }
    }

    void Start()
    {
        InitializeWeb3();
    }

    /// <summary>
    /// Initialize Web3 connection
    /// </summary>
    private void InitializeWeb3()
    {
        try
        {
            web3 = new Web3(rpcUrl);
            Debug.Log($"Web3 initialized - Connected to {rpcUrl}");
        }
        catch (Exception e)
        {
            Debug.LogError($"Failed to initialize Web3: {e.Message}");
        }
    }

    /// <summary>
    /// Connect wallet using MetaMask or WalletConnect
    /// </summary>
    public async Task<bool> ConnectWallet()
    {
        try
        {
            // In WebGL build, use Web3.js integration via jslib
            #if UNITY_WEBGL && !UNITY_EDITOR
                userAddress = await Web3GL.ConnectWallet();
            #else
                // For testing in editor, use a test account
                string privateKey = "YOUR_TEST_PRIVATE_KEY";
                account = new Account(privateKey, chainId);
                web3 = new Web3(account, rpcUrl);
                userAddress = account.Address;
            #endif

            Debug.Log($"Wallet connected: {userAddress}");
            return true;
        }
        catch (Exception e)
        {
            Debug.LogError($"Wallet connection failed: {e.Message}");
            return false;
        }
    }

    /// <summary>
    /// Mint a new seed NFT
    /// </summary>
    public async Task<bool> MintSeed()
    {
        try
        {
            var contract = web3.Eth.GetContract(SEED_NFT_ABI, seedNFTAddress);
            var mintFunction = contract.GetFunction("mint");

            // 0.01 MATIC mint price
            var mintPrice = Web3.Convert.ToWei(0.01m);

            var receipt = await mintFunction.SendTransactionAndWaitForReceiptAsync(
                userAddress,
                new HexBigInteger(300000), // Gas limit
                new HexBigInteger(mintPrice),
                null
            );

            Debug.Log($"Seed minted! TX: {receipt.TransactionHash}");
            return receipt.Status.Value == 1;
        }
        catch (Exception e)
        {
            Debug.LogError($"Mint failed: {e.Message}");
            return false;
        }
    }

    /// <summary>
    /// Plant a crop on a planet
    /// </summary>
    public async Task<bool> PlantCrop(int seedId, int planetId, int plotIndex)
    {
        try
        {
            var contract = web3.Eth.GetContract(GAME_LOGIC_ABI, gameLogicAddress);
            var plantFunction = contract.GetFunction("plantCrop");

            var receipt = await plantFunction.SendTransactionAndWaitForReceiptAsync(
                userAddress,
                new HexBigInteger(200000),
                null,
                null,
                seedId,
                planetId,
                plotIndex
            );

            Debug.Log($"Crop planted! TX: {receipt.TransactionHash}");
            return receipt.Status.Value == 1;
        }
        catch (Exception e)
        {
            Debug.LogError($"Plant failed: {e.Message}");
            return false;
        }
    }

    /// <summary>
    /// Harvest a mature crop
    /// </summary>
    public async Task<bool> HarvestCrop(int cropId)
    {
        try
        {
            var contract = web3.Eth.GetContract(GAME_LOGIC_ABI, gameLogicAddress);
            var harvestFunction = contract.GetFunction("harvestCrop");

            var receipt = await harvestFunction.SendTransactionAndWaitForReceiptAsync(
                userAddress,
                new HexBigInteger(200000),
                null,
                null,
                cropId
            );

            Debug.Log($"Crop harvested! TX: {receipt.TransactionHash}");
            return receipt.Status.Value == 1;
        }
        catch (Exception e)
        {
            Debug.LogError($"Harvest failed: {e.Message}");
            return false;
        }
    }

    /// <summary>
    /// Check if crop is ready to harvest
    /// </summary>
    public async Task<bool> IsCropReady(int cropId)
    {
        try
        {
            var contract = web3.Eth.GetContract(GAME_LOGIC_ABI, gameLogicAddress);
            var readyFunction = contract.GetFunction("isCropReady");

            var isReady = await readyFunction.CallAsync<bool>(cropId);
            return isReady;
        }
        catch (Exception e)
        {
            Debug.LogError($"Check failed: {e.Message}");
            return false;
        }
    }

    /// <summary>
    /// Get time remaining until harvest
    /// </summary>
    public async Task<BigInteger> GetTimeUntilHarvest(int cropId)
    {
        try
        {
            var contract = web3.Eth.GetContract(GAME_LOGIC_ABI, gameLogicAddress);
            var timeFunction = contract.GetFunction("getTimeUntilHarvest");

            var timeRemaining = await timeFunction.CallAsync<BigInteger>(cropId);
            return timeRemaining;
        }
        catch (Exception e)
        {
            Debug.LogError($"Time check failed: {e.Message}");
            return BigInteger.Zero;
        }
    }

    public string GetUserAddress() => userAddress;
    public bool IsConnected() => !string.IsNullOrEmpty(userAddress);
}
