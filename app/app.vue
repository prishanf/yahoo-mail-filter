<template>
  <div class="container">
    <h1>Yahoo Mail Filter</h1>
    
    <div class="login-form" v-if="!isLoggedIn">
      <h2>Login to Yahoo Mail</h2>
      <input 
        v-model="credentials.email" 
        type="email" 
        placeholder="Yahoo Email"
        @keyup.enter="fetchEmails"
      />
      <input 
        v-model="credentials.password" 
        type="password" 
        placeholder="Password or App Password"
        @keyup.enter="fetchEmails"
      />
      <button @click="fetchEmails" :disabled="loading">
        {{ loading ? 'Connecting...' : 'Connect' }}
      </button>
      <p class="note">Note: Use an App Password from Yahoo Account Security settings for better security</p>
    </div>

    <div class="filter-section" v-if="isLoggedIn">
      <div class="tabs">
        <button 
          @click="activeTab = 'emails'" 
          :class="{ active: activeTab === 'emails' }"
          class="tab-button"
        >
          All Emails
        </button>
        <button 
          @click="activeTab = 'dividends'; fetchDividends()" 
          :class="{ active: activeTab === 'dividends' }"
          class="tab-button"
        >
          Dividends
        </button>
      </div>

      <div v-if="activeTab === 'emails'">
        <div class="email-filters-panel">
          <div class="filters-header" @click="emailFiltersExpanded = !emailFiltersExpanded">
            <h3>Filter Emails</h3>
            <span class="expand-icon">{{ emailFiltersExpanded ? '▼' : '▶' }}</span>
            <span v-if="hasActiveEmailFilters" class="active-filters-badge">{{ activeEmailFiltersCount }}</span>
          </div>
          
          <div v-show="emailFiltersExpanded" class="filters-content">
            <!-- Date Range Filter -->
            <div class="filter-group">
              <label>Date Range:</label>
              <div class="date-filter-buttons">
                <button 
                  v-for="option in emailDateFilterOptions" 
                  :key="option.value"
                  @click="selectEmailDateFilter(option.value)"
                  :class="{ active: emailDateFilter === option.value }"
                  class="filter-button"
                >
                  {{ option.label }}
                </button>
              </div>
              <div v-if="emailDateFilter === 'custom'" class="custom-date-range">
                <input type="date" v-model="emailCustomStartDate" />
                <span>to</span>
                <input type="date" v-model="emailCustomEndDate" />
              </div>
            </div>

            <!-- Other Filters -->
            <div class="filter-group">
              <input 
                v-model="filter.from" 
                type="text" 
                placeholder="Filter by sender email"
                class="filter-input"
              />
            </div>
            <div class="filter-group">
              <input 
                v-model="filter.subject" 
                type="text" 
                placeholder="Filter by subject"
                class="filter-input"
              />
            </div>
            <div class="filter-group">
              <label>
                <input type="checkbox" v-model="filter.unseen" />
                Unread only
              </label>
            </div>
            <div class="filter-actions">
              <button @click="fetchEmails" :disabled="loading">Apply Filter</button>
              <button @click="clearEmailFilters" class="clear-filters-btn">Clear Filters</button>
              <button @click="logout">Logout</button>
            </div>
          </div>
        </div>
      </div>

      <div v-if="activeTab === 'dividends'">
        <div class="filters">
          <button @click="fetchDividends" :disabled="loading">
            {{ loading ? 'Loading...' : 'Refresh Dividends' }}
          </button>
          <button @click="logout">Logout</button>
        </div>
      </div>
    </div>

    <div class="error" v-if="error">{{ error }}</div>

    <!-- Emails Tab Content -->
    <div v-if="activeTab === 'emails'" @keydown="handleEmailKeyNavigation">
      <div class="emails-list" v-if="emails.length > 0">
        <div class="emails-header">
          <h2>
            Emails 
            <span class="count-badge">
              ({{ emails.length }}{{ emailTotal > emails.length ? ` of ${emailTotal}` : '' }})
            </span>
          </h2>
          <div class="email-actions">
            <button 
              v-if="selectedEmails.length > 0" 
              @click="deleteSelectedEmails" 
              :disabled="loading"
              class="delete-btn"
            >
              Delete Selected ({{ selectedEmails.length }})
            </button>
            <button 
              v-if="selectedEmails.length > 0" 
              @click="selectedEmails = []" 
              class="clear-selection-btn"
            >
              Clear Selection
            </button>
            <label class="select-all-label">
              <input 
                type="checkbox" 
                :checked="allEmailsSelected" 
                @change="toggleSelectAll"
              />
              Select All
            </label>
          </div>
        </div>
        
        <div 
          v-for="(email, index) in emails" 
          :key="email.uid || index" 
          :class="['email-card', { 'selected': isEmailSelected(email), 'active': selectedEmailIndex === index }]"
          @click="selectEmailIndex(index)"
        >
          <div class="email-checkbox">
            <input 
              type="checkbox" 
              :checked="isEmailSelected(email)"
              @click.stop
              @change="toggleEmailSelection(email)"
            />
          </div>
          <div class="email-content">
            <div class="email-header">
              <strong>From:</strong> {{ email.from }}
            </div>
            <div class="email-subject">
              <strong>Subject:</strong> {{ email.subject }}
            </div>
            <div class="email-date">
              {{ formatDate(email.date) }}
            </div>
            <div class="email-preview">
              {{ email.text }}...
            </div>
            <div class="email-actions-inline">
              <button @click.stop="previewEmail(email)" class="preview-btn">Preview HTML</button>
            </div>
          </div>
        </div>
        
        <div v-if="hasMoreEmails" class="load-more-section">
          <button @click="loadMoreEmails" :disabled="loading" class="load-more-btn">
            {{ loading ? 'Loading...' : `Load More (${emailTotal - emails.length} remaining)` }}
          </button>
        </div>
      </div>

      <div v-else-if="isLoggedIn && !loading && activeTab === 'emails'" class="no-emails">
        No emails found with current filters
      </div>
    </div>

    <!-- Email HTML Preview Modal -->
    <div v-if="previewEmailData" class="modal-overlay" @click="previewEmailData = null">
      <div class="modal-content" @click.stop>
        <div class="modal-header">
          <h3>Email Preview</h3>
          <button @click="previewEmailData = null" class="modal-close">×</button>
        </div>
        <div class="modal-body">
          <div class="email-preview-info">
            <div><strong>From:</strong> {{ previewEmailData.from }}</div>
            <div><strong>Subject:</strong> {{ previewEmailData.subject }}</div>
            <div><strong>Date:</strong> {{ formatDate(previewEmailData.date) }}</div>
          </div>
          <div class="email-html-preview" v-html="previewEmailData.html"></div>
        </div>
      </div>
    </div>

    <!-- Dividends Tab Content -->
    <div v-if="activeTab === 'dividends'">
      <!-- Dashboard -->
      <div v-if="dividends.length > 0" class="dashboard-section">
        <h2>Dashboard</h2>
        <div class="dashboard-cards">
          <div class="dashboard-card">
            <div class="dashboard-label">Monthly Total</div>
            <div class="dashboard-value">${{ monthlyTotal.toFixed(2) }} USD</div>
          </div>
          <div class="dashboard-card">
            <div class="dashboard-label">Weekly Total</div>
            <div class="dashboard-value">${{ weeklyTotal.toFixed(2) }} USD</div>
          </div>
          <div class="dashboard-card">
            <div class="dashboard-label">Quarterly Total</div>
            <div class="dashboard-value">${{ quarterlyTotal.toFixed(2) }} USD</div>
          </div>
        </div>
      </div>

      <!-- Summary Statistics -->
      <div v-if="dividends.length > 0" class="summary-section">
        <h3>Summary Statistics</h3>
        <div class="summary-grid">
          <div class="summary-item">
            <span class="summary-label">Total Dividends:</span>
            <span class="summary-value">{{ totalDividendCount }}</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Average Amount:</span>
            <span class="summary-value">${{ averageDividend.toFixed(2) }} USD</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Largest Dividend:</span>
            <span class="summary-value">${{ largestDividend.toFixed(2) }} USD</span>
          </div>
          <div class="summary-item">
            <span class="summary-label">Most Frequent Symbol:</span>
            <span class="summary-value">{{ mostFrequentSymbol }}</span>
          </div>
        </div>
      </div>

      <!-- Filters Panel -->
      <div v-if="dividends.length > 0" class="filters-panel">
        <div class="filters-header" @click="filtersExpanded = !filtersExpanded">
          <h3>Filters</h3>
          <span class="expand-icon">{{ filtersExpanded ? '▼' : '▶' }}</span>
          <span v-if="hasActiveFilters" class="active-filters-badge">{{ activeFiltersCount }}</span>
        </div>
        
        <div v-show="filtersExpanded" class="filters-content">
          <!-- Date Filter -->
          <div class="filter-group">
            <label>Date Range:</label>
            <div class="date-filter-buttons">
              <button 
                v-for="option in dateFilterOptions" 
                :key="option.value"
                @click="selectDateFilter(option.value)"
                :class="{ active: dateFilter === option.value }"
                class="filter-button"
              >
                {{ option.label }}
              </button>
            </div>
            <div v-if="dateFilter === 'custom'" class="custom-date-range">
              <input type="date" v-model="customStartDate" />
              <span>to</span>
              <input type="date" v-model="customEndDate" />
            </div>
          </div>

          <!-- Account Filter -->
          <div class="filter-group">
            <label>Account:</label>
            <select v-model="selectedAccount" class="filter-select">
              <option value="">All Accounts</option>
              <option v-for="account in availableAccounts" :key="account" :value="account">
                {{ account }}
              </option>
            </select>
          </div>

          <!-- Symbol Filter -->
          <div class="filter-group">
            <label>Symbol:</label>
            <select v-model="selectedSymbol" class="filter-select">
              <option value="">All Symbols</option>
              <option v-for="symbol in availableSymbols" :key="symbol" :value="symbol">
                {{ symbol }}
              </option>
            </select>
          </div>

          <!-- Sort Options -->
          <div class="filter-group">
            <label>Sort By:</label>
            <select v-model="sortBy" class="filter-select">
              <option value="date">Date (Newest First)</option>
              <option value="date-asc">Date (Oldest First)</option>
              <option value="amount">Amount (Highest First)</option>
              <option value="amount-asc">Amount (Lowest First)</option>
              <option value="symbol">Symbol (A-Z)</option>
              <option value="account">Account</option>
            </select>
          </div>

          <button @click="clearFilters" class="clear-filters-btn">Clear All Filters</button>
        </div>
      </div>

      <!-- Dividends List -->
      <div class="dividends-list" v-if="filteredDividends.length > 0">
        <div class="dividends-header">
          <h2>
            Dividends Summary 
            <span class="count-badge">
              ({{ filteredDividendCount }} of {{ totalDividendCount }})
            </span>
          </h2>
          <div class="filtered-total">
            <span class="filtered-total-label">Filtered Total:</span>
            <span class="filtered-total-amount">${{ filteredTotalAmount.toFixed(2) }} USD</span>
          </div>
        </div>
        <div v-for="(group, index) in filteredDividends" :key="index" class="dividend-group">
          <div class="dividend-date-header">
            <strong>{{ formatDateOnly(group.date) }}</strong>
            <span class="total-amount">Total: ${{ group.totalAmount.toFixed(2) }} USD</span>
          </div>
          <div class="dividend-records">
            <div v-for="(record, recordIndex) in group.records" :key="recordIndex" class="dividend-record">
              <div class="dividend-field">
                <strong>Account:</strong> {{ record.account }}
              </div>
              <div class="dividend-field">
                <strong>Amount:</strong> ${{ record.amount.toFixed(2) }} USD
              </div>
              <div class="dividend-field">
                <strong>Symbol:</strong> {{ record.symbol }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="isLoggedIn && !loading && activeTab === 'dividends' && dividends.length === 0" class="no-emails">
        No dividend emails found
      </div>
      <div v-else-if="isLoggedIn && !loading && activeTab === 'dividends' && dividends.length > 0 && filteredDividends.length === 0" class="no-emails">
        No dividends match the current filters
      </div>
    </div>
  </div>
</template>

<script setup>
const credentials = ref({
  email: '',
  password: ''
});

const filter = ref({
  from: '',
  subject: '',
  unseen: false
});

const emails = ref([]);
const dividends = ref([]);
const loading = ref(false);
const error = ref('');
const isLoggedIn = ref(false);
const activeTab = ref('emails');

// Email-specific state
const emailTotal = ref(0);
const hasMoreEmails = ref(false);
const emailOffset = ref(0);
const emailLimit = 50;
const selectedEmails = ref([]);
const selectedEmailIndex = ref(-1);
const previewEmailData = ref(null);
const emailFiltersExpanded = ref(true);
const emailDateFilter = ref('all');
const emailCustomStartDate = ref('');
const emailCustomEndDate = ref('');

// Email date filter options
const emailDateFilterOptions = [
  { label: 'All Time', value: 'all' },
  { label: 'This Month', value: 'this-month' },
  { label: 'Last 30 Days', value: '30-days' },
  { label: 'Last 60 Days', value: '60-days' },
  { label: 'Last 90 Days', value: '90-days' },
  { label: 'Custom Range', value: 'custom' }
];

// Filter state
const filtersExpanded = ref(true);
const dateFilter = ref('all');
const customStartDate = ref('');
const customEndDate = ref('');
const selectedAccount = ref('');
const selectedSymbol = ref('');
const sortBy = ref('date');

// Date filter options
const dateFilterOptions = [
  { label: 'All Time', value: 'all' },
  { label: 'This Month', value: 'this-month' },
  { label: 'Last 30 Days', value: '30-days' },
  { label: 'Last 60 Days', value: '60-days' },
  { label: 'Last 90 Days', value: '90-days' },
  { label: 'Custom Range', value: 'custom' }
];

const getEmailDateRange = () => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (emailDateFilter.value) {
    case 'this-month':
      const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: firstDayOfMonth.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
    
    case '30-days':
      const days30 = new Date(today);
      days30.setDate(days30.getDate() - 30);
      return { start: days30.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
    
    case '60-days':
      const days60 = new Date(today);
      days60.setDate(days60.getDate() - 60);
      return { start: days60.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
    
    case '90-days':
      const days90 = new Date(today);
      days90.setDate(days90.getDate() - 90);
      return { start: days90.toISOString().split('T')[0], end: today.toISOString().split('T')[0] };
    
    case 'custom':
      if (emailCustomStartDate.value && emailCustomEndDate.value) {
        return { start: emailCustomStartDate.value, end: emailCustomEndDate.value };
      }
      return null;
    
    default:
      return null;
  }
};

const fetchEmails = async (append = false) => {
  loading.value = true;
  error.value = '';
  
  if (!append) {
    emailOffset.value = 0;
    selectedEmails.value = [];
    selectedEmailIndex.value = -1;
  }
  
  try {
    const dateRange = getEmailDateRange();
    const response = await $fetch('/api/emails', {
      method: 'POST',
      body: {
        email: credentials.value.email,
        password: credentials.value.password,
        filter: {
          ...filter.value,
          dateRange: dateRange,
          limit: emailLimit,
          offset: emailOffset.value
        }
      }
    });
    
    console.log(`Email fetch response: ${response.emails.length} emails, total: ${response.total}, hasMore: ${response.hasMore}, current offset: ${emailOffset.value}`);
    
    if (append) {
      emails.value = [...emails.value, ...response.emails];
      emailOffset.value += response.emails.length;
    } else {
      emails.value = response.emails;
      emailOffset.value = response.emails.length;
    }
    
    emailTotal.value = response.total || response.emails.length;
    hasMoreEmails.value = response.hasMore !== undefined ? response.hasMore : (emailOffset.value < emailTotal.value);
    
    console.log(`After update: ${emails.value.length} emails in list, offset: ${emailOffset.value}, hasMore: ${hasMoreEmails.value}`);
    isLoggedIn.value = true;
  } catch (err) {
    error.value = err.data?.error || 'Failed to fetch emails. Check your credentials.';
    isLoggedIn.value = false;
  } finally {
    loading.value = false;
  }
};

const loadMoreEmails = () => {
  fetchEmails(true);
};

const deleteSelectedEmails = async () => {
  if (selectedEmails.value.length === 0) return;
  
  if (!confirm(`Are you sure you want to delete ${selectedEmails.value.length} email(s)?`)) {
    return;
  }
  
  loading.value = true;
  error.value = '';
  
  try {
    const uids = selectedEmails.value.map(email => email.uid).filter(uid => uid);
    if (uids.length === 0) {
      error.value = 'No valid email UIDs to delete';
      loading.value = false;
      return;
    }
    
    const response = await $fetch('/api/emails', {
      method: 'DELETE',
      body: {
        email: credentials.value.email,
        password: credentials.value.password,
        emailUids: uids
      }
    });
    
    // Remove deleted emails from the list
    emails.value = emails.value.filter(email => !selectedEmails.value.includes(email));
    selectedEmails.value = [];
    selectedEmailIndex.value = -1;
    emailTotal.value -= response.deleted || uids.length;
    
    alert(`Successfully deleted ${response.deleted || uids.length} email(s)`);
  } catch (err) {
    error.value = err.data?.error || 'Failed to delete emails.';
  } finally {
    loading.value = false;
  }
};

const previewEmail = (email) => {
  previewEmailData.value = email;
};

const toggleEmailSelection = (email) => {
  const index = selectedEmails.value.findIndex(e => e.uid === email.uid);
  if (index > -1) {
    selectedEmails.value.splice(index, 1);
  } else {
    selectedEmails.value.push(email);
  }
};

const isEmailSelected = (email) => {
  return selectedEmails.value.some(e => e.uid === email.uid);
};

const toggleSelectAll = (event) => {
  if (event.target.checked) {
    selectedEmails.value = [...emails.value];
  } else {
    selectedEmails.value = [];
  }
};

const allEmailsSelected = computed(() => {
  return emails.value.length > 0 && selectedEmails.value.length === emails.value.length;
});

const selectEmailIndex = (index) => {
  selectedEmailIndex.value = index;
};

const handleEmailKeyNavigation = (event) => {
  if (activeTab.value !== 'emails' || emails.value.length === 0) return;
  
  if (event.key === 'ArrowDown') {
    event.preventDefault();
    selectedEmailIndex.value = Math.min(selectedEmailIndex.value + 1, emails.value.length - 1);
    scrollToEmail(selectedEmailIndex.value);
  } else if (event.key === 'ArrowUp') {
    event.preventDefault();
    selectedEmailIndex.value = Math.max(selectedEmailIndex.value - 1, 0);
    scrollToEmail(selectedEmailIndex.value);
  } else if (event.key === 'Enter' && selectedEmailIndex.value >= 0) {
    event.preventDefault();
    previewEmail(emails.value[selectedEmailIndex.value]);
  } else if (event.key === 'Delete' && selectedEmails.value.length > 0) {
    event.preventDefault();
    deleteSelectedEmails();
  }
};

const scrollToEmail = (index) => {
  nextTick(() => {
    const emailCards = document.querySelectorAll('.email-card');
    if (emailCards[index]) {
      emailCards[index].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
};

const selectEmailDateFilter = (value) => {
  emailDateFilter.value = value;
  if (value !== 'custom') {
    emailCustomStartDate.value = '';
    emailCustomEndDate.value = '';
  }
};

const clearEmailFilters = () => {
  filter.value = {
    from: '',
    subject: '',
    unseen: false
  };
  emailDateFilter.value = 'all';
  emailCustomStartDate.value = '';
  emailCustomEndDate.value = '';
  fetchEmails();
};

const hasActiveEmailFilters = computed(() => {
  return emailDateFilter.value !== 'all' || 
         filter.value.from !== '' || 
         filter.value.subject !== '' ||
         filter.value.unseen;
});

const activeEmailFiltersCount = computed(() => {
  let count = 0;
  if (emailDateFilter.value !== 'all') count++;
  if (filter.value.from !== '') count++;
  if (filter.value.subject !== '') count++;
  if (filter.value.unseen) count++;
  return count;
});

const fetchDividends = async () => {
  loading.value = true;
  error.value = '';
  
  try {
    const response = await $fetch('/api/dividends', {
      method: 'POST',
      body: {
        email: credentials.value.email,
        password: credentials.value.password
      }
    });
    
    dividends.value = response.dividends;
    isLoggedIn.value = true;
  } catch (err) {
    error.value = err.data?.error || 'Failed to fetch dividends. Check your credentials.';
    isLoggedIn.value = false;
  } finally {
    loading.value = false;
  }
};

const logout = () => {
  isLoggedIn.value = false;
  emails.value = [];
  dividends.value = [];
  credentials.value.password = '';
  activeTab.value = 'emails';
};

const formatDate = (date) => {
  return new Date(date).toLocaleString();
};

const formatDateOnly = (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
};

// Get all individual dividend records (flattened)
const allDividendRecords = computed(() => {
  const records = [];
  dividends.value.forEach(group => {
    group.records.forEach(record => {
      records.push({
        ...record,
        date: new Date(record.date)
      });
    });
  });
  return records;
});

// Get available accounts and symbols
const availableAccounts = computed(() => {
  const accounts = new Set();
  allDividendRecords.value.forEach(record => {
    if (record.account) accounts.add(record.account);
  });
  return Array.from(accounts).sort();
});

const availableSymbols = computed(() => {
  const symbols = new Set();
  allDividendRecords.value.forEach(record => {
    if (record.symbol) symbols.add(record.symbol);
  });
  return Array.from(symbols).sort();
});

// Date filter logic
const getDateRange = () => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (dateFilter.value) {
    case 'this-month':
      const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      return { start: firstDayOfMonth, end: today };
    
    case '30-days':
      const days30 = new Date(today);
      days30.setDate(days30.getDate() - 30);
      return { start: days30, end: today };
    
    case '60-days':
      const days60 = new Date(today);
      days60.setDate(days60.getDate() - 60);
      return { start: days60, end: today };
    
    case '90-days':
      const days90 = new Date(today);
      days90.setDate(days90.getDate() - 90);
      return { start: days90, end: today };
    
    case 'custom':
      if (customStartDate.value && customEndDate.value) {
        return {
          start: new Date(customStartDate.value),
          end: new Date(customEndDate.value)
        };
      }
      return null;
    
    default:
      return null; // All time
  }
};

// Filtered dividend records
const filteredRecords = computed(() => {
  let records = [...allDividendRecords.value];
  
  // Date filter
  const dateRange = getDateRange();
  if (dateRange) {
    records = records.filter(record => {
      const recordDate = new Date(record.date);
      recordDate.setHours(0, 0, 0, 0);
      const start = new Date(dateRange.start);
      start.setHours(0, 0, 0, 0);
      const end = new Date(dateRange.end);
      end.setHours(23, 59, 59, 999);
      return recordDate >= start && recordDate <= end;
    });
  }
  
  // Account filter
  if (selectedAccount.value) {
    records = records.filter(record => record.account === selectedAccount.value);
  }
  
  // Symbol filter
  if (selectedSymbol.value) {
    records = records.filter(record => record.symbol === selectedSymbol.value);
  }
  
  // Sort
  const sorted = [...records];
  switch (sortBy.value) {
    case 'date':
      sorted.sort((a, b) => b.date - a.date);
      break;
    case 'date-asc':
      sorted.sort((a, b) => a.date - b.date);
      break;
    case 'amount':
      sorted.sort((a, b) => b.amount - a.amount);
      break;
    case 'amount-asc':
      sorted.sort((a, b) => a.amount - b.amount);
      break;
    case 'symbol':
      sorted.sort((a, b) => a.symbol.localeCompare(b.symbol));
      break;
    case 'account':
      sorted.sort((a, b) => a.account.localeCompare(b.account));
      break;
  }
  
  return sorted;
});

// Group filtered records by date
const filteredDividends = computed(() => {
  const grouped = {};
  
  filteredRecords.value.forEach(record => {
    const date = new Date(record.date);
    const dateKey = date.toISOString().split('T')[0];
    
    if (!grouped[dateKey]) {
      grouped[dateKey] = {
        date: dateKey,
        records: [],
        totalAmount: 0
      };
    }
    
    grouped[dateKey].records.push(record);
    grouped[dateKey].totalAmount += record.amount;
  });
  
  // Convert to array and sort
  const result = Object.values(grouped);
  if (sortBy.value === 'date' || sortBy.value === 'date-asc') {
    result.sort((a, b) => {
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      return sortBy.value === 'date' ? dateB - dateA : dateA - dateB;
    });
  } else {
    result.sort((a, b) => new Date(b.date) - new Date(a.date));
  }
  
  return result;
});

// Total of all filtered dividends
const filteredTotalAmount = computed(() => {
  return filteredRecords.value.reduce((sum, record) => sum + record.amount, 0);
});

// Dashboard calculations (from all data, not filtered)
const monthlyTotal = computed(() => {
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  
  return allDividendRecords.value
    .filter(record => {
      const recordDate = new Date(record.date);
      return recordDate >= firstDayOfMonth && recordDate <= lastDayOfMonth;
    })
    .reduce((sum, record) => sum + record.amount, 0);
});

const weeklyTotal = computed(() => {
  const now = new Date();
  const dayOfWeek = now.getDay();
  const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Monday
  const monday = new Date(now.getFullYear(), now.getMonth(), diff);
  monday.setHours(0, 0, 0, 0);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  
  return allDividendRecords.value
    .filter(record => {
      const recordDate = new Date(record.date);
      return recordDate >= monday && recordDate <= sunday;
    })
    .reduce((sum, record) => sum + record.amount, 0);
});

const quarterlyTotal = computed(() => {
  const now = new Date();
  const quarter = Math.floor(now.getMonth() / 3);
  const firstDayOfQuarter = new Date(now.getFullYear(), quarter * 3, 1);
  const lastDayOfQuarter = new Date(now.getFullYear(), (quarter + 1) * 3, 0, 23, 59, 59);
  
  return allDividendRecords.value
    .filter(record => {
      const recordDate = new Date(record.date);
      return recordDate >= firstDayOfQuarter && recordDate <= lastDayOfQuarter;
    })
    .reduce((sum, record) => sum + record.amount, 0);
});

// Summary statistics (from all data)
const totalDividendCount = computed(() => allDividendRecords.value.length);

const averageDividend = computed(() => {
  if (allDividendRecords.value.length === 0) return 0;
  const total = allDividendRecords.value.reduce((sum, record) => sum + record.amount, 0);
  return total / allDividendRecords.value.length;
});

const largestDividend = computed(() => {
  if (allDividendRecords.value.length === 0) return 0;
  return Math.max(...allDividendRecords.value.map(record => record.amount));
});

const mostFrequentSymbol = computed(() => {
  if (allDividendRecords.value.length === 0) return 'N/A';
  const symbolCounts = {};
  allDividendRecords.value.forEach(record => {
    symbolCounts[record.symbol] = (symbolCounts[record.symbol] || 0) + 1;
  });
  return Object.entries(symbolCounts).sort((a, b) => b[1] - a[1])[0][0];
});

// Filter helpers
const hasActiveFilters = computed(() => {
  return dateFilter.value !== 'all' || 
         selectedAccount.value !== '' || 
         selectedSymbol.value !== '';
});

const activeFiltersCount = computed(() => {
  let count = 0;
  if (dateFilter.value !== 'all') count++;
  if (selectedAccount.value !== '') count++;
  if (selectedSymbol.value !== '') count++;
  return count;
});

const filteredDividendCount = computed(() => {
  return filteredRecords.value.length;
});

// Filter functions
const selectDateFilter = (value) => {
  dateFilter.value = value;
  if (value !== 'custom') {
    customStartDate.value = '';
    customEndDate.value = '';
  }
};

const clearFilters = () => {
  dateFilter.value = 'all';
  customStartDate.value = '';
  customEndDate.value = '';
  selectedAccount.value = '';
  selectedSymbol.value = '';
  sortBy.value = 'date';
};
</script>

<style scoped>
.container {
  max-width: 900px;
  margin: 0 auto;
  padding: 20px;
  font-family: Arial, sans-serif;
}

h1 {
  color: #720e9e;
  text-align: center;
}

.login-form, .filter-section {
  background: #f5f5f5;
  padding: 20px;
  border-radius: 8px;
  margin-bottom: 20px;
}

input[type="email"],
input[type="password"],
input[type="text"] {
  width: 100%;
  padding: 10px;
  margin: 10px 0;
  border: 1px solid #ddd;
  border-radius: 4px;
  box-sizing: border-box;
}

button {
  background: #720e9e;
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  margin: 5px;
}

button:hover:not(:disabled) {
  background: #5a0b7d;
}

button:disabled {
  background: #ccc;
  cursor: not-allowed;
}

.filters {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.error {
  background: #ffebee;
  color: #c62828;
  padding: 10px;
  border-radius: 4px;
  margin: 10px 0;
}

.email-filters-panel {
  margin-bottom: 20px;
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  overflow: hidden;
}

.filter-input {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  box-sizing: border-box;
}

.filter-actions {
  display: flex;
  gap: 10px;
  margin-top: 15px;
}

.emails-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding: 15px;
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.emails-header h2 {
  margin: 0;
  color: #720e9e;
}

.email-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}

.delete-btn {
  background: #dc3545;
  color: white;
}

.delete-btn:hover:not(:disabled) {
  background: #c82333;
}

.clear-selection-btn {
  background: #6c757d;
  color: white;
}

.clear-selection-btn:hover {
  background: #5a6268;
}

.select-all-label {
  display: flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  font-size: 0.9em;
}

.email-card {
  background: white;
  border: 2px solid #ddd;
  border-radius: 8px;
  padding: 15px;
  margin: 10px 0;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  display: flex;
  gap: 15px;
  cursor: pointer;
  transition: all 0.2s;
}

.email-card:hover {
  border-color: #720e9e;
  box-shadow: 0 4px 8px rgba(114, 14, 158, 0.2);
}

.email-card.selected {
  border-color: #720e9e;
  background: #f8f5ff;
}

.email-card.active {
  border-color: #720e9e;
  background: #f0ebff;
  box-shadow: 0 4px 12px rgba(114, 14, 158, 0.3);
}

.email-checkbox {
  display: flex;
  align-items: flex-start;
  padding-top: 2px;
}

.email-checkbox input[type="checkbox"] {
  width: 18px;
  height: 18px;
  cursor: pointer;
}

.email-content {
  flex: 1;
}

.email-header {
  color: #333;
  margin-bottom: 5px;
}

.email-subject {
  font-size: 1.1em;
  margin-bottom: 5px;
  font-weight: 500;
}

.email-date {
  color: #666;
  font-size: 0.9em;
  margin-bottom: 10px;
}

.email-preview {
  color: #555;
  font-size: 0.95em;
  margin-bottom: 10px;
}

.email-actions-inline {
  margin-top: 10px;
}

.preview-btn {
  background: #720e9e;
  color: white;
  padding: 6px 12px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.85em;
}

.preview-btn:hover {
  background: #5a0b7d;
}

.load-more-section {
  text-align: center;
  margin: 30px 0;
}

.load-more-btn {
  background: #720e9e;
  color: white;
  padding: 12px 24px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  font-size: 1em;
}

.load-more-btn:hover:not(:disabled) {
  background: #5a0b7d;
}

/* Modal Styles */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 1000;
  padding: 20px;
}

.modal-content {
  background: white;
  border-radius: 8px;
  max-width: 90%;
  max-height: 90vh;
  width: 800px;
  display: flex;
  flex-direction: column;
  box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
}

.modal-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  border-bottom: 1px solid #ddd;
}

.modal-header h3 {
  margin: 0;
  color: #720e9e;
}

.modal-close {
  background: none;
  border: none;
  font-size: 28px;
  cursor: pointer;
  color: #666;
  padding: 0;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
}

.modal-close:hover {
  background: #f5f5f5;
  color: #333;
}

.modal-body {
  padding: 20px;
  overflow-y: auto;
  flex: 1;
}

.email-preview-info {
  background: #f9f9f9;
  padding: 15px;
  border-radius: 6px;
  margin-bottom: 20px;
}

.email-preview-info div {
  margin-bottom: 8px;
}

.email-preview-info div:last-child {
  margin-bottom: 0;
}

.email-html-preview {
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 15px;
  background: white;
  max-height: 60vh;
  overflow-y: auto;
}

.email-html-preview img {
  max-width: 100%;
  height: auto;
}

.note {
  font-size: 0.85em;
  color: #666;
  margin-top: 10px;
}

.no-emails {
  text-align: center;
  color: #666;
  padding: 40px;
}

.tabs {
  display: flex;
  gap: 10px;
  margin-bottom: 20px;
  border-bottom: 2px solid #ddd;
}

.tab-button {
  background: transparent;
  color: #666;
  padding: 10px 20px;
  border: none;
  border-bottom: 3px solid transparent;
  cursor: pointer;
  font-size: 1em;
  margin: 0;
  transition: all 0.3s;
}

.tab-button:hover {
  color: #720e9e;
  background: rgba(114, 14, 158, 0.05);
}

.tab-button.active {
  color: #720e9e;
  border-bottom-color: #720e9e;
  font-weight: 600;
}

.dividends-list {
  margin-top: 20px;
}

.dividends-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding: 15px;
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.dividends-header h2 {
  margin: 0;
  color: #720e9e;
}

.filtered-total {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 20px;
  background: #f5f5f5;
  border-radius: 6px;
}

.filtered-total-label {
  font-size: 0.95em;
  color: #666;
  font-weight: 500;
}

.filtered-total-amount {
  font-size: 1.3em;
  font-weight: 600;
  color: #720e9e;
}

.dividend-group {
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  padding: 15px;
  margin: 15px 0;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.dividend-date-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 10px;
  margin-bottom: 15px;
  border-bottom: 2px solid #720e9e;
  font-size: 1.2em;
}

.total-amount {
  color: #720e9e;
  font-weight: 600;
  font-size: 1.1em;
}

.dividend-records {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dividend-record {
  background: #f9f9f9;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  padding: 12px;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
}

.dividend-field {
  color: #333;
  font-size: 0.95em;
}

.dividend-field strong {
  color: #720e9e;
  margin-right: 5px;
}

/* Dashboard Styles */
.dashboard-section {
  margin: 20px 0;
  padding: 20px;
  background: #f9f9f9;
  border-radius: 8px;
}

.dashboard-section h2 {
  margin-top: 0;
  color: #720e9e;
}

.dashboard-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 15px;
  margin-top: 15px;
}

.dashboard-card {
  background: white;
  padding: 20px;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  text-align: center;
}

.dashboard-label {
  font-size: 0.9em;
  color: #666;
  margin-bottom: 8px;
}

.dashboard-value {
  font-size: 1.5em;
  font-weight: 600;
  color: #720e9e;
}

/* Summary Statistics */
.summary-section {
  margin: 20px 0;
  padding: 20px;
  background: white;
  border-radius: 8px;
  border: 1px solid #ddd;
}

.summary-section h3 {
  margin-top: 0;
  color: #720e9e;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 15px;
  margin-top: 15px;
}

.summary-item {
  display: flex;
  justify-content: space-between;
  padding: 12px;
  background: #f9f9f9;
  border-radius: 6px;
}

.summary-label {
  color: #666;
  font-size: 0.9em;
}

.summary-value {
  font-weight: 600;
  color: #333;
}

/* Filters Panel */
.filters-panel {
  margin: 20px 0;
  background: white;
  border: 1px solid #ddd;
  border-radius: 8px;
  overflow: hidden;
}

.filters-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 15px 20px;
  background: #f5f5f5;
  cursor: pointer;
  user-select: none;
}

.filters-header:hover {
  background: #eeeeee;
}

.filters-header h3 {
  margin: 0;
  color: #720e9e;
  flex: 1;
}

.expand-icon {
  margin-left: 10px;
  color: #666;
}

.active-filters-badge {
  background: #720e9e;
  color: white;
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 0.8em;
  margin-left: 10px;
}

.filters-content {
  padding: 20px;
  border-top: 1px solid #ddd;
}

.filter-group {
  margin-bottom: 20px;
}

.filter-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 600;
  color: #333;
}

.date-filter-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}

.filter-button {
  background: #f5f5f5;
  color: #333;
  padding: 8px 16px;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  font-size: 0.9em;
  transition: all 0.2s;
}

.filter-button:hover {
  background: #eeeeee;
}

.filter-button.active {
  background: #720e9e;
  color: white;
  border-color: #720e9e;
}

.custom-date-range {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.custom-date-range input[type="date"] {
  padding: 8px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.9em;
}

.filter-select {
  width: 100%;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 4px;
  font-size: 0.95em;
  background: white;
  cursor: pointer;
}

.clear-filters-btn {
  background: #dc3545;
  color: white;
  padding: 10px 20px;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  margin-top: 10px;
  width: 100%;
}

.clear-filters-btn:hover {
  background: #c82333;
}

.count-badge {
  font-size: 0.8em;
  color: #666;
  font-weight: normal;
}

@media (max-width: 768px) {
  .dashboard-cards {
    grid-template-columns: 1fr;
  }
  
  .summary-grid {
    grid-template-columns: 1fr;
  }
  
  .date-filter-buttons {
    flex-direction: column;
  }
  
  .filter-button {
    width: 100%;
  }
  
  .dividends-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 15px;
  }
  
  .filtered-total {
    width: 100%;
    justify-content: space-between;
  }
}
</style>