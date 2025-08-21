const fs = require('fs');
const https = require('https');
const express = require('express');
const path = require('path');

const app = express();
app.use(express.static(path.join(__dirname)));
app.use(express.json());

// Load denominations from JSON file
function loadDenominations() {
  try {
    const data = fs.readFileSync('denominations.json', 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.warn('No denominations found yet.');
    return {};
  }
}

// Save denominations to JSON file
function saveDenominations(data) {
  fs.writeFileSync('denominations.json', JSON.stringify(data, null, 2));
}

// Verify a scanned QR code
app.post('/verify', (req, res) => {
  const { qrCode } = req.body;
  const registry = loadDenominations();
  const entry = registry[qrCode];

  if (!entry) {
    return res.json({ valid: false, message: "Unrecognized leaf. Consult the Grovekeeper." });
  }

  if (!entry.valid) {
    return res.json({ valid: false, message: `${entry.name} is invalid. Ceremony rejected.` });
  }

  return res.json({
    valid: true,
    message: `Verified: ${entry.name}. Value: ${entry.denomination}L`
  });
});

// Mint a new QR code entry
app.post('/mint', (req, res) => {
  const { qrCode, denomination, name } = req.body;
  const registry = loadDenominations();

  if (registry[qrCode]) {
    return res.status(400).json({ message: "QR code already exists." });
  }

  registry[qrCode] = {
    denomination,
    name,
    valid: true
  };

  saveDenominations(registry);
  res.json({ message: `Minted: ${name} (${denomination}L)` });
});

// HTTPS server setup
const sslOptions = {
  key: fs.readFileSync('key.pem'),
  cert: fs.readFileSync('cert.pem')
};

https.createServer(sslOptions, app).listen(8443, () => {
  console.log('Sylvarian Verifier running securely at https://localhost:8443');
});
