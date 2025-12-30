import Imap from 'imap';
import { simpleParser } from 'mailparser';

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { email, password } = body;

  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: email,
      password: password,
      host: 'imap.mail.yahoo.com',
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    });

    const dividendEmails = [];

    imap.once('ready', () => {
      imap.openBox('INBOX', true, (err, box) => {
        if (err) {
          reject({ error: err.message });
          return;
        }

        // Search for emails with subject "You earned a dividend"
        const searchCriteria = [['SUBJECT', 'You earned a dividend']];

        imap.search(searchCriteria, (err, results) => {
          if (err || !results || results.length === 0) {
            imap.end();
            resolve({ dividends: [] });
            return;
          }

          console.log(`Found ${results.length} dividend emails`);

          // Fetch all matching emails
          const fetch = imap.fetch(results, {
            bodies: '',
            struct: true
          });

          const parsePromises = [];

          fetch.on('message', (msg, seqno) => {
            const parsePromise = new Promise((resolveParse) => {
              let resolved = false;
              let hasBody = false;
              
              msg.on('body', (stream, info) => {
                hasBody = true;
                simpleParser(stream, (err, parsed) => {
                  if (!err && parsed && parsed.html) {
                    const html = parsed.html;
                    
                    // Extract Account - handle both <strong> and <b> tags, with <br> tags (optional field)
                    let accountMatch = html.match(/Account:\s*<(?:strong|b)[^>]*>(.*?)<\/(?:strong|b)>/is);
                    let account = 'Unknown'; // Default value if not found
                    if (accountMatch) {
                      // Remove HTML tags and clean up whitespace
                      account = accountMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
                    }
                    
                    // Extract Amount - handle both <strong> and <b> tags, with/without currency
                    let amountMatch = html.match(/Amount:\s*<(?:strong|b)[^>]*>(.*?)<\/(?:strong|b)>/is);
                    let amount = null;
                    
                    if (amountMatch) {
                      // Extract the content and remove HTML tags
                      let amountText = amountMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
                      // Match dollar amount (handles $X.XX USD, $X.XX CAD, or just $X.XX)
                      const dollarMatch = amountText.match(/\$([\d.]+)/);
                      if (dollarMatch) {
                        amount = parseFloat(dollarMatch[1]);
                      } else {
                        // Try to match just the number if no $ sign
                        const numMatch = amountText.match(/([\d.]+)/);
                        if (numMatch) {
                          amount = parseFloat(numMatch[1]);
                        }
                      }
                    }
                    
                    // Fallback: try to find amount pattern anywhere after "Amount:" (handles both tags)
                    if (amount === null) {
                      const fallbackMatch = html.match(/Amount:\s*[^<]*\$([\d.]+)/i);
                      if (fallbackMatch) {
                        amount = parseFloat(fallbackMatch[1]);
                      }
                    }
                    
                    // Extract Symbol - handle both <strong> and <b> tags, with <br> tags
                    // Also handle "From:" as an alternative to "Symbol:"
                    let symbolMatch = html.match(/Symbol:\s*<(?:strong|b)[^>]*>(.*?)<\/(?:strong|b)>/is) ||
                                      html.match(/From:\s*<(?:strong|b)[^>]*>(.*?)<\/(?:strong|b)>/is);
                    let symbol = null;
                    if (symbolMatch) {
                      // Remove HTML tags and clean up whitespace
                      symbol = symbolMatch[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
                    }
                    
                    // Debug logging for failed extractions
                    if (amount === null || !symbol) {
                      // Extract a snippet of HTML around "Amount:" for debugging
                      const amountIndex = html.indexOf('Amount:');
                      const htmlSnippet = amountIndex !== -1 
                        ? html.substring(Math.max(0, amountIndex - 50), Math.min(html.length, amountIndex + 200))
                        : 'Amount: not found';
                      
                      console.log(`Failed to extract - Account: ${account}, Amount: ${amount}, Symbol: ${symbol}`);
                      console.log(`HTML snippet around Amount: ${htmlSnippet.substring(0, 300)}`);
                    }
                    
                    // Only add if we successfully extracted Amount and Symbol (Account is optional)
                    if (amount !== null && symbol) {
                      dividendEmails.push({
                        date: parsed.date,
                        account,
                        amount,
                        symbol
                      });
                    }
                  }
                  
                  if (!resolved) {
                    resolved = true;
                    resolveParse();
                  }
                });
              });
              
              msg.once('end', () => {
                // Only resolve if body wasn't processed (for messages without body)
                if (!hasBody && !resolved) {
                  resolved = true;
                  resolveParse();
                }
              });
            });
            
            parsePromises.push(parsePromise);
          });

          fetch.once('error', (err) => {
            reject({ error: err.message });
          });

          fetch.once('end', () => {
            console.log(`Fetch ended. Waiting for ${parsePromises.length} messages to parse...`);
            // Wait for all parsing to complete before aggregating
            Promise.all(parsePromises)
              .then(() => {
                console.log(`Parsed ${dividendEmails.length} dividend records`);
                processDividends();
              })
              .catch((err) => {
                reject({ error: err.message || 'Failed to parse messages' });
              });
          });

          const processDividends = () => {
            imap.end();
            
            // Group by date and aggregate
            const groupedByDate = {};
            
            dividendEmails.forEach((dividend) => {
              const date = new Date(dividend.date);
              const dateKey = date.toISOString().split('T')[0]; // YYYY-MM-DD format
              
              if (!groupedByDate[dateKey]) {
                groupedByDate[dateKey] = {
                  date: dateKey,
                  records: [],
                  totalAmount: 0
                };
              }
              
              groupedByDate[dateKey].records.push({
                account: dividend.account,
                amount: dividend.amount,
                symbol: dividend.symbol,
                date: dividend.date
              });
              
              groupedByDate[dateKey].totalAmount += dividend.amount;
            });
            
            // Convert to array and sort by date (newest first)
            const dividends = Object.values(groupedByDate).sort((a, b) => {
              return new Date(b.date) - new Date(a.date);
            });
            
            resolve({ dividends });
          };
        });
      });
    });

    imap.once('error', (err) => {
      reject({ error: err.message });
    });

    imap.connect();
  });
});

