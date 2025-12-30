# Yahoo Mail Filter - Dividend Tracker

A Nuxt.js application that connects to Yahoo Mail via IMAP to filter and track dividend emails from Wealthsimple. The app extracts dividend information (Account, Amount, Symbol) and provides comprehensive analytics and filtering capabilities.

## Features

### Email Filtering & Management
- Connect to Yahoo Mail via IMAP
- **Advanced Filtering**:
  - Filter by sender email
  - Filter by subject
  - Filter by unread status
  - **Date range filters**: This Month, Last 30/60/90 Days, Custom Date Range
- **Email Management**:
  - **Bulk Delete**: Select multiple emails and delete them at once
  - **HTML Preview**: View full HTML content of emails in a modal
  - **Keyboard Navigation**: Use arrow keys to navigate emails, Enter to preview, Delete to remove selected
  - **Load More**: Pagination support to load additional emails
- View email previews with date and sender information
- Select all emails with a single checkbox

### Dividend Tracking
- **Automatic Extraction**: Parses dividend emails and extracts:
  - Account type (TFSA, RRSP, Non-registered, etc.)
  - Dividend amount
  - Stock symbol
- **Dashboard Analytics**:
  - Monthly total dividends
  - Weekly total dividends
  - Quarterly total dividends
- **Summary Statistics**:
  - Total dividend count
  - Average dividend amount
  - Largest single dividend
  - Most frequent symbol
- **Advanced Filtering**:
  - Date range filters (This Month, Last 30/60/90 Days, Custom Range)
  - Filter by account type
  - Filter by stock symbol
  - Sort by date, amount, symbol, or account
- **Aggregated Views**: Dividends grouped by date with daily totals
- **Filtered Totals**: Shows total value of filtered results

## How to Use

### Initial Setup

1. **Install Dependencies**:
   ```bash
   yarn install
   # or
   npm install
   ```

2. **Start Development Server**:
   ```bash
   yarn dev
   # or
   npm run dev
   ```

3. **Access the Application**:
   Open `http://localhost:3000` in your browser

### Using the App

1. **Login**:
   - Enter your Yahoo email address
   - Enter your password or App Password (recommended)
   - Click "Connect"
   - **Note**: For better security, use an App Password from Yahoo Account Security settings

2. **View All Emails**:
   - Click the "All Emails" tab
   - Expand the filter panel to access all filtering options
   - **Filter Options**:
     - Select date range (This Month, Last 30/60/90 Days, or Custom Range)
     - Enter sender email to filter
     - Enter subject keywords
     - Check "Unread only" to show only unread emails
   - Click "Apply Filter" to search
   - **Email Actions**:
     - **Select Emails**: Check individual emails or use "Select All"
     - **Delete**: Click "Delete Selected" to remove multiple emails at once
     - **Preview**: Click "Preview HTML" on any email to view full content
     - **Navigate**: Use ↑/↓ arrow keys to navigate, Enter to preview, Delete key to remove selected
   - **Load More**: Click "Load More" button to fetch additional emails

3. **View Dividends**:
   - Click the "Dividends" tab
   - Click "Refresh Dividends" to fetch dividend emails
   - View dashboard totals and summary statistics
   - Use filters to narrow down results:
     - Select date range (This Month, Last 30/60/90 Days, or Custom)
     - Filter by account type
     - Filter by stock symbol
     - Sort results by various criteria
   - View filtered total at the top of the list

## Technical Details

### Architecture
- **Frontend**: Nuxt.js 4 with Vue 3
- **Backend**: Nuxt server API routes
- **Email Protocol**: IMAP (via `imap` package)
- **Email Parsing**: `mailparser` for HTML/text extraction

### API Endpoints

#### `POST /api/emails`
Fetches emails from Yahoo Mail inbox with optional filtering and pagination.

**Request Body**:
```json
{
  "email": "your-email@yahoo.com",
  "password": "your-password",
  "filter": {
    "from": "optional-sender@example.com",
    "subject": "optional-subject",
    "unseen": false,
    "dateRange": {
      "start": "2025-01-01",
      "end": "2025-01-31"
    },
    "limit": 20,
    "offset": 0
  }
}
```

**Response**:
```json
{
  "emails": [
    {
      "uid": 12345,
      "from": "sender@example.com",
      "subject": "Email Subject",
      "date": "2025-01-01T00:00:00.000Z",
      "text": "Email text preview...",
      "html": "<html>...</html>"
    }
  ],
  "total": 100,
  "hasMore": true
}
```

#### `DELETE /api/emails`
Deletes one or more emails from Yahoo Mail inbox.

**Request Body**:
```json
{
  "email": "your-email@yahoo.com",
  "password": "your-password",
  "emailUids": [12345, 12346, 12347]
}
```

**Response**:
```json
{
  "success": true,
  "deleted": 3
}
```

#### `POST /api/dividends`
Fetches and parses dividend emails from Wealthsimple.

**Request Body**:
```json
{
  "email": "your-email@yahoo.com",
  "password": "your-password"
}
```

**Response**:
```json
{
  "dividends": [
    {
      "date": "2025-01-01",
      "records": [
        {
          "account": "TFSA",
          "amount": 10.50,
          "symbol": "AAPL",
          "date": "2025-01-01T00:00:00.000Z"
        }
      ],
      "totalAmount": 10.50
    }
  ]
}
```

### Data Extraction

The app uses regex patterns to extract dividend information from HTML emails:

- **Account**: Extracts from `Account: <strong>...</strong>` or `Account: <b>...</b>`
- **Amount**: Extracts from `Amount: <strong>$X.XX</strong>` or `Amount: <b>$X.XX</b>`
- **Symbol**: Extracts from `Symbol: <strong>...</strong>` or `From: <b>...</b>` (handles both formats)

The extraction handles:
- Both `<strong>` and `<b>` HTML tags
- `<br>` tags within content
- Missing Account field (defaults to "Unknown")
- Alternative "From:" label for Symbol field
- Various currency formats (USD, CAD, or no currency suffix)

### IMAP Configuration

- **Host**: `imap.mail.yahoo.com`
- **Port**: `993`
- **Security**: TLS enabled
- **Search**: Filters emails by subject "You earned a dividend"

### Frontend Features

- **Reactive Filtering**: All filters use Vue computed properties for real-time updates
- **Client-Side Processing**: Filtering, sorting, and aggregation done in browser
- **Responsive Design**: Mobile-friendly layout with collapsible filter panels
- **Date Calculations**: Weekly (Monday-Sunday), Monthly, and Quarterly aggregations
- **Email Management**:
  - Bulk selection with checkboxes
  - Keyboard navigation (Arrow keys, Enter, Delete)
  - HTML preview modal
  - Pagination with "Load More" functionality
  - Date range filtering similar to dividends tab

## Requirements

- Node.js 18+ 
- Yahoo Mail account with IMAP access enabled
- App Password (recommended) or account password

## Security Notes

- **Credentials**: Email and password are sent to the server for IMAP authentication
- **No Storage**: Credentials are not stored; only used for session connection
- **App Passwords**: Yahoo App Passwords are recommended over account passwords
- **TLS**: All IMAP connections use TLS encryption

## Development

### Project Structure
```
├── app/
│   └── app.vue          # Main application component
├── server/
│   └── api/
│       ├── emails.post.js    # Email fetching endpoint
│       └── dividends.post.js # Dividend parsing endpoint
├── public/              # Static assets
└── nuxt.config.ts       # Nuxt configuration
```

### Build for Production

```bash
yarn build
# or
npm run build
```

### Preview Production Build

```bash
yarn preview
# or
npm run preview
```

## Keyboard Shortcuts (Emails Tab)

- **↑/↓ Arrow Keys**: Navigate between emails
- **Enter**: Preview the currently selected email
- **Delete**: Delete all selected emails (after confirmation)

## Troubleshooting

- **Connection Issues**: Verify IMAP is enabled in Yahoo Mail settings
- **Authentication Errors**: Use an App Password instead of account password
- **Missing Dividends**: Check that emails have subject "You earned a dividend"
- **Extraction Failures**: Check server console logs for HTML snippets of failed extractions
- **Email Deletion Fails**: Ensure emails have valid UIDs (refresh the email list)
- **Keyboard Navigation Not Working**: Click on the emails list area to focus it first

## License

This project is for personal use.
