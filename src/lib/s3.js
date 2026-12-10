const { S3Client } = require("@aws-sdk/client-s3");

const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1"
});

const bucketName = process.env.S3_BUCKET_NAME;

module.exports = {
  s3,
  bucketName
};
