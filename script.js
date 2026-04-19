// ========== CONFIG ==========
const API_KEY = '9a93aef5';
const BASE_URL = 'https://www.omdbapi.com/';

// ========== DOM ELEMENTS ==========
const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const yearFilter = document.getElementById('yearFilter');
const typeFilter = document.getElementById('typeFilter');
const resultsSection = document.getElementById('results');
const welcomeDiv = document.getElementById('welcome');
const modalOverlay = document.getElementById('modalOverlay');
const modalContent = document.getElementById('modalContent');
const modalClose = document.getElementById('modalClose');
const historyList = document.getElementById('historyList');
const clearHistoryBtn = document.getElementById('clearHistory');
const loader = document.getElementById('loader');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebar = document.getElementById('sidebar');

// ========== STATE ==========
let currentPage = 1;
let currentQuery = '';
let currentYear = '';
let currentType = '';
let totalResults = 0;
// Simple cache: stores API responses to avoid repeated requests
let cache = {};

// ========== INIT ==========
document.addEventListener('DOMContentLoaded', () => {
    populateYearFilter();
    loadHistory();
    restoreLastSearch();
    setupEventListeners();
});

// ========== EVENT LISTENERS ==========
function setupEventListeners() {
    // Search on button click
    searchBtn.addEventListener('click', () => performSearch());

    // Search on Enter key
    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') performSearch();
    });

    // Close modal
    modalClose.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
        if (e.target === modalOverlay) closeModal();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeModal();
    });

    // Clear history
    clearHistoryBtn.addEventListener('click', clearHistory);

    // Sidebar toggle (mobile)
    sidebarToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });
}

// ========== YEAR FILTER POPULATION ==========
function populateYearFilter() {
    const currentYear = new Date().getFullYear();
    for (let y = currentYear; y >= 1900; y--) {
        const option = document.createElement('option');
        option.value = y;
        option.textContent = y;
        yearFilter.appendChild(option);
    }
}

// ========== API CALLS ==========

/**
 * Search movies by title (returns list)
 * Uses OMDB 's' parameter for search
 */
async function searchMovies(query, page = 1, year = '', type = '') {
    const cacheKey = `search:${query}:${page}:${year}:${type}`;
    if (cache[cacheKey]) return cache[cacheKey];

    let url = `${BASE_URL}?apikey=${API_KEY}&s=${encodeURIComponent(query)}&page=${page}`;
    if (year) url += `&y=${year}`;
    if (type) url += `&type=${type}`;

    const response = await fetch(url);
    const data = await response.json();
    cache[cacheKey] = data;
    return data;
}

/**
 * Get detailed info for a single movie by IMDB ID
 * Uses OMDB 'i' parameter
 */
async function getMovieDetails(imdbID) {
    const cacheKey = `detail:${imdbID}`;
    if (cache[cacheKey]) return cache[cacheKey];

    const url = `${BASE_URL}?apikey=${API_KEY}&i=${imdbID}&plot=full`;
    const response = await fetch(url);
    const data = await response.json();
    cache[cacheKey] = data;
    return data;
}

// ========== SEARCH LOGIC ==========
async function performSearch(page = 1) {
    const query = searchInput.value.trim();
    if (!query) {
        searchInput.focus();
        return;
    }

    const year = yearFilter.value;
    const type = typeFilter.value;

    currentQuery = query;
    currentYear = year;
    currentType = type;
    currentPage = page;

    // Save to localStorage so last search persists on refresh
    saveLastSearch(query, year, type, page);
    addToHistory(query);

    showLoader();

    try {
        const data = await searchMovies(query, page, year, type);

        if (data.Response === 'True') {
            totalResults = parseInt(data.totalResults);
            renderMovies(data.Search);
        } else {
            renderError(data.Error || 'No results found.');
        }
    } catch (error) {
        renderError('Network error. Please check your connection and try again.');
    }

    hideLoader();
}

// ========== RENDERING ==========

/**
 * Renders the movie card grid from search results
 */
function renderMovies(movies) {
    const totalPages = Math.ceil(totalResults / 10); // OMDB returns 10 per page

    let html = '<div class="movies-grid">';
    movies.forEach((movie) => {
        const poster = movie.Poster !== 'N/A'
            ? movie.Poster
            : 'https://via.placeholder.com/300x450/1a1a26/55556a?text=No+Poster';

        html += `
            <div class="movie-card" onclick="openMovieDetail('${movie.imdbID}')">
                <img src="${poster}" alt="${movie.Title}" loading="lazy">
                <div class="movie-card-info">
                    <h3 title="${movie.Title}">${movie.Title}</h3>
                    <p>${movie.Year} · ${movie.Type}</p>
                </div>
            </div>
        `;
    });
    html += '</div>';

    // Pagination
    if (totalPages > 1) {
        html += `
            <div class="pagination">
                <button onclick="performSearch(${currentPage - 1})" ${currentPage <= 1 ? 'disabled' : ''}>
                    ← Prev
                </button>
                <span class="page-info">Page ${currentPage} of ${totalPages}</span>
                <button onclick="performSearch(${currentPage + 1})" ${currentPage >= totalPages ? 'disabled' : ''}>
                    Next →
                </button>
            </div>
        `;
    }

    resultsSection.innerHTML = html;
}

/**
 * Renders error/not-found messages
 */
function renderError(message) {
    resultsSection.innerHTML = `
        <div class="error-message">
            <div class="error-icon">😕</div>
            <h3>Oops!</h3>
            <p>${message}</p>
        </div>
    `;
}

// ========== MOVIE DETAIL MODAL ==========

/**
 * Fetches full movie details and shows them in a modal
 */
async function openMovieDetail(imdbID) {
    showLoader();

    try {
        const movie = await getMovieDetails(imdbID);

        if (movie.Response === 'True') {
            renderModal(movie);
            modalOverlay.classList.add('active');
            document.body.style.overflow = 'hidden';
        } else {
            renderError('Could not load movie details.');
        }
    } catch (error) {
        renderError('Failed to load details. Please try again.');
    }

    hideLoader();
}

/**
 * Builds the modal HTML from movie detail data
 */
function renderModal(movie) {
    const poster = movie.Poster !== 'N/A'
        ? movie.Poster
        : 'https://via.placeholder.com/300x450/1a1a26/55556a?text=No+Poster';

    // Build genre tags
    const genreTags = movie.Genre && movie.Genre !== 'N/A'
        ? movie.Genre.split(',').map(g => `<span class="tag">${g.trim()}</span>`).join('')
        : '';

    // Build ratings
    let ratingsHtml = '';
    if (movie.Ratings && movie.Ratings.length > 0) {
        ratingsHtml = '<div class="modal-ratings">';
        movie.Ratings.forEach(r => {
            ratingsHtml += `
                <div class="rating-badge">
                    <div class="rating-source">${r.Source.replace('Internet Movie Database', 'IMDb')}</div>
                    <div class="rating-value">${r.Value}</div>
                </div>
            `;
        });
        ratingsHtml += '</div>';
    }

    modalContent.innerHTML = `
        <div class="modal-poster">
            <img src="${poster}" alt="${movie.Title}">
        </div>
        <div class="modal-details">
            <h2>${movie.Title}</h2>
            <div class="modal-meta">
                <span class="tag accent">${movie.Year}</span>
                ${movie.Rated && movie.Rated !== 'N/A' ? `<span class="tag">${movie.Rated}</span>` : ''}
                ${movie.Runtime && movie.Runtime !== 'N/A' ? `<span class="tag">${movie.Runtime}</span>` : ''}
                ${genreTags}
            </div>
            ${makeInfoRow('Director', movie.Director)}
            ${makeInfoRow('Writer', movie.Writer)}
            ${makeInfoRow('Actors', movie.Actors)}
            ${makeInfoRow('Language', movie.Language)}
            ${makeInfoRow('Country', movie.Country)}
            ${movie.Plot && movie.Plot !== 'N/A' ? `<div class="modal-plot">${movie.Plot}</div>` : ''}
            ${ratingsHtml}
        </div>
    `;
}

/**
 * Helper: creates a label-value row for the modal, skips N/A values
 */
function makeInfoRow(label, value) {
    if (!value || value === 'N/A') return '';
    return `
        <div class="modal-info-row">
            <span class="label">${label}</span>
            <span class="value">${value}</span>
        </div>
    `;
}

function closeModal() {
    modalOverlay.classList.remove('active');
    document.body.style.overflow = '';
}

// ========== SEARCH HISTORY ==========

/**
 * Adds a search term to history, stored in localStorage
 * Keeps max 20 items, no duplicates
 */
function addToHistory(query) {
    let history = JSON.parse(localStorage.getItem('searchHistory') || '[]');

    // Remove duplicate if exists
    history = history.filter(item => item.toLowerCase() !== query.toLowerCase());

    // Add to beginning
    history.unshift(query);

    // Keep only last 20
    if (history.length > 20) history = history.slice(0, 20);

    localStorage.setItem('searchHistory', JSON.stringify(history));
    loadHistory();
}

/**
 * Loads search history from localStorage and renders it in sidebar
 */
function loadHistory() {
    const history = JSON.parse(localStorage.getItem('searchHistory') || '[]');

    if (history.length === 0) {
        historyList.innerHTML = '<li style="cursor:default; opacity:0.4;">No searches yet</li>';
        return;
    }

    historyList.innerHTML = history.map(term =>
        `<li onclick="searchFromHistory('${term.replace(/'/g, "\\'")}')">${term}</li>`
    ).join('');
}

/**
 * Triggers a search from a history item click
 */
function searchFromHistory(query) {
    searchInput.value = query;
    yearFilter.value = '';
    typeFilter.value = '';
    performSearch();
    // Close sidebar on mobile
    sidebar.classList.remove('open');
}

function clearHistory() {
    localStorage.removeItem('searchHistory');
    loadHistory();
}

// ========== LAST SEARCH PERSISTENCE ==========

/**
 * Saves the current search state to localStorage
 * This way, refreshing the page restores the last view
 */
function saveLastSearch(query, year, type, page) {
    localStorage.setItem('lastSearch', JSON.stringify({ query, year, type, page }));
}

/**
 * On page load, restores the last search if one exists
 */
function restoreLastSearch() {
    const saved = localStorage.getItem('lastSearch');
    if (!saved) return;

    try {
        const { query, year, type, page } = JSON.parse(saved);
        if (query) {
            searchInput.value = query;
            yearFilter.value = year || '';
            typeFilter.value = type || '';
            performSearch(page || 1);
        }
    } catch (e) {
        // Invalid data, ignore
    }
}

// ========== LOADER ==========
function showLoader() {
    loader.classList.add('active');
}

function hideLoader() {
    loader.classList.remove('active');
}
