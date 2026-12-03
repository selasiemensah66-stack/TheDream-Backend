const express = require('express');
const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const properties = await prisma.property.findMany({ orderBy: { createdAt: 'desc' } });
    res.json(properties);
  } catch (e) { next(e); }
});

router.post('/', auth, async (req, res, next) => {
  try {
    const { title, price, beds, baths, sqft, location, description, imageKey } = req.body;
    if (!title || !price) return res.status(400).json({ message: 'title and price required' });
    await prisma.user.upsert({ where: { id: req.user.id }, update: {}, create: { id: req.user.id, email: req.user.email } });
    const property = await prisma.property.create({
      data: { title, price: Number(price), beds, baths, sqft, location, description, imageKey, ownerId: req.user.id }
    });
    res.status(201).json(property);
  } catch (e) { next(e); }
});

module.exports = router;