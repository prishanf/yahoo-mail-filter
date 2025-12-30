import Imap from 'imap';
import { simpleParser } from 'mailparser';

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { email, password, filter } = body;

  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: email,
      password: password,
      host: 'imap.mail.yahoo.com',
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    });

    const emails = [];

    imap.once('ready', () => {
      imap.openBox('INBOX', true, (err, box) => {
        if (err) {
          reject({ error: err.message });
          return;
        }

        // Build search criteria
        let searchCriteria = ['ALL'];
        
        // Date range filter
        if (filter && filter.dateRange) {
          const { start, end } = filter.dateRange;
          if (start && end) {
            searchCriteria = [['SINCE', new Date(start)], ['BEFORE', new Date(end)]];
          } else if (start) {
            searchCriteria = [['SINCE', new Date(start)]];
          } else if (end) {
            searchCriteria = [['BEFORE', new Date(end)]];
          }
        }
        
        // Combine with other filters
        if (filter && filter.from) {
          if (Array.isArray(searchCriteria[0])) {
            searchCriteria.push(['FROM', filter.from]);
          } else {
            searchCriteria = [['FROM', filter.from]];
          }
        } else if (filter && filter.subject) {
          if (Array.isArray(searchCriteria[0])) {
            searchCriteria.push(['SUBJECT', filter.subject]);
          } else {
            searchCriteria = [['SUBJECT', filter.subject]];
          }
        } else if (filter && filter.unseen) {
          if (Array.isArray(searchCriteria[0])) {
            searchCriteria.push('UNSEEN');
          } else {
            searchCriteria = ['UNSEEN'];
          }
        }

        imap.search(searchCriteria, (err, results) => {
          if (err || !results || results.length === 0) {
            imap.end();
            resolve({ emails: [], total: 0 });
            return;
          }

          // Pagination support
          const limit = filter?.limit || 50;
          const offset = filter?.offset || 0;
          const sortedResults = [...results].reverse(); // Newest first
          const paginatedResults = sortedResults.slice(offset, offset + limit);

          console.log(`Email API: Requested ${limit} emails from offset ${offset}, got ${paginatedResults.length} UIDs from ${results.length} total results`);

          // Fetch emails with UIDs for deletion
          const fetch = imap.fetch(paginatedResults, {
            bodies: '',
            struct: true
          });
          
          const emailMap = new Map();
          const parsePromises = [];
          
          let messageIndex = 0;
          fetch.on('message', (msg, seqno) => {
            // Use seqno as fallback, but try to get UID from attributes
            let uid = paginatedResults[seqno - 1] || paginatedResults[messageIndex];
            messageIndex++;
            
            // Try to get UID from attributes if available
            msg.once('attributes', (attrs) => {
              if (attrs.uid) {
                uid = attrs.uid;
              }
            });
              
            const parsePromise = new Promise((resolveParse) => {
              let resolved = false;
              let bodyProcessed = false;
              
              msg.on('body', (stream) => {
                bodyProcessed = true;
                simpleParser(stream, (err, parsed) => {
                  if (!err && parsed) {
                    emailMap.set(uid, {
                      uid: uid,
                      from: parsed.from?.text || 'Unknown',
                      subject: parsed.subject || 'No Subject',
                      date: parsed.date,
                      text: parsed.text?.substring(0, 200) || '',
                      html: parsed.html || ''
                    });
                  } else {
                    // If parsing failed, add a fallback email entry
                    if (!emailMap.has(uid)) {
                      emailMap.set(uid, {
                        uid: uid,
                        from: 'Unknown',
                        subject: 'No Subject',
                        date: new Date(),
                        text: '',
                        html: ''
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
                // Ensure we have the email even if body wasn't processed or parsing failed
                if (!emailMap.has(uid)) {
                  emailMap.set(uid, {
                    uid: uid,
                    from: 'Unknown',
                    subject: 'No Subject',
                    date: new Date(),
                    text: '',
                    html: ''
                  });
                }
                
                if (!resolved) {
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
            // Wait for all parsing to complete
            Promise.all(parsePromises)
              .then(() => {
                imap.end();
                // Convert map to array and sort by date (newest first)
                const emailsArray = Array.from(emailMap.values()).sort((a, b) => {
                  return new Date(b.date) - new Date(a.date);
                });
                
                console.log(`Email API: Fetched ${emailsArray.length} emails (requested ${limit}, offset ${offset}, total ${results.length}, parsePromises: ${parsePromises.length})`);
                
                // Warn if we got fewer emails than expected
                if (emailsArray.length < paginatedResults.length) {
                  console.warn(`Email API: Expected ${paginatedResults.length} emails but only got ${emailsArray.length}`);
                }
                
                resolve({ 
                  emails: emailsArray,
                  total: results.length,
                  hasMore: offset + limit < results.length
                });
              })
              .catch((err) => {
                imap.end();
                reject({ error: err.message || 'Failed to parse emails' });
              });
          });
        });
      });
    });

    imap.once('error', (err) => {
      reject({ error: err.message });
    });

    imap.connect();
  });
});