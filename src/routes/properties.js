
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');

const prisma = require('../lib/prisma');
const auth = require('../middleware/auth');
const { s3, bucketName } = require('../lib/s3');

const {
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand
} = require('@aws-sdk/client-s3');

const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

const router = express.Router();

// ==========================================
// MULTER CONFIGURATION
// ==========================================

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

// ==========================================
// GET ALL PROPERTIES
// Includes temporary S3 image URLs
// ==========================================

router.get('/', async (req, res, next) => {
  try {
    if (!bucketName) {
      throw new Error('S3_BUCKET_NAME is not configured');
    }

    const properties = await prisma.property.findMany({
      orderBy: {
        createdAt: 'desc'
      }
    });

    const propertiesWithImages = await Promise.all(
      properties.map(async (property) => {
        let imageUrl = null;

        if (property.imageKey) {
          imageUrl = await getSignedUrl(
            s3,
            new GetObjectCommand({
              Bucket: bucketName,
              Key: property.imageKey
            }),
            {
              expiresIn: 3600
            }
          );
        }

        return {
          ...property,
          imageUrl
        };
      })
    );

    res.json(propertiesWithImages);

  } catch (error) {
    next(error);
  }
});

// ==========================================
// UPLOAD PROPERTY IMAGE TO S3
// POST /api/properties/image
// ==========================================

router.post('/image', auth, (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) {
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          message: 'Image must not exceed 5 MB'
        });
      }

      return next(error);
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

    await s3.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: imageKey,
        Body: req.file.buffer,
        ContentType: req.file.mimetype
      })
    );

    res.status(201).json({
      message: 'Property image uploaded successfully',
      imageKey
    });

  } catch (error) {
    next(error);
  }
});

// ==========================================
// CREATE PROPERTY
// POST /api/properties
// ==========================================

router.post('/', auth, async (req, res, next) => {
  let createdProperty;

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

    // Ensure the image belongs to the authenticated user.
    if (
      imageKey &&
      !imageKey.startsWith(`properties/${req.user.id}/`)
    ) {
      return res.status(403).json({
        message: 'You cannot use this image'
      });
    }

    await prisma.user.upsert({
      where: {
        id: req.user.id
      },
      update: {},
      create: {
        id: req.user.id,
        email: req.user.email
      }
    });

    createdProperty = await prisma.property.create({
      data: {
        title,
        price: Number(price),
        beds: beds === '' || beds == null ? null : Number(beds),
        baths: baths === '' || baths == null ? null : Number(baths),
        sqft: sqft === '' || sqft == null ? null : Number(sqft),
        location,
        description,
        imageKey: imageKey || null,
        ownerId: req.user.id
      }
    });

    // Generate a temporary URL for the newly created property's image.
    let imageUrl = null;

    if (createdProperty.imageKey) {
      imageUrl = await getSignedUrl(
        s3,
        new GetObjectCommand({
          Bucket: bucketName,
          Key: createdProperty.imageKey
        }),
        {
          expiresIn: 3600
        }
      );
    }

    res.status(201).json({
      ...createdProperty,
      imageUrl
    });

  } catch (error) {
    next(error);
  }
});

// ==========================================
// DELETE PROPERTY IMAGE FROM S3
// Internal helper for future use
// ==========================================

async function deletePropertyImage(imageKey) {
  if (!imageKey || !bucketName) return;

  await s3.send(
    new DeleteObjectCommand({
      Bucket: bucketName,
      Key: imageKey
    })
  );
}

module.exports = router;
