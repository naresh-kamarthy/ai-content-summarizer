import React, { useCallback, useRef, useState } from 'react';
import { UploadCloud, FileText, Image, Mic, Film, Code, FileSearch, XCircle } from 'lucide-react';
import { ALLOWED_FILE_TYPES, MAX_FILE_SIZE_BYTES } from '../constants';
import { FileFormat, FileUploadProps } from '../types';
import { getFileFormat } from '../utils/fileUtils';

const FileUpload: React.FC<FileUploadProps> = ({ onFileChange, selectedFile, onClear, disabled }) => {
  const [dragActive, setDragActive] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback((file: File) => {
    setError(null);
    if (!file) {
      onFileChange(null);
      return;
    }

    const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();
    const isAllowedMimeType = ALLOWED_FILE_TYPES.includes(file.type);
    const isAllowedExtension = ALLOWED_FILE_TYPES.includes(fileExtension);

    if (!isAllowedMimeType && !isAllowedExtension) {
      setError(`File type not supported: ${file.type || fileExtension}.`);
      onFileChange(null);
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setError(`File size exceeds ${MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.`);
      onFileChange(null);
      return;
    }

    onFileChange(file);
  }, [onFileChange]);

  // Fix: Changed React.DragEvent type parameter to HTMLLabelElement
  const handleDrag = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return; // Prevent drag actions if disabled
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  }, [disabled]);

  // Fix: Changed React.DragEvent type parameter to HTMLLabelElement
  const handleDrop = useCallback((e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (disabled) return; // Prevent drop if disabled
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [handleFile, disabled]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (disabled) return; // Prevent change if disabled
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
    }
  }, [handleFile, disabled]);

  const onButtonClick = () => {
    if (inputRef.current && !disabled) { // Only click if not disabled
      inputRef.current.click();
    }
  };

  const renderFileIcon = (file: File) => {
    const format = getFileFormat(file);
    const iconClass = "w-12 h-12 text-indigo-500 dark:text-indigo-400";
    switch (format) {
      case FileFormat.TEXT:
      case FileFormat.PDF:
      case FileFormat.DOCX:
      case FileFormat.PPTX:
      case FileFormat.CSV:
      case FileFormat.LOG:
        return <FileText className={iconClass} />;
      case FileFormat.IMAGE_JPEG:
      case FileFormat.IMAGE_PNG:
      case FileFormat.IMAGE_GIF:
        return <Image className={iconClass} />;
      case FileFormat.AUDIO_MP3:
      case FileFormat.AUDIO_WAV:
      case FileFormat.AUDIO_PCM:
        return <Mic className={iconClass} />;
      case FileFormat.VIDEO_MP4:
      case FileFormat.VIDEO_WEBM:
        return <Film className={iconClass} />;
      case FileFormat.CODE:
        return <Code className={iconClass} />;
      default:
        return <FileSearch className={iconClass} />;
    }
  };

  const containerClasses = `relative p-6 border-2 border-dashed rounded-lg text-center transition-colors duration-200 
    ${disabled 
      ? 'border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700 cursor-not-allowed opacity-70' 
      : 'border-gray-300 dark:border-gray-700 cursor-pointer hover:border-indigo-500 dark:hover:border-indigo-400'
    }`;

  const labelClasses = `block w-full h-full p-8 ${dragActive && !disabled ? 'bg-indigo-50 dark:bg-indigo-900/20' : ''}`;

  return (
    <div className={containerClasses}>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        multiple={false}
        onChange={handleChange}
        accept={ALLOWED_FILE_TYPES.join(',')}
        disabled={disabled} // Pass disabled prop to input
      />

      {selectedFile ? (
        <div className="flex items-center justify-between p-4 bg-gray-100 dark:bg-gray-800 rounded-md">
          <div className="flex items-center space-x-3">
            {renderFileIcon(selectedFile)}
            <div className="text-left">
              <p className="text-lg font-medium text-gray-900 dark:text-gray-100">{selectedFile.name}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
            </div>
          </div>
          <button
            onClick={onClear}
            className="text-red-500 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 p-1 rounded-full hover:bg-red-100 dark:hover:bg-red-900"
            title="Remove file"
            disabled={disabled} // Disable clear button if file upload is globally disabled
          >
            <XCircle size={20} />
          </button>
        </div>
      ) : (
        <label
          // removed htmlFor as it causes issues when input is hidden/disabled
          className={labelClasses}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={onButtonClick}
        >
          <div className="flex flex-col items-center justify-center">
            <UploadCloud className="w-16 h-16 text-gray-400 dark:text-gray-500 mb-4" />
            <p className="text-lg text-gray-600 dark:text-gray-300 font-semibold">Drag & drop files here or click to upload</p>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-2">
              Supported formats: Text, PDFs, Docs, Slides, Images, Audio, Video, Code, CSV, Logs.
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Max file size: {MAX_FILE_SIZE_BYTES / (1024 * 1024)}MB.
            </p>
          </div>
        </label>
      )}
      {error && (
        <p className="mt-4 text-red-500 text-sm">{error}</p>
      )}
    </div>
  );
};

export default FileUpload;