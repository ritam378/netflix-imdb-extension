// Content script for detecting and annotating Netflix titles with IMDb ratings

class NetflixIMDbExtension {
  constructor() {
    this.observedCards = new WeakSet();
    this.observedPreviews = new WeakSet();
    this.observedBillboards = new WeakSet();
    this.cache = new Map();
    this.observer = null;
    this.visibilityObserver = null;
  }

  init() {
    console.log('Netflix IMDb Extension initialized');
    this.visibilityObserver = new IntersectionObserver(entries => {
      entries.forEach(({ target, isIntersecting }) => {
        if (isIntersecting) {
          this.visibilityObserver.unobserve(target);
          this.processTitleElement(target);
        }
      });
    });
    this.observeNetflixContent();
    this.processExistingTitles();
    this.processExistingPreviews();
    this.processExistingBillboards();
  }

  observeNetflixContent() {
    // Create a MutationObserver to watch for dynamically loaded content
    this.observer = new MutationObserver((mutations) => {
      this.processExistingTitles();
      this.processExistingPreviews();
      this.processExistingBillboards();
    });

    // Start observing the document body for changes
    this.observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['alt']
    });
  }

  processExistingPreviews() {
    document.querySelectorAll('.previewModal--container').forEach(preview => {
      if (this.observedPreviews.has(preview)) return;
      const title = preview.querySelector('img.previewModal--boxart[alt]:not([alt=""])')?.alt?.trim();
      if (!title) return;
      this.observedPreviews.add(preview);
      this.getIMDbRating(title).then(rating => {
        if (rating && preview.isConnected !== false) this.displayRating(preview, rating, preview);
      });
    });
  }

  processExistingBillboards() {
    document.querySelectorAll('[data-uia="billboard"][aria-label^="Featured content:"]').forEach(billboard => {
      if (this.observedBillboards.has(billboard)) return;
      const title = billboard.getAttribute('aria-label')
        .replace(/^Featured content:\s*/, '')
        .replace(/, Season \d+$/, '')
        .trim();
      if (!title) return;
      this.observedBillboards.add(billboard);
      this.getIMDbRating(title).then(rating => {
        if (rating && billboard.isConnected !== false) this.displayRating(billboard, rating, billboard);
      });
    });
  }

  processExistingTitles() {
    const cards = document.querySelectorAll('a[aria-label]:has(img):is([href*="jbv="], [href^="/watch/"])');
    cards.forEach(card => {
      if (this.observedCards.has(card)) return;
      this.observedCards.add(card);
      this.visibilityObserver.observe(card);
    });
  }

  async processTitleElement(element) {
    // Skip if already processed
    if (element.dataset.imdbProcessed) return;
    // Extract title from various possible locations
    const title = this.extractTitle(element);
    if (!title) return;
    element.dataset.imdbProcessed = 'true';

    // Get IMDb rating
    const rating = await this.getIMDbRating(title);
    if (rating) {
      this.displayRating(element, rating);
    }
  }

  extractTitle(element) {
    const ariaLabel = element.getAttribute('aria-label');
    if (ariaLabel) return ariaLabel.trim();

    // Try multiple methods to extract the title
    const titleElement = element.querySelector('.fallback-text, .bob-title, [class*="title"]');
    if (titleElement) {
      return titleElement.textContent.trim();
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

  displayRating(element, ratingData, container = element.parentElement || element) {
    // Check if rating badge already exists
    if (container.querySelector(':scope > .imdb-rating-badge')) return;

    // Create rating badge
    const badge = document.createElement('div');
    badge.className = 'imdb-rating-badge';

    // Build IMDb section
    const imdbID = /^tt\d{7,10}$/.test(ratingData.imdbID) ? ratingData.imdbID : null;
    const imdbTag = imdbID ? 'a' : 'div';
    const imdbLink = imdbID ? ` href="https://www.imdb.com/title/${imdbID}/" target="_blank" rel="noopener noreferrer" aria-label="Open on IMDb"` : '';
    const imdbSection = `
      <${imdbTag} class="rating-section imdb-section${imdbID ? ' imdb-link' : ''}"${imdbLink}>
        <span class="rating-logo imdb-logo">IMDb</span>
        <span class="rating-score imdb-rating">★ ${ratingData.rating}</span>
      </${imdbTag}>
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
    badge.querySelector('.imdb-link')?.addEventListener('click', event => event.stopPropagation());

    // Keep the IMDb link separate from Netflix's card link.
    if (getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }

    container.appendChild(badge);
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
    if (this.visibilityObserver) {
      this.visibilityObserver.disconnect();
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
