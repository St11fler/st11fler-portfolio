# Space Farmers - Unity Setup Guide

## Prerequisites

- Unity 2023.2 or later
- Visual Studio 2022 or Rider
- Node.js 18+ (for Web3 integration)
- MetaMask browser extension

## Project Structure

```
Assets/
├── Scenes/
│   ├── MainMenu.unity
│   ├── FarmView.unity
│   └── Marketplace.unity
├── Scripts/
│   ├── Web3Manager.cs
│   ├── PlantGrowth.cs
│   ├── GameManager.cs
│   ├── UIManager.cs
│   └── NFTDisplay.cs
├── Prefabs/
│   ├── Crops/
│   │   ├── CosmicCorn.prefab
│   │   ├── StellarStrawberry.prefab
│   │   └── ...
│   └── Planets/
│       ├── DesertPlanet.prefab
│       ├── OceanPlanet.prefab
│       └── ...
├── Materials/
├── Textures/
└── Plugins/
    └── Nethereum/
```

## Step 1: Install Required Packages

### 1.1 Unity Packages (Package Manager)

```
- TextMeshPro
- Universal RP (optional, for better graphics)
- Cinemachine (for camera control)
```

### 1.2 Nethereum for Unity

Download Nethereum Unity package:
```bash
# Via NuGet for Unity or download DLLs
# Place in Assets/Plugins/Nethereum/
```

Required DLLs:
- Nethereum.Web3.dll
- Nethereum.Contracts.dll
- Nethereum.ABI.dll
- Nethereum.Hex.dll
- Nethereum.RPC.dll
- Newtonsoft.Json.dll

## Step 2: Configure Web3Manager

1. Create empty GameObject named "Web3Manager"
2. Attach `Web3Manager.cs` script
3. Set in Inspector:
   - RPC URL: `https://polygon-rpc.com`
   - Chain ID: `137`
   - Contract addresses from deployment

## Step 3: Create Game Scenes

### MainMenu Scene
- Wallet connect button
- Play button (disabled until connected)
- Settings panel

### FarmView Scene
- 3D planet view with orbital camera
- Plot grid for planting
- Inventory panel showing owned seeds
- Harvest button for ready crops

### Marketplace Scene
- NFT grid displaying seeds and planets
- Buy/Sell interface
- Breeding panel

## Step 4: WebGL Build Configuration

### 4.1 Build Settings

```
Platform: WebGL
Compression Format: Brotli
Code Optimization: Smaller Build
```

### 4.2 Create Web3 Bridge (jslib)

Create `Assets/Plugins/WebGL/Web3Bridge.jslib`:

```javascript
mergeInto(LibraryManager.library, {
    ConnectWallet: async function() {
        if (typeof window.ethereum !== 'undefined') {
            const accounts = await window.ethereum.request({
                method: 'eth_requestAccounts'
            });
            return accounts[0];
        }
        throw new Error('MetaMask not found');
    },

    SendTransaction: async function(to, data, value) {
        const transactionParameters = {
            to: UTF8ToString(to),
            from: window.ethereum.selectedAddress,
            data: UTF8ToString(data),
            value: UTF8ToString(value)
        };

        const txHash = await window.ethereum.request({
            method: 'eth_sendTransaction',
            params: [transactionParameters],
        });

        return txHash;
    }
});
```

### 4.3 Export Settings

1. Go to `Edit > Project Settings > Player > WebGL`
2. Set:
   - Company Name: Space Farmers
   - Product Name: Space Farmers
   - Default Screen Width: 1920
   - Default Screen Height: 1080
3. Publishing Settings:
   - Enable Compression: Brotli
   - Memory Size: 512 MB (adjust based on assets)

## Step 5: Asset Pipeline

### 5.1 3D Models

Use low-poly models for WebGL performance:
- Plants: 200-500 triangles each
- Planets: 1000-2000 triangles each
- UI elements: sprites/vector

### 5.2 IPFS Integration

Load NFT metadata and images:

```csharp
public class IPFSLoader : MonoBehaviour
{
    private const string GATEWAY = "https://ipfs.io/ipfs/";

    public async Task<Texture2D> LoadNFTImage(string ipfsHash)
    {
        string url = GATEWAY + ipfsHash;
        UnityWebRequest request = UnityWebRequestTexture.GetTexture(url);
        await request.SendWebRequest();

        if (request.result == UnityWebRequest.Result.Success)
        {
            return DownloadHandlerTexture.GetContent(request);
        }

        return null;
    }
}
```

## Step 6: Testing

### Local Testing (Editor)
1. Use test wallet private key in Web3Manager
2. Connect to Mumbai testnet
3. Test all blockchain interactions

### WebGL Testing
1. Build to `Build/` folder
2. Serve with local server:
   ```bash
   npx http-server Build/ -p 8080 --cors
   ```
3. Open `http://localhost:8080`
4. Test with MetaMask

## Step 7: Optimization Tips

### Performance
- Use object pooling for crops
- Implement LOD (Level of Detail) for planets
- Batch draw calls (static batching)
- Compress textures (ASTC/ETC2)

### Loading Times
- Use Addressables for dynamic loading
- Show loading screen with progress bar
- Lazy load marketplace NFTs

### Gas Optimization
- Batch transactions when possible
- Cache blockchain data locally (IndexedDB)
- Show gas estimates before transactions

## Step 8: Deployment

### 8.1 Build Production

```bash
# Unity: File > Build Settings > Build
# Output: Build/
```

### 8.2 Deploy to Hosting

Recommended hosts for WebGL:
- **Vercel** (free, good CDN)
- **Netlify** (free tier)
- **IPFS** (decentralized)

Example Vercel deployment:
```bash
cd Build/
vercel deploy --prod
```

### 8.3 Configure CORS

Ensure hosting allows:
- WebAssembly MIME types
- SharedArrayBuffer (requires COOP/COEP headers)

## Common Issues & Solutions

### Issue: MetaMask not detected
**Solution**: Check Web3Bridge.jslib is in correct folder

### Issue: High gas costs
**Solution**: Implement transaction queueing and batching

### Issue: Slow loading
**Solution**: Reduce asset sizes, use compression

### Issue: Mobile performance
**Solution**: Create separate mobile build with reduced graphics

## Next Steps

1. Implement all game scenes
2. Add sound effects and music
3. Create tutorial system
4. Implement leaderboards
5. Add social features (guilds, chat)

## Resources

- [Nethereum Documentation](https://docs.nethereum.com/)
- [Unity WebGL Best Practices](https://docs.unity3d.com/Manual/webgl-building.html)
- [Polygon Developer Docs](https://docs.polygon.technology/)
