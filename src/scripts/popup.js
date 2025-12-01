// Popup script for extension UI

document.addEventListener('DOMContentLoaded', async () => {
  // Update cache count
  updateCacheCount();

  // Setup clear cache button
  document.getElementById('clearCache').addEventListener('click', clearCache);
});

async function updateCacheCount() {
  try {
    const allData = await chrome.storage.local.get(null);
    const count = Object.keys(allData).length;
    document.getElementById('cacheCount').textContent = count;
  } catch (error) {
    console.error('Error getting cache count:', error);
    document.getElementById('cacheCount').textContent = 'Error';
  }
}

async function clearCache() {
  try {
    await chrome.storage.local.clear();
    updateCacheCount();

    // Visual feedback
    const button = document.getElementById('clearCache');
    const originalText = button.textContent;
    button.textContent = 'Cache Cleared!';
    button.style.background = '#4caf50';

    setTimeout(() => {
      button.textContent = originalText;
      button.style.background = '#f5c518';
    }, 2000);
  } catch (error) {
    console.error('Error clearing cache:', error);
    alert('Error clearing cache');
  }
}

// Check if on Netflix
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const currentTab = tabs[0];
  if (currentTab && currentTab.url) {
    const isNetflix = currentTab.url.includes('netflix.com');
    const statusElement = document.getElementById('status');

    if (isNetflix) {
      statusElement.textContent = 'Active on Netflix';
      statusElement.className = 'status-value active';
    } else {
      statusElement.textContent = 'Not on Netflix';
      statusElement.className = 'status-value inactive';
    }
  }
});
