// ==========================================================================
// StudyOS API — server entry point
// Express + MongoDB (Mongoose). Serves /api/* routes consumed by the
// frontend in /frontend. Auth uses httpOnly JWT cookies.
// ==========================================================================
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('path');

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const assignmentRoutes = require('./routes/assignments');
const taskRoutes = require('./routes/tasks');
const noteRoutes = require('./routes/notes');
const goalRoutes = require('./routes/goals');
const dashboardRoutes = require('./routes/dashboard');

const app = express();
const PORT = process.env.PORT || 4000;

/* ---------------------------------------------------------------------
   Core middleware
--------------------------------------------------------------------- */
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json());
app.use(cookieParser());

/* ---------------------------------------------------------------------
   API routes
--------------------------------------------------------------------- */
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/assignments', assignmentRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/goals', goalRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

/* ---------------------------------------------------------------------
   Optional: serve the static frontend from the same server in production
--------------------------------------------------------------------- */
app.use(express.static(path.join(__dirname, '..', 'frontend')));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, '..', 'frontend', 'index.html'));
});

/* ---------------------------------------------------------------------
   Centralized error handler
--------------------------------------------------------------------- */
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our end.' });
});

/* ---------------------------------------------------------------------
   Connect to MongoDB, then start listening
--------------------------------------------------------------------- */
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB');
    app.listen(PORT, () => console.log(`🚀 StudyOS API running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });
