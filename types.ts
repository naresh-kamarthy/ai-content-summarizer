export enum FileFormat {
  TEXT = 'text/plain',
  PDF = 'application/pdf',
  DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  IMAGE_JPEG = 'image/jpeg',
  IMAGE_PNG = 'image/png',
  IMAGE_GIF = 'image/gif',
  IMAGE_HEIC = 'image/heic', // New: Added for HEIC images
  AUDIO_MP3 = 'audio/mpeg',
  AUDIO_WAV = 'audio/wav',
  AUDIO_PCM = 'audio/pcm', // Raw PCM for live audio
  VIDEO_MP4 = 'video/mp4',
  VIDEO_WEBM = 'video/webm',
  VIDEO_MOV = 'video/quicktime', // New: Added for QuickTime videos
  CODE = 'text/plain', // Code files are often text/plain; rely on extension for specific detection
  CSV = 'text/csv',
  LOG = 'text/plain', // Logs are typically plain text; rely on extension
  UNKNOWN = 'application/octet-stream',
}

export interface SummarizationResult {
  summary: string;
  sourceUrls?: { uri: string; title?: string }[];
}

export interface AppState {
  inputText: string;
  selectedFile: File | null;
  summary: string | null;
  isLoading: boolean;
  error: string | null;
  isLiveAudioActive: boolean;
  transcription: string;
  apiKeySelected: boolean;
  summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'; // Added summarization style
  urlInput: string; // New: Added for URL input
}

export type Blob = {
  data: string;
  mimeType: string;
};

export interface AudioDecodedData {
  buffer: AudioBuffer;
  source: AudioBufferSourceNode;
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'primary' | 'secondary' | 'danger';
  isLoading?: boolean;
  Icon?: React.ElementType; // Lucide icon component
  iconPlacement?: 'left' | 'right';
}

export interface FileUploadProps {
  onFileChange: (file: File | null) => void;
  selectedFile: File | null;
  onClear: () => void;
  disabled?: boolean; // New prop for disabling
}

export interface SummaryDisplayProps {
  summary: string | null;
  sourceUrls?: { uri: string; title?: string }[];
  onCopy: () => void;
  tokenCount: number;
}