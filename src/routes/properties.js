
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const path = require('path');

const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const { s3, bucketName } = require('../lib/s3');

const { PutObjectCommand } = require('@aws-sdk/client-s3');

const router = express.Router();

// Configure image upload
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(null, false);
    }
  }
});

// Get all properties
router.get('/', async (req, res, next) => {
  try {
    const properties = await prisma.property.findMany({
      orderBy: { createdAt: 'desc' }
    });

    res.json(properties);
  } catch (e) {
    next(e);
  }
});

// Upload property image to S3
router.post('/image', auth, (req, res, next) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          message: 'Image must not exceed 5 MB'
        });
      }

      return next(err);
    }

    next();
  });
}, async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: 'Please select a valid JPEG, PNG or WebP image'
      });
    }

    if (!bucketName) {
      throw new Error('S3_BUCKET_NAME is not configured');
    }

    const extensions = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp'
    };

    const extension = extensions[req.file.mimetype];

    const imageKey =
      `properties/${req.user.id}/${crypto.randomUUID()}${extension}`;

    await s3.send(new PutObjectCommand({
      Bucket: bucketName,
      Key: imageKey,
      Body: req.file.buffer,
      ContentType: req.file.mimetype
    }));

    res.status(201).json({
      message: 'Property image uploaded successfully',
      imageKey
    });

  } catch (e) {
    next(e);
  }
});

// Create property
router.post('/', auth, async (req, res, next) => {
  try {
    const {
      title,
      price,
      beds,
      baths,
      sqft,
      location,
      description,
      imageKey
    } = req.body;

    if (!title || !price) {
      return res.status(400).json({
        message: 'title and price required'
      });
    }

    await prisma.user.upsert({
      where: { id: req.user.id },
      update: {},
      create: {
        id: req.user.id,
        email: req.user.email
      }
    });

    const property = await prisma.property.create({
      data: {
        title,
        price: Number(price),
        beds,
        baths,
        sqft,
        location,
        description,
        imageKey,
        ownerId: req.user.id
      }
    });

    res.status(201).json(property);

  } catch (e) {
    next(e);
  }
});

module.exports = router;
