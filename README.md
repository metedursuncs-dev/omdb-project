# CineSearch — Movie Explorer

A single page application that lets users search and explore movie details using the OMDB API.

## Live Demo

[https://metedursuncs-dev.github.io/omdb-project/](https://metedursuncs-dev.github.io/omdb-project/)

## Features

- **Movie Search** with year and type filters
- **Detailed View** — click any movie card to see full details (director, cast, plot, ratings)
- **Search History** — sidebar keeps track of past searches
- **Persistent State** — last search is restored on page refresh via localStorage
- **Response Caching** — repeated searches don't trigger extra API calls
- **Pagination** — browse through large result sets
- **Responsive Design** — works on desktop, tablet, and mobile
- **Error Handling** — clear messages for failed searches and network errors

## Tech Stack

HTML, CSS, JavaScript (vanilla — no frameworks)

## How to Run Locally

1. Clone the repo
2. Open `index.html` in a browser (or use VS Code Live Server)
