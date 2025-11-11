using System;
using System.Collections;
using UnityEngine;
using TMPro;

/// <summary>
/// PlantGrowth handles visual representation of growing crops
/// Shows growth stages and countdown timers
/// </summary>
public class PlantGrowth : MonoBehaviour
{
    [Header("Growth Configuration")]
    [SerializeField] private GameObject[] growthStages; // 0=seed, 1-3=growth, 4=mature
    [SerializeField] private ParticleSystem harvestEffect;
    [SerializeField] private TextMeshProUGUI countdownText;

    [Header("Crop Data")]
    public int cropId;
    public int seedId;
    public int planetId;
    public DateTime plantedAt;
    public DateTime harvestableAt;
    public bool isHarvested;

    private float growthProgress = 0f;
    private int currentStage = 0;

    void Start()
    {
        UpdateGrowthStage(0);
        StartCoroutine(GrowthUpdateCoroutine());
    }

    /// <summary>
    /// Initialize crop with blockchain data
    /// </summary>
    public void Initialize(int _cropId, int _seedId, int _planetId, DateTime _harvestableAt)
    {
        cropId = _cropId;
        seedId = _seedId;
        planetId = _planetId;
        plantedAt = DateTime.UtcNow;
        harvestableAt = _harvestableAt;
        isHarvested = false;

        Debug.Log($"Initialized crop {cropId} - Ready at {harvestableAt}");
    }

    /// <summary>
    /// Coroutine to update growth progress
    /// </summary>
    private IEnumerator GrowthUpdateCoroutine()
    {
        while (!isHarvested)
        {
            UpdateGrowthProgress();
            yield return new WaitForSeconds(1f); // Update every second
        }
    }

    /// <summary>
    /// Calculate and update growth progress
    /// </summary>
    private void UpdateGrowthProgress()
    {
        if (isHarvested) return;

        TimeSpan totalGrowthTime = harvestableAt - plantedAt;
        TimeSpan elapsedTime = DateTime.UtcNow - plantedAt;

        growthProgress = Mathf.Clamp01((float)(elapsedTime.TotalSeconds / totalGrowthTime.TotalSeconds));

        // Determine growth stage (0-4)
        int newStage = Mathf.FloorToInt(growthProgress * growthStages.Length);
        newStage = Mathf.Clamp(newStage, 0, growthStages.Length - 1);

        if (newStage != currentStage)
        {
            UpdateGrowthStage(newStage);
        }

        UpdateCountdownText();
    }

    /// <summary>
    /// Update visual growth stage
    /// </summary>
    private void UpdateGrowthStage(int stage)
    {
        currentStage = stage;

        for (int i = 0; i < growthStages.Length; i++)
        {
            growthStages[i].SetActive(i == stage);
        }

        Debug.Log($"Crop {cropId} advanced to stage {stage}");
    }

    /// <summary>
    /// Update countdown timer text
    /// </summary>
    private void UpdateCountdownText()
    {
        if (countdownText == null) return;

        if (isHarvested)
        {
            countdownText.text = "Harvested";
            countdownText.color = Color.gray;
            return;
        }

        TimeSpan timeRemaining = harvestableAt - DateTime.UtcNow;

        if (timeRemaining.TotalSeconds <= 0)
        {
            countdownText.text = "Ready to Harvest!";
            countdownText.color = Color.green;

            // Highlight mature stage
            if (currentStage < growthStages.Length - 1)
            {
                UpdateGrowthStage(growthStages.Length - 1);
            }
        }
        else
        {
            countdownText.text = FormatTimeRemaining(timeRemaining);
            countdownText.color = Color.white;
        }
    }

    /// <summary>
    /// Format time remaining as readable string
    /// </summary>
    private string FormatTimeRemaining(TimeSpan time)
    {
        if (time.TotalDays >= 1)
        {
            return $"{time.Days}d {time.Hours}h {time.Minutes}m";
        }
        else if (time.TotalHours >= 1)
        {
            return $"{time.Hours}h {time.Minutes}m {time.Seconds}s";
        }
        else
        {
            return $"{time.Minutes}m {time.Seconds}s";
        }
    }

    /// <summary>
    /// Trigger harvest animation
    /// </summary>
    public void TriggerHarvest()
    {
        isHarvested = true;

        if (harvestEffect != null)
        {
            harvestEffect.Play();
        }

        // Fade out plant
        StartCoroutine(FadeOutAndDestroy());
    }

    /// <summary>
    /// Fade out and destroy crop GameObject
    /// </summary>
    private IEnumerator FadeOutAndDestroy()
    {
        float duration = 1f;
        float elapsed = 0f;

        Renderer[] renderers = GetComponentsInChildren<Renderer>();

        while (elapsed < duration)
        {
            elapsed += Time.deltaTime;
            float alpha = 1f - (elapsed / duration);

            foreach (var renderer in renderers)
            {
                Color color = renderer.material.color;
                color.a = alpha;
                renderer.material.color = color;
            }

            yield return null;
        }

        Destroy(gameObject);
    }

    /// <summary>
    /// Check if crop is ready for harvest
    /// </summary>
    public bool IsReadyForHarvest()
    {
        return !isHarvested && DateTime.UtcNow >= harvestableAt;
    }

    /// <summary>
    /// Get progress percentage (0-100)
    /// </summary>
    public float GetProgressPercentage()
    {
        return growthProgress * 100f;
    }

    /// <summary>
    /// Manual update from blockchain
    /// </summary>
    public async void CheckHarvestStatus()
    {
        bool isReady = await Web3Manager.Instance.IsCropReady(cropId);

        if (isReady && countdownText != null)
        {
            countdownText.text = "Ready to Harvest!";
            countdownText.color = Color.green;
            UpdateGrowthStage(growthStages.Length - 1);
        }
    }

    // Visualize growth in Scene view
    void OnDrawGizmos()
    {
        Gizmos.color = isHarvested ? Color.gray : (IsReadyForHarvest() ? Color.green : Color.yellow);
        Gizmos.DrawWireSphere(transform.position, 0.5f);
    }
}
