const express = require('express');
const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const router = express.Router();

router.get('/', auth, async (req, res, next) => {
  try {
    const favs = await prisma.favorite.findMany({ where: { userId: req.user.id }, include: { property: true } });
    res.json(favs.map(f => f.property));
  } catch (e) { next(e); }
});

router.post('/', auth, async (req, res, next) => {
  try {
    const { propertyId } = req.body;
    await prisma.favorite.upsert({ where: { userId_propertyId: { userId: req.user.id, propertyId } }, update: {}, create: { userId: req.user.id, propertyId } });
    res.status(201).json({ message: 'Saved' });
  } catch (e) { next(e); }
});

module.exports = router;