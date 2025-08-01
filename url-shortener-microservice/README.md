# Affordmed - HTTP/URL Shortener Microservice

This is a standalone microservice designed to shorten long URLs, track clicks, and redirect users. It's built with Node.js, Express.js, and MongoDB.

## Features

-   **Shorten URLs**: Create unique, short codes for long URLs.
    -   **Custom Short Codes**: Optionally provide your own short code (must be unique).
    -   **URL Expiry**: Optionally set an expiry duration (in minutes) for shortened URLs.
    -   **Source Tracking**: Optionally provide a source identifier for the URL.
-   **Redirect**: Redirect users from the short URL to the original long URL. Expired URLs will lead to a 404 page.
-   **Click Tracking**: Automatically track the number of times a shortened URL is accessed.
-   **URL Details**: API endpoint to retrieve comprehensive details (original URL, clicks, creation date, expiry date, source) of a shortened URL.
-   **Overall Statistics**: API endpoint to get aggregate statistics like total URLs shortened and total clicks.
-   **Detailed Raw Data**: An API endpoint to retrieve a list of all shortened URLs with their full details.
-   **Simple Frontend**: A basic HTML/CSS/JS interface to interact with the microservice, including the ability to shorten up to 5 URLs simultaneously, check details, and view statistics.

## Technology Stack

-   **Backend**: Node.js, Express.js
-   **Database**: MongoDB
-   **Short Code Generation**: `shortid` library

## Prerequisites

Before running this microservice, ensure you have the following installed:

-   Node.js (v14 or higher)
-   MongoDB (v4.4 or higher)
-   npm (Node Package Manager)

## Installation & Setup

1.  **Clone the repository** (if you haven't already, or navigate to the microservice directory if it's part of a larger project):
    \`\`\`bash
    git clone <repository-url>
    cd url-shortener-microservice # Or the specific directory for this microservice
    \`\`\`

2.  **Install dependencies**:
    \`\`\`bash
    npm install
    \`\`\`

3.  **Start MongoDB**:
    Ensure your MongoDB instance is running or accessible via your Atlas connection string.

4.  **Environment Variables** (Optional)
    Create a `.env` file in the root directory of this microservice if you want to customize the port or MongoDB URI:
    \`\`\`
    PORT=3001
    MONGODB_URI=mongodb+srv://avi_2527:Bhargavi_2527@cluster1.bqpce.mongodb.net/urlshortener?retryWrites=true&w=majority&appName=Cluster1
    \`\`\`

5.  **Start the application**:
    \`\`\`bash
    # For development (with nodemon for auto-restarts)
    npm run dev
    
    # For production
    npm start
    \`\`\`

6.  **Access the microservice**:
    Open your browser and navigate to: `http://localhost:3001` (or your configured PORT).

## API Endpoints

### 1. Shorten a URL

-   **Endpoint**: `POST /api/shorten`
-   **Request Body**:
    \`\`\`json
    \{
      "url": "https://www.example.com/your/very/long/url/here",
      "short": "my-unique-code", // Optional: custom short code
      "expiry": 60, // Optional: duration in minutes (e.g., 60 for 1 hour)
      "source": "marketing-campaign" // Optional
    \}
    \`\`\`
-   **Response (Success 200)**:
    \`\`\`json
    \{
      "short_url": "http://localhost:3001/abcXYZ"
    \}
    \`\`\`
-   **Response (Error 400/409)**:
    \`\`\`json
    \{
      "error": "Long URL is required"
    \}
    \`\`\`
    or
    \`\`\`json
    \{
      "error": "Invalid URL format"
    \}
    \`\`\`
    or
    \`\`\`json
    \{
      "error": "Custom short code already in use"
    \}
    \`\`\`

### 2. Redirect from Shortened URL

-   **Endpoint**: `GET /:shortCode`
-   **Example**: `http://localhost:3001/abcXYZ`
-   **Behavior**: Redirects to the `originalUrl` associated with `abcXYZ`. Increments the click count. If the URL has expired, it will serve the `public/404.html` page.
-   **Error (404)**: If the `shortCode` is not found or has expired, it will serve the `public/404.html` page.

### 3. Get URL Details (Analytics)

-   **Endpoint**: `GET /api/shorten/:shortCode/details`
-   **Example**: `GET http://localhost:3001/api/shorten/abcXYZ/details`
-   **Response (Success 200)**:
    \`\`\`json
    \{
      "original_url": "https://www.example.com/your/very/long/url/here",
      "short_url": "http://localhost:3001/abcXYZ",
      "clicks": 15,
      "created_at": "2025-08-01T10:00:00.000Z",
      "expiryDate": "2025-08-01T11:00:00.000Z", // Will be null if no expiry
      "source": "marketing-campaign" // Will be null if no source
    \}
    \`\`\`
-   **Response (Error 404)**:
    \`\`\`json
    \{
      "error": "Short URL not found"
    \}
    \`\`\`

### 4. Get Overall URL Shortener Statistics

-   **Endpoint**: `GET /api/shorten/statistics`
-   **Response (Success 200)**:
    \`\`\`json
    \{
      "totalUrls": 123,
      "totalClicks": 4567,
      "urlsCreatedLast7Days": 50
    \}
    \`\`\`

### 5. Get All Shortened URLs (Detailed Raw Data)

-   **Endpoint**: `GET /api/shorten/all-urls`
-   **Response (Success 200)**:
    \`\`\`json
    [
      \{
        "original_url": "https://www.example.com/long-url-1",
        "short_url": "http://localhost:3001/short1",
        "clicks": 10,
        "created_at": "2025-07-28T10:00:00.000Z",
        "expiryDate": null,
        "source": "campaign-A"
      \},
      \{
        "original_url": "https://another.example.com/very-long-path-2",
        "short_url": "http://localhost:3001/short2",
        "clicks": 5,
        "created_at": "2025-07-29T11:30:00.000Z",
        "expiryDate": "2025-08-05T11:30:00.000Z",
        "source": "social-media"
      \}
    ]
    \`\`\`

## Database Schema

### ShortUrl Collection
\`\`\`javascript
\{
  originalUrl: String (required),
  shortCode: String (required, unique),
  clicks: Number (default: 0),
  createdAt: Date (default: Date.now),
  expiryDate: Date (optional),
  source: String (optional)
\}
\`\`\`

## Development

To contribute to this microservice:

1.  Fork the repository.
2.  Create a feature branch.
3.  Make your changes.
4.  Test thoroughly.
5.  Submit a pull request.

## Troubleshooting

-   **MongoDB Connection Error**: Ensure MongoDB is running or your Atlas connection string is correct and accessible.
-   **Port Already in Use**: Change the `PORT` environment variable or kill the process using the port.

## License

This project is licensed under the MIT License.
