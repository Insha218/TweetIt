const multer = require('multer')
const path = require('path')
const crypto = require('crypto')

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, path.join(__dirname, '../uploads'))
  },

  filename: function (req, file, cb) {
    const uniqueName = crypto.randomUUID()
    const extension = path.extname(file.originalname).toLowerCase()

    cb(null, uniqueName + extension)
  },
})

function fileFilter(req, file, cb) {
  const allowedTypes = [
    'audio/mpeg',
    'audio/mp3',
    'audio/wav',
    'audio/x-wav',
    'audio/aiff',
    'audio/x-aiff',
    'audio/mp4',
    'audio/aac',
    'audio/ogg',
    'audio/webm',
  ]

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true)
  } else {
    cb(new Error('Unsupported audio format!'))
  }
}
const audioUpload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
})

module.exports = audioUpload