require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
const allowedOrigins = [
  'http://localhost:5173',
  'https://debdatta-billing-software.netlify.app',
  'https://debdattabilling.netlify.app'
];
if (process.env.CLIENT_URL && !allowedOrigins.includes(process.env.CLIENT_URL)) {
  allowedOrigins.push(process.env.CLIENT_URL);
}

// Any port on the dev machine. Vite moves to 5174, 5175, ... whenever the
// previous port is already taken, so pinning a single localhost port means the
// dev frontend randomly stops being able to reach the API.
const isLocalhost = (origin) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin);

app.use(cors({
  origin: function(origin, callback){
    if(!origin || allowedOrigins.indexOf(origin) !== -1 || isLocalhost(origin)) {
      callback(null, true);
    } else {
      // Reject by simply not sending the CORS headers. Throwing here turns a
      // blocked origin into a 500 from the error handler, which hides the real
      // cause behind a misleading server error.
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-auth-token']
}));
app.use(express.json());

// Routes
const authRouter = require('./routes/auth');
const billsRouter = require('./routes/bills');
const clientsRouter = require('./routes/clients');
const settingsRouter = require('./routes/settings');
const roughBillsRouter = require('./routes/roughBills');
const authMiddleware = require('./middleware/auth');

app.use('/api/auth', authRouter);
app.use('/api/bills', authMiddleware, billsRouter);
app.use('/api/clients', authMiddleware, clientsRouter);
app.use('/api/rough-bills', authMiddleware, roughBillsRouter);
app.use('/api/settings', settingsRouter);

// Database Connection
mongoose.connect(process.env.MONGODB_URI)
.then(() => {
  console.log('Connected to MongoDB');
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
})
.catch((err) => {
  console.error('Error connecting to MongoDB:', err.message);
});
