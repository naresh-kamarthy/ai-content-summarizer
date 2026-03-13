import { FileFormat } from '../types';

/**
 * Converts a File or Blob object to a Base64 encoded string.
 * @param file The File or Blob to convert.
 * @returns A promise that resolves with the Base64 string.
 */
export const fileToBase64 = (file: File | Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Remove the data URI scheme prefix (e.g., "data:image/png;base64,")
        const base64String = reader.result.split(',')[1];
        resolve(base64String);
      } else {
        reject(new Error('Failed to read file as Data URL.'));
      }
    };
    reader.onerror = (error) => reject(error);
  });
};

/**
 * Converts a File or Blob object to an ArrayBuffer.
 * @param file The File or Blob to convert.
 * @returns A promise that resolves with the ArrayBuffer.
 */
export const fileToArrayBuffer = (file: File | Blob): Promise<ArrayBuffer> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsArrayBuffer(file);
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as ArrayBuffer.'));
      }
    };
    reader.onerror = (error) => reject(error);
  });
};

/**
 * Reads a File or Blob as plain text.
 * @param file The File or Blob to read.
 * @returns A promise that resolves with the text content.
 */
export const fileToText = (file: File | Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsText(file);
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read file as text.'));
      }
    };
    reader.onerror = (error) => reject(error);
  });
};

/**
 * Determines the broader category of a file based on its MIME type or extension.
 * This order prioritizes more specific detections.
 * @param file The File object.
 * @returns A FileFormat enum value.
 */
export const getFileFormat = (file: File): FileFormat => {
  const mimeType = file.type;
  const fileName = file.name.toLowerCase();
  const fileExtension = fileName.split('.').pop();

  // 1. Specific binary document types by MIME type
  if (mimeType === 'application/pdf') return FileFormat.PDF;
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return FileFormat.DOCX;
  if (mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') return FileFormat.PPTX;

  // 2. Image types
  if (mimeType.startsWith('image/')) {
    if (mimeType === 'image/jpeg') return FileFormat.IMAGE_JPEG;
    if (mimeType === 'image/png') return FileFormat.IMAGE_PNG;
    if (mimeType === 'image/gif') return FileFormat.IMAGE_GIF;
    if (mimeType === 'image/heic') return FileFormat.IMAGE_HEIC; // New: HEIC detection by MIME
    return FileFormat.IMAGE_PNG; // Default for other recognized image types like webp
  }
  // Fallback for image extensions not caught by generic image/ mimeType
  if (fileExtension === 'heic') return FileFormat.IMAGE_HEIC; // New: HEIC detection by extension

  // 3. Audio types
  if (mimeType.startsWith('audio/')) {
    if (mimeType === 'audio/mpeg') return FileFormat.AUDIO_MP3; // Covers .mp3
    if (mimeType === 'audio/wav') return FileFormat.AUDIO_WAV; // Covers .wav
    // Handle raw PCM specifically for microphone input if needed, otherwise default to MP3
    if (mimeType === 'audio/pcm') return FileFormat.AUDIO_PCM;
    return FileFormat.AUDIO_MP3; // Default for other recognized audio types like ogg, aac
  }

  // 4. Video types
  if (mimeType.startsWith('video/')) {
    if (mimeType === 'video/mp4') return FileFormat.VIDEO_MP4;
    if (mimeType === 'video/webm') return FileFormat.VIDEO_WEBM;
    if (mimeType === 'video/quicktime') return FileFormat.VIDEO_MOV; // New: MOV detection by MIME
    return FileFormat.VIDEO_MP4; // Default for other recognized video types
  }
  // Fallback for video extensions not caught by generic video/ mimeType
  if (fileExtension === 'mov') return FileFormat.VIDEO_MOV; // New: MOV detection by extension


  // 5. Specific text-based formats by extension (more reliable for these than generic MIME types)
  switch (fileExtension) {
    case 'csv': return FileFormat.CSV;
    case 'log': return FileFormat.LOG;
    case 'js':
    case 'ts':
    case 'jsx':
    case 'tsx':
    case 'py':
    case 'java':
    case 'cpp':
    case 'c':
    case 'html':
    case 'css':
    case 'json':
    case 'xml':
    case 'yml':
    case 'yaml':
    case 'sh':
      return FileFormat.CODE;
    case 'txt': return FileFormat.TEXT; // Explicit .txt check
  }
  
  // 6. Generic text fallback (after specific extensions)
  if (mimeType.startsWith('text/')) {
    return FileFormat.TEXT;
  }

  // 7. Fallback for unrecognized types
  return FileFormat.UNKNOWN;
};

/**
 * Provides a user-friendly name for a given FileFormat,
 * useful for constructing prompts for the Gemini model.
 * @param fileFormat The FileFormat enum value.
 * @returns A descriptive string for the file type.
 */
export const getUserFriendlyFileTypeName = (fileFormat: FileFormat): string => {
  switch (fileFormat) {
    case FileFormat.TEXT: return 'text document';
    case FileFormat.PDF: return 'PDF document';
    case FileFormat.DOCX: return 'Word document';
    case FileFormat.PPTX: return 'PowerPoint presentation';
    case FileFormat.IMAGE_JPEG:
    case FileFormat.IMAGE_PNG:
    case FileFormat.IMAGE_GIF: return 'image file';
    case FileFormat.IMAGE_HEIC: return 'HEIC image file'; // New
    case FileFormat.AUDIO_MP3:
    case FileFormat.AUDIO_WAV:
    case FileFormat.AUDIO_PCM: return 'audio recording';
    case FileFormat.VIDEO_MP4:
    case FileFormat.VIDEO_WEBM: return 'video';
    case FileFormat.VIDEO_MOV: return 'QuickTime video'; // New
    case FileFormat.CODE: return 'code file';
    case FileFormat.CSV: return 'CSV data file';
    case FileFormat.LOG: return 'log file';
    default: return 'file';
  }
};

/**
 * Converts a Blob to a base64 string.
 * This is primarily for video frames for the live API, which are usually image/jpeg blobs.
 * @param blob The Blob to convert.
 * @returns A promise that resolves with the Base64 string.
 */
export const blobToBase64 = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result.split(',')[1]); // Remove data URI prefix
      } else {
        reject(new Error('Failed to convert blob to base64.'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};