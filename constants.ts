import { FileFormat } from './types';

export const ALLOWED_FILE_TYPES: string[] = [
  // Text & Documents
  FileFormat.TEXT, // text/plain
  '.txt',
  FileFormat.PDF, // application/pdf
  '.pdf',
  FileFormat.DOCX, // application/vnd.openxmlformats-officedocument.wordprocessingml.document
  '.docx',
  FileFormat.PPTX, // application/vnd.openxmlformats-officedocument.presentationml.presentation
  '.pptx',
  FileFormat.CSV, // text/csv
  '.csv',
  '.log', // .log files are often text/plain
  
  // Code files (often text/plain but detected by extension)
  '.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.cpp', '.c', '.html', '.css', '.json', '.xml', '.yml', '.yaml', '.sh',

  // Images
  FileFormat.IMAGE_JPEG, // image/jpeg
  '.jpeg', '.jpg',
  FileFormat.IMAGE_PNG, // image/png
  '.png',
  FileFormat.IMAGE_GIF, // image/gif
  '.gif',
  'image/webp', // Additional common image type
  '.webp',
  FileFormat.IMAGE_HEIC, // New: HEIC images
  '.heic', // New: HEIC file extension

  // Audio
  FileFormat.AUDIO_MP3, // audio/mpeg
  '.mp3',
  FileFormat.AUDIO_WAV, // audio/wav
  '.wav',
  'audio/ogg', // Additional common audio type
  '.ogg',
  'audio/aac', // Additional common audio type
  '.aac',

  // Video
  FileFormat.VIDEO_MP4, // video/mp4
  '.mp4',
  FileFormat.VIDEO_WEBM, // video/webm
  '.webm',
  FileFormat.VIDEO_MOV, // New: QuickTime videos
  '.mov', // Already present, but ensure consistency
];

export const MAX_FILE_SIZE_MB = 10;
export const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;

export const GOOGLE_BILLING_DOCS_URL = 'ai.google.dev/gemini-api/docs/billing';