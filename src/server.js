require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const prisma = require('./lib/prisma');
const propertyRoutes = require('./routes/properties');
const favoriteRoutes = require('./routes/favorites');
const authRoutes = require('./routes/auth');

const app = express();
const allowedOrigins = [
  'http://localhost:5000',
  'http://127.0.0.1:5500',
  'http://localhost:5500',
  'https://the-dream.amplify.app',
  'https://th-a78b73a1684c429b8fbe8678eb78102d.ecs.us-east-1.on.aws' // <-- Your ECS URL
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    console.error('Blocked by CORS:', origin);
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));

app.get('/health', (req,res)=>res.json({status:'ok'}));
app.get('/health/db', async (req,res) => {
  try { await prisma.$queryRaw`SELECT 1`; res.json({status:'ok',db:'connected'}); }
  catch(e){ res.status(500).json({status:'error',message:e.message}); }
});

app.use('/api/auth', authRoutes);
app.use('/api/properties', propertyRoutes);
app.use('/api/favorites', favoriteRoutes);
app.use((err,req,res,next)=>{ console.error(err); res.status(500).json({message:err.message}); });

const PORT = process.env.PORT || 5000;
app.listen(PORT,'0.0.0.0', ()=>console.log(`API on ${PORT}`));