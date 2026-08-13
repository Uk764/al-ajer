import dns from 'dns';
dns.setServers(['8.8.8.8', '8.8.4.4']);

import app from './app';

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});