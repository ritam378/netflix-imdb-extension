// Background service worker for handling API requests

const OMDB_API_KEY = 'YOUR_API_KEY_HERE'; // Users need to get their own key from https://www.omdbapi.com/apikey.aspx
const OMDB_API_URL = 'https://www.omdbapi.com/';

// Cache for API responses
const ratingCache = new Map();
const CACHE_DURATION = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

// Listen for messages from content script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getIMDbRating') {
    handleGetIMDbRating(request.title)
      .then(sendResponse)
      .catch(error => {
        console.error('Error in background script:', error);
        sendResponse({ error: error.message });
      });
    return true; // Keep the message channel open for async response
  }
});

async function handleGetIMDbRating(title) {
  // Check cache first
  const cached = await getCachedRating(title);
  if (cached) {
    console.log('Returning cached rating for:', title);
    return cached;
  }

  // Check if API key is configured
  if (OMDB_API_KEY === 'YOUR_API_KEY_HERE') {
    console.warn('OMDb API key not configured. Please add your API key to background.js');
    return {
      rating: 'N/A',
      votes: null,
      error: 'API key not configured'
    };
  }

  try {
    // Fetch from OMDb API
    const ratingData = await fetchFromOMDb(title);

    if (ratingData) {
      // Cache the result
      await cacheRating(title, ratingData);
      return ratingData;
    }

    return null;
  } catch (error) {
    console.error('Error fetching IMDb rating:', error);
    return null;
  }
}

async function fetchFromOMDb(title) {
  try {
    // Clean up the title (remove year, special characters, etc.)
    const cleanTitle = cleanTitleForSearch(title);

    // Build API URL
    const url = `${OMDB_API_URL}?apikey=${OMDB_API_KEY}&t=${encodeURIComponent(cleanTitle)}&type=movie`;

    console.log('Fetching from OMDb:', cleanTitle);

    const response = await fetch(url);
    const data = await response.json();

    if (data.Response === 'True' && data.imdbRating && data.imdbRating !== 'N/A') {
      // Extract Rotten Tomatoes rating from the Ratings array
      const rottenTomatoes = extractRottenTomatoesRating(data.Ratings);

      return {
        rating: data.imdbRating,
        votes: data.imdbVotes,
        year: data.Year,
        title: data.Title,
        imdbID: data.imdbID,
        rottenTomatoes: rottenTomatoes
      };
    } else {
      // Try searching by title if direct fetch fails
      return await searchOMDb(cleanTitle);
    }
  } catch (error) {
    console.error('Error in fetchFromOMDb:', error);
    return null;
  }
}

async function searchOMDb(title) {
  try {
    const url = `${OMDB_API_URL}?apikey=${OMDB_API_KEY}&s=${encodeURIComponent(title)}&type=movie`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.Response === 'True' && data.Search && data.Search.length > 0) {
      // Get the first result's IMDb ID and fetch full details
      const firstResult = data.Search[0];
      return await fetchByIMDbID(firstResult.imdbID);
    }

    return null;
  } catch (error) {
    console.error('Error in searchOMDb:', error);
    return null;
  }
}

async function fetchByIMDbID(imdbID) {
  try {
    const url = `${OMDB_API_URL}?apikey=${OMDB_API_KEY}&i=${imdbID}`;

    const response = await fetch(url);
    const data = await response.json();

    if (data.Response === 'True' && data.imdbRating && data.imdbRating !== 'N/A') {
      // Extract Rotten Tomatoes rating from the Ratings array
      const rottenTomatoes = extractRottenTomatoesRating(data.Ratings);

      return {
        rating: data.imdbRating,
        votes: data.imdbVotes,
        year: data.Year,
        title: data.Title,
        imdbID: data.imdbID,
        rottenTomatoes: rottenTomatoes
      };
    }

    return null;
  } catch (error) {
    console.error('Error in fetchByIMDbID:', error);
    return null;
  }
}

function extractRottenTomatoesRating(ratings) {
  if (!ratings || !Array.isArray(ratings)) {
    return null;
  }

  // Look for Rotten Tomatoes rating in the ratings array
  const rtRating = ratings.find(r => r.Source === 'Rotten Tomatoes');

  if (rtRating && rtRating.Value) {
    // Parse the percentage (e.g., "92%" -> 92)
    const percentage = rtRating.Value.replace('%', '');
    return {
      score: percentage,
      displayValue: rtRating.Value
    };
  }

  return null;
}

function cleanTitleForSearch(title) {
  // Remove common patterns
  let cleaned = title
    .replace(/\s*\(\d{4}\)\s*/g, '') // Remove years in parentheses
    .replace(/\s*:\s*Season\s*\d+/gi, '') // Remove season info
    .replace(/\s*-\s*Limited Series/gi, '') // Remove limited series
    .replace(/\s*\|\s*Official\s*Trailer/gi, '') // Remove trailer info
    .replace(/\s*\(.*?\)\s*/g, '') // Remove anything in parentheses
    .trim();

  return cleaned;
}

async function getCachedRating(title) {
  try {
    const result = await chrome.storage.local.get([title]);
    const cached = result[title];

    if (cached && cached.timestamp) {
      const age = Date.now() - cached.timestamp;
      if (age < CACHE_DURATION) {
        return cached.data;
      }
    }

    return null;
  } catch (error) {
    console.error('Error getting cached rating:', error);
    return null;
  }
}

async function cacheRating(title, data) {
  try {
    await chrome.storage.local.set({
      [title]: {
        data: data,
        timestamp: Date.now()
      }
    });
  } catch (error) {
    console.error('Error caching rating:', error);
  }
}

// Clear old cache entries periodically
chrome.alarms.create('clearOldCache', { periodInMinutes: 60 });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'clearOldCache') {
    clearOldCacheEntries();
  }
});

async function clearOldCacheEntries() {
  try {
    const allData = await chrome.storage.local.get(null);
    const now = Date.now();
    const keysToRemove = [];

    for (const [key, value] of Object.entries(allData)) {
      if (value.timestamp && (now - value.timestamp) > CACHE_DURATION) {
        keysToRemove.push(key);
      }
    }

    if (keysToRemove.length > 0) {
      await chrome.storage.local.remove(keysToRemove);
      console.log(`Cleared ${keysToRemove.length} old cache entries`);
    }
  } catch (error) {
    console.error('Error clearing old cache:', error);
  }
}
