# Netflix IMDb + Rotten Tomatoes Ratings Extension

A Chrome extension that displays **both IMDb ratings AND Rotten Tomatoes scores** side by side on Netflix movie and show titles, making it easier to decide what to watch.

## Features

- Automatically displays **IMDb ratings** and **Rotten Tomatoes scores** on Netflix title cards
- Shows both ratings side by side in a clean dual-badge design
- Fresh tomato (🍅) for scores ≥60%, splat (🤢) for lower scores
- Caches ratings locally for better performance
- Works on all Netflix pages (browse, search, genre pages)
- Clean, unobtrusive design that matches Netflix's UI
- Real-time updates as you scroll through content
- Single API key needed - OMDb provides both rating sources

## Installation

### Step 1: Get an OMDb API Key

1. Visit [OMDb API](https://www.omdbapi.com/apikey.aspx)
2. Select the FREE tier (1,000 daily requests)
3. Enter your email and activate your key
4. Copy your API key from the confirmation email

### Step 2: Configure the Extension

1. Open `src/scripts/background.js`
2. Find line 3: `const OMDB_API_KEY = 'YOUR_API_KEY_HERE';`
3. Replace `YOUR_API_KEY_HERE` with your actual API key
4. Save the file

### Step 3: Load the Extension in Chrome

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode" (toggle in top-right corner)
3. Click "Load unpacked"
4. Select the `netflix-imdb-extension` folder
5. The extension is now installed and active

## Usage

1. Navigate to [Netflix](https://www.netflix.com)
2. Browse any page with movie/show titles
3. Rating badges appear at the top right of visible title cards, enlarged hover previews, and the large featured title when rating data is available.
4. Badge displays:
   - **IMDb section**: Logo + star rating (out of 10)
   - **Divider**: "|" separator
   - **Rotten Tomatoes section**: Tomato icon + percentage score
   - Example: `IMDb ★ 8.5 | 🍅 92%`
5. Click the IMDb rating to open the matching IMDb title in a new tab. Rotten Tomatoes scores do not link to a title page because OMDb does not provide one.

## Project Structure

```
netflix-imdb-extension/
├── manifest.json                 # Extension configuration
├── popup.html                    # Extension popup UI
├── README.md                     # This file
├── icons/                        # Extension icons (add your own)
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── src/
    ├── scripts/
    │   ├── content.js           # Main content script (runs on Netflix)
    │   ├── background.js        # Service worker for API calls
    │   └── popup.js             # Popup functionality
    └── styles/
        └── content.css          # Styles for rating badges
```

## How It Works

1. **Content Script** (`content.js`):
   - Monitors Netflix pages for title cards using MutationObserver
   - Extracts movie/show titles from various Netflix UI elements
   - Sends title information to background script for rating lookup
   - Displays dual rating badges on title cards (IMDb + Rotten Tomatoes)

2. **Background Script** (`background.js`):
   - Handles API requests to OMDb (which provides both IMDb and RT data)
   - Extracts IMDb ratings from `imdbRating` field
   - Extracts Rotten Tomatoes scores from `Ratings` array
   - Manages caching of both ratings (7-day cache duration)
   - Cleans up old cache entries automatically
   - Provides fallback search if direct title lookup fails

3. **Styling** (`content.css`):
   - Creates visually appealing dual rating badges
   - IMDb section styled in gold (#f5c518)
   - Rotten Tomatoes section styled in red (#FA320A)
   - Responsive design for different screen sizes
   - Smooth animations and hover effects
   - Adapts to different Netflix card types

## Configuration

### API Rate Limits

The free OMDb API key provides:
- 1,000 requests per day
- The extension caches all ratings for 7 days to minimize API calls
- Most users will stay well below the limit

### Cache Management

- Ratings are cached in Chrome's local storage
- Default cache duration: 7 days
- Click "Clear Cache" in the extension popup to manually clear
- Old entries are automatically cleaned every hour

### Customization

You can customize the extension by modifying:

**Badge Position** (`content.css`):
```css
.imdb-rating-badge {
  top: 8px;
  left: 8px;
  /* Change to right: 8px for right-side placement */
}
```

**Cache Duration** (`background.js`):
```javascript
const CACHE_DURATION = 7 * 24 * 60 * 60 * 1000; // Change this value
```

**Badge Styling** (`content.css`):
- Modify colors, sizes, fonts, etc.

## Troubleshooting

### Ratings Not Appearing

1. Check that you've added your OMDb API key
2. Open Chrome DevTools (F12) and check the Console for errors
3. Verify you're on netflix.com
4. Try refreshing the page
5. Check API key is valid and not exceeded rate limit

### Incorrect Ratings

- OMDb uses fuzzy title matching
- Some Netflix titles have different names than IMDb entries
- The extension tries multiple search strategies to find the best match

### Missing Rotten Tomatoes Scores

- Not all movies have Rotten Tomatoes ratings in OMDb database
- When RT score is unavailable, only IMDb rating will be displayed
- Older or less popular titles may not have RT scores

### Performance Issues

- Clear the cache if you notice slowdowns
- The extension uses lazy loading and only fetches ratings for visible titles

## Development

### Adding New Features

1. **Content Script**: Modify `src/scripts/content.js` for UI changes
2. **API Logic**: Modify `src/scripts/background.js` for API changes
3. **Styling**: Modify `src/styles/content.css` for appearance

### Testing

1. Make changes to the code
2. Go to `chrome://extensions/`
3. Click the refresh icon on the extension card
4. Test on Netflix

### Debugging

- Use Chrome DevTools Console for content script logs
- Use `chrome://extensions/` → "Inspect views: service worker" for background script logs

## Adding Icons

The extension requires icon files. You can:

1. Create your own icons (16x16, 48x48, 128x128 PNG files)
2. Use an icon generator service
3. Place them in the `icons/` folder

Or use these placeholder commands to create simple icons:

```bash
# Install ImageMagick (if not installed)
# macOS: brew install imagemagick
# Then run:
convert -size 128x128 xc:transparent -font Arial -pointsize 60 -draw "fill #F5C518 text 20,80 'IMDb'" icons/icon128.png
convert icons/icon128.png -resize 48x48 icons/icon48.png
convert icons/icon128.png -resize 16x16 icons/icon16.png
```

## Privacy

- This extension only runs on netflix.com
- No personal data is collected or transmitted
- API calls only include movie/show titles (no user information)
- All data is stored locally in your browser

## Limitations

- Only works on Netflix (by design)
- Requires OMDb API key (free tier: 1,000 requests/day)
- May not find ratings for very new or obscure titles
- Not all titles have Rotten Tomatoes scores available
- Netflix frequently updates their UI, which may break selectors

## Contributing

Feel free to:
- Report bugs or issues
- Suggest new features
- Submit pull requests
- Improve documentation

## License

MIT License - feel free to use and modify as needed.

## Credits

- IMDb ratings and Rotten Tomatoes scores provided by [OMDb API](https://www.omdbapi.com/)
- Built for educational purposes

## Roadmap

Potential future enhancements:
- Support for other streaming platforms (Hulu, Prime Video, etc.)
- Metacritic scores (already available in OMDb!)
- User customization options (position, size, style, which ratings to show)
- Keyboard shortcuts to toggle ratings on/off
- Genre and year filtering
- Watchlist integration
- Options page for easy API key configuration

---

**Note**: This is an unofficial extension and is not affiliated with Netflix, IMDb, or Rotten Tomatoes.
