// Content script for detecting and annotating Netflix titles with IMDb ratings

class NetflixIMDbExtension {
  constructor() {
    this.processedTitles = new Set();
    this.cache = new Map();
    this.observer = null;
  }

  init() {
    console.log('Netflix IMDb Extension initialized');
    this.observeNetflixContent();
    this.processExistingTitles();
  }

  observeNetflixContent() {
    // Create a MutationObserver to watch for dynamically loaded content
    this.observer = new MutationObserver((mutations) => {
      this.processExistingTitles();
    });

    // Start observing the document body for changes
    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  processExistingTitles() {
    // Netflix title selectors - these may need adjustment based on Netflix's current structure
    const titleSelectors = [
      '.title-card',
      '.slider-refocus',
      '.lolomoRow_title_card',
      '[data-uia="video-title"]',
      '.previewModal--container',
      '.titleCard',
      '.bob-card'
    ];

    titleSelectors.forEach(selector => {
      const elements = document.querySelectorAll(selector);
      elements.forEach(element => this.processTitleElement(element));
    });
  }

  async processTitleElement(element) {
    // Skip if already processed
    if (element.dataset.imdbProcessed) return;
    element.dataset.imdbProcessed = 'true';

    // Extract title from various possible locations
    const title = this.extractTitle(element);
    if (!title) return;

    // Create a unique identifier for this element
    const elementId = `${title}-${element.className}`;
    if (this.processedTitles.has(elementId)) return;
    this.processedTitles.add(elementId);

    // Get IMDb rating
    const rating = await this.getIMDbRating(title);
    if (rating) {
      this.displayRating(element, rating);
    }
  }

  extractTitle(element) {
    // Try multiple methods to extract the title
    const titleElement = element.querySelector('.fallback-text, .bob-title, [class*="title"]');
    if (titleElement) {
      return titleElement.textContent.trim();
    }

    // Check aria-label
    const ariaLabel = element.getAttribute('aria-label');
    if (ariaLabel) {
      return ariaLabel.trim();
    }

    // Check img alt text
    const img = element.querySelector('img');
    if (img && img.alt) {
      return img.alt.trim();
    }

    return null;
  }

  async getIMDbRating(title) {
    // Check cache first
    if (this.cache.has(title)) {
      return this.cache.get(title);
    }

    try {
      // Send message to background script to fetch rating
      const response = await chrome.runtime.sendMessage({
        action: 'getIMDbRating',
        title: title
      });

      if (response && response.rating) {
        this.cache.set(title, response);
        return response;
      }
    } catch (error) {
      console.error('Error fetching IMDb rating:', error);
    }

    return null;
  }

  displayRating(element, ratingData) {
    // Check if rating badge already exists
    if (element.querySelector('.imdb-rating-badge')) return;

    // Create rating badge
    const badge = document.createElement('div');
    badge.className = 'imdb-rating-badge';

    // Build IMDb section
    let imdbSection = `
      <div class="rating-section imdb-section">
        <span class="rating-logo imdb-logo">IMDb</span>
        <span class="rating-score imdb-rating">★ ${ratingData.rating}</span>
      </div>
    `;

    // Build Rotten Tomatoes section if available
    let rtSection = '';
    if (ratingData.rottenTomatoes && ratingData.rottenTomatoes.displayValue) {
      const score = parseInt(ratingData.rottenTomatoes.score);
      // Determine tomato icon based on score
      const tomatoIcon = score >= 60 ? '🍅' : '🤢';
      rtSection = `
        <span class="rating-divider">|</span>
        <div class="rating-section rt-section">
          <span class="rating-logo rt-logo">${tomatoIcon}</span>
          <span class="rating-score rt-rating">${ratingData.rottenTomatoes.displayValue}</span>
        </div>
      `;
    }

    badge.innerHTML = `
      <div class="imdb-badge-content">
        ${imdbSection}
        ${rtSection}
      </div>
    `;

    // Find the best place to insert the badge
    const titleContainer = element.querySelector('.fallback-text, .bob-title, [class*="title"]') || element;

    // Insert at the top of the element
    if (element.style.position !== 'relative' && element.style.position !== 'absolute') {
      element.style.position = 'relative';
    }

    element.appendChild(badge);
  }

  formatVotes(votes) {
    const num = parseInt(votes.replace(/,/g, ''));
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return votes;
  }

  destroy() {
    if (this.observer) {
      this.observer.disconnect();
    }
  }
}

// Initialize the extension
const netflixIMDb = new NetflixIMDbExtension();
netflixIMDb.init();

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  netflixIMDb.destroy();
});
