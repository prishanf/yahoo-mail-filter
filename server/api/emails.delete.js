import Imap from 'imap';

export default defineEventHandler(async (event) => {
  const body = await readBody(event);
  const { email, password, emailUids } = body;

  if (!emailUids || !Array.isArray(emailUids) || emailUids.length === 0) {
    return { error: 'No email UIDs provided' };
  }

  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: email,
      password: password,
      host: 'imap.mail.yahoo.com',
      port: 993,
      tls: true,
      tlsOptions: { rejectUnauthorized: false }
    });

    imap.once('ready', () => {
      imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          reject({ error: err.message });
          return;
        }

        // Mark emails for deletion
        imap.addFlags(emailUids, '\\Deleted', (err) => {
          if (err) {
            reject({ error: err.message });
            return;
          }

          // Expunge to permanently delete
          imap.expunge((err) => {
            imap.end();
            if (err) {
              reject({ error: err.message });
            } else {
              resolve({ success: true, deleted: emailUids.length });
            }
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

