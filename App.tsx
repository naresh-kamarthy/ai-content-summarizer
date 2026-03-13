import React, { useState, useCallback, useEffect, useRef } from 'react';
import { GoogleGenAI } from '@google/genai';
import { Mic, StopCircle, RefreshCcw, Info, Globe } from 'lucide-react';
import Button from './components/Button';
import FileUpload from './components/FileUpload';
import SummaryDisplay from './components/SummaryDisplay';
import Spinner from './components/Spinner';
import {
  summarizeText,
  summarizeDocumentFile,
  summarizeImage,
  summarizeAudioFile,
  summarizeVideoFile,
  summarizeUrlContent,
  startLiveAudioSession,
  terminateOcrWorker, // Import the new termination function
} from './services/geminiService';
import { AppState, FileFormat, SummarizationResult } from './types';
import { getFileFormat } from './utils/fileUtils';
import { estimateTokens } from './utils/textUtils';
import {
  createPcmBlob,
  decodeBase64,
  decodeAudioData,
  playAudioBuffer,
} from './utils/audioUtils';
import { GOOGLE_BILLING_DOCS_URL } from './constants';
import ReactMarkdown from 'react-markdown';

// The presence and functionality of `window.aistudio` are guaranteed externally.
declare global {
  interface Window {
    aistudio?: {
      hasSelectedApiKey?: () => Promise<boolean>;
      openSelectKey?: () => Promise<void>;
    };
  }
}

function App() {
  const [state, setState] = useState<AppState>({
    inputText: '',
    selectedFile: null,
    summary: null,
    isLoading: false,
    error: null,
    isLiveAudioActive: false,
    transcription: '',
    apiKeySelected: false,
    summaryStyle: 'short', // Default summarization style
    urlInput: '', // New state for URL input
  });

  const [summaryTokenCount, setSummaryTokenCount] = useState<number>(0);
  const [sourceUrls, setSourceUrls] = useState<{ uri: string; title?: string }[] | undefined>(undefined);

  const liveSessionRef = useRef<Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null>(null);
  const inputAudioContextRef = useRef<AudioContext | null>(null);
  const outputAudioContextRef = useRef<AudioContext | null>(null);
  const inputScriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const outputGainNodeRef = useRef<GainNode | null>(null);
  const audioSourceNodesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextAudioStartTimeRef = useRef<number>(0);

  // Check API key status on component mount
  useEffect(() => {
    const checkApiKey = async () => {
      if (typeof window.aistudio?.hasSelectedApiKey === 'function') {
        const selected = await window.aistudio.hasSelectedApiKey();
        setState((prevState) => ({ ...prevState, apiKeySelected: selected }));
      } else {
        // Fallback for environments without aistudio context
        console.warn('window.aistudio or hasSelectedApiKey not available. Assuming API_KEY is set via environment variable.');
        setState((prevState) => ({ ...prevState, apiKeySelected: true }));
      }
    };
    checkApiKey();

    // Cleanup for Tesseract.js OCR worker when component unmounts
    return () => {
      terminateOcrWorker();
    };
  }, []); // Run only once on mount and cleanup on unmount

  // Calculate token count whenever summary changes
  useEffect(() => {
    if (state.summary) {
      setSummaryTokenCount(estimateTokens(state.summary));
    } else {
      setSummaryTokenCount(0);
    }
  }, [state.summary]);

  const handleApiKeySelection = useCallback(async () => {
    if (typeof window.aistudio?.openSelectKey === 'function') {
      await window.aistudio.openSelectKey();
      // Assume key selection was successful, proceed to app.
      // A race condition can occur, but we follow the guideline.
      setState((prevState) => ({ ...prevState, apiKeySelected: true }));
      setState((prevState) => ({ ...prevState, error: null })); // Clear previous errors
    } else {
      setState((prevState) => ({ ...prevState, error: 'API Key selection not supported in this environment.' }));
    }
  }, []);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setState((prevState) => ({ ...prevState, inputText: e.target.value }));
  }, []);

  const handleUrlChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setState((prevState) => ({ ...prevState, urlInput: e.target.value }));
  }, []);

  const handleFileChange = useCallback((file: File | null) => {
    setState((prevState) => ({ ...prevState, selectedFile: file, error: null }));
  }, []);

  const handleFileClear = useCallback(() => {
    setState((prevState) => ({ ...prevState, selectedFile: null }));
  }, []);

  const handleSummaryStyleChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setState((prevState) => ({ ...prevState, summaryStyle: e.target.value as AppState['summaryStyle'] }));
  }, []);

  const resetState = useCallback(() => {
    setState((prevState) => ({
      ...prevState,
      summary: null,
      isLoading: false,
      error: null,
      isLiveAudioActive: false,
      transcription: '',
      summaryStyle: 'short', // Reset style on reset
      urlInput: '', // Reset URL input
    }));
    setSummaryTokenCount(0); // Reset token count on reset
    setSourceUrls(undefined); // Reset source URLs
    // Stop any active live audio session
    if (liveSessionRef.current) {
      liveSessionRef.current.close();
      liveSessionRef.current = null;
    }
    // Clean up Web Audio API resources
    if (inputAudioContextRef.current) {
      inputAudioContextRef.current.close();
      inputAudioContextRef.current = null;
    }
    // Clean up output audio context
    if (outputAudioContextRef.current) {
      outputAudioContextRef.current.close();
      outputAudioContextRef.current = null;
    }
    // Stop any playing audio sources
    audioSourceNodesRef.current.forEach(source => source.stop());
    audioSourceNodesRef.current.clear();
    nextAudioStartTimeRef.current = 0; // Reset next start time
  }, []);

  const handleSummarize = useCallback(async () => {
    setState((prevState) => ({ ...prevState, isLoading: true, summary: null, error: null }));
    setSourceUrls(undefined); // Clear previous source URLs

    let currentFileFormat: FileFormat | null = null; // Hoisted for error handling

    try {
      if (!state.apiKeySelected) {
        throw new Error('Please select an API key to proceed.');
      }

      let result: SummarizationResult;
      if (state.urlInput) {
        // Validate URL
        try {
          new URL(state.urlInput);
        } catch (_) {
          throw new Error('Please enter a valid URL.');
        }
        result = await summarizeUrlContent(state.urlInput, 'gemini-3-flash-preview', state.summaryStyle);
      } else if (state.inputText) {
        result = await summarizeText(state.inputText, 'gemini-3-flash-preview', state.summaryStyle);
      } else if (state.selectedFile) {
        const file = state.selectedFile;
        currentFileFormat = getFileFormat(file); // Assign here

        switch (currentFileFormat) {
          case FileFormat.TEXT:
          case FileFormat.CSV:
          case FileFormat.LOG:
          case FileFormat.CODE:
          case FileFormat.PDF:
          case FileFormat.DOCX:
          case FileFormat.PPTX:
            // For documents, use a multimodal model to handle binary or text content
            result = await summarizeDocumentFile(file, currentFileFormat, 'gemini-3-flash-preview', state.summaryStyle);
            break;
          case FileFormat.IMAGE_JPEG:
          case FileFormat.IMAGE_PNG:
          case FileFormat.IMAGE_GIF:
          case FileFormat.IMAGE_HEIC:
            // Use an image-specific model for images
            result = await summarizeImage(file, 'gemini-3-pro-image-preview', state.summaryStyle); // Requires API key selection
            break;
          case FileFormat.AUDIO_MP3:
          case FileFormat.AUDIO_WAV:
          case FileFormat.AUDIO_PCM:
            result = await summarizeAudioFile(file, 'gemini-3-flash-preview', state.summaryStyle);
            break;
          case FileFormat.VIDEO_MP4:
          case FileFormat.VIDEO_WEBM:
          case FileFormat.VIDEO_MOV:
            result = await summarizeVideoFile(file, 'gemini-3-flash-preview', state.summaryStyle);
            break;
          default:
            throw new Error(`Unsupported file type: ${file.type}`);
        }
      } else {
        throw new Error('Please enter text, upload a file, or provide a URL to summarize.');
      }
      setState((prevState) => ({ ...prevState, summary: result.summary, isLoading: false, error: null }));
      setSourceUrls(result.sourceUrls); // Set source URLs from the result
    } catch (err) {
      console.error('Summarization error:', err);
      let errorMessage = err instanceof Error ? err.message : String(err);

      // Check for specific error message for API key reset
      if (errorMessage.includes("Requested entity was not found.")) {
        setState((prevState) => ({ ...prevState, error: 'API key might be invalid or not provisioned correctly. Please re-select your API key.', apiKeySelected: false, isLoading: false }));
      } else if (errorMessage.includes("PERMISSION_DENIED")) {
        setState((prevState) => ({
            ...prevState,
            error: `Permission denied for the requested operation. This typically means your API key is not configured with the necessary permissions, or billing is not enabled for your Google Cloud Project. Please ensure your API key is correctly set up and try re-selecting it via the "Select API Key" button.`,
            apiKeySelected: false, // Force re-selection
            isLoading: false
        }));
      } else if (errorMessage.includes("resource exhausted")) {
        setState((prevState) => ({
            ...prevState,
            error: `API resource exhausted. This usually means you've hit a rate limit or exceeded token limits. Please try again after a short while or reduce the size/complexity of your input.`,
            isLoading: false
        }));
      } else if (errorMessage.includes("Failed to summarize URL content")) { // Updated error message check
        setState((prevState) => ({ ...prevState, error: `Failed to summarize URL content. This could be due to an invalid URL, the content being inaccessible, or an API error. Please try another URL or check its accessibility.`, isLoading: false }));
      }
      else {
        setState((prevState) => ({ ...prevState, error: errorMessage, isLoading: false }));
      }
    }
  }, [state.urlInput, state.inputText, state.selectedFile, state.apiKeySelected, state.summaryStyle]);

  const toggleLiveAudio = useCallback(async () => {
    if (state.isLiveAudioActive) {
      resetState();
      return;
    }

    if (!state.apiKeySelected) {
      setState((prevState) => ({ ...prevState, error: 'Please select an API key to enable live audio.' }));
      return;
    }

    setState((prevState) => ({ ...prevState, isLoading: true, error: null, transcription: '', summary: null }));

    try {
      inputAudioContextRef.current = new AudioContext({ sampleRate: 16000 });
      outputAudioContextRef.current = new AudioContext({ sampleRate: 24000 });
      outputGainNodeRef.current = outputAudioContextRef.current.createGain();
      outputGainNodeRef.current.connect(outputAudioContextRef.current.destination);

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const source = inputAudioContextRef.current.createMediaStreamSource(stream);
      inputScriptProcessorRef.current = inputAudioContextRef.current.createScriptProcessor(4096, 1, 1);

      // Define handleModelAudioChunk *here* to ensure it captures the correct, initialized context refs.
      const handleModelAudioChunkLocal = async (base64Audio: string) => {
        const outputCtx = outputAudioContextRef.current;
        const outputGain = outputGainNodeRef.current;
        const currentAudioSourceNodes = audioSourceNodesRef.current; // The Set of active sources
        
        if (!outputCtx || !outputGain) {
          console.warn('Output audio context or gain node not initialized for playback. Skipping audio chunk.');
          return;
        }

        try {
          // nextAudioStartTimeRef.current is a mutable ref, so we access its latest value directly
          nextAudioStartTimeRef.current = Math.max(
            nextAudioStartTimeRef.current,
            outputCtx.currentTime,
          );

          const audioBuffer = await decodeAudioData(
            decodeBase64(base64Audio),
            outputCtx,
            24000, // Fixed sample rate from Gemini Live API
            1,     // Fixed number of channels from Gemini Live API
          );

          const { source: playedSource } = playAudioBuffer( // Renamed `source` to `playedSource` to avoid shadowing
            audioBuffer,
            outputCtx,
            outputGain,
            nextAudioStartTimeRef.current,
            () => {
              currentAudioSourceNodes.delete(playedSource); // Clean up source when it ends
            }
          );

          nextAudioStartTimeRef.current += audioBuffer.duration;
          currentAudioSourceNodes.add(playedSource); // Track active sources
        } catch (error) {
          console.error('Error decoding or playing model audio chunk:', error);
          // If playback fails, consider resetting state or showing a specific error
        }
      };

      // Store the session promise and then call `sendRealtimeInput` after it resolves
      const sessionPromise = startLiveAudioSession(
        (text) => setState((prevState) => ({ ...prevState, transcription: text })),
        (summary) => setState((prevState) => ({ ...prevState, summary: summary })),
        handleModelAudioChunkLocal, // Pass the locally defined callback
        (e) => {
          console.debug('Live audio session closed in App component:', e);
          resetState(); // Reset on close
        },
        (e) => {
          console.error('Live audio error in App component:', e);
          setState((prevState) => ({ ...prevState, error: e.message, isLoading: false }));
          resetState(); // Reset on error
        },
        state.summaryStyle // Pass summary style to live session
      );

      inputScriptProcessorRef.current.onaudioprocess = (audioProcessingEvent) => {
        const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
        const pcmBlob = createPcmBlob(inputData);
        sessionPromise.then((session) => {
          session.sendRealtimeInput({ media: pcmBlob });
        }).catch(err => {
          console.error("Failed to send realtime input: ", err);
          setState((prevState) => ({ ...prevState, error: `Live session error: ${err.message}`, isLoading: false }));
        });
      };

      source.connect(inputScriptProcessorRef.current);
      inputScriptProcessorRef.current.connect(inputAudioContextRef.current.destination);

      liveSessionRef.current = await sessionPromise; // Await the session to be truly active

      setState((prevState) => ({ ...prevState, isLiveAudioActive: true, isLoading: false }));
    } catch (err) {
      console.error('Failed to start live audio session:', err);
      setState((prevState) => ({ ...prevState, error: err instanceof Error ? err.message : String(err), isLoading: false }));
      resetState(); // Ensure all resources are cleaned up if startup fails
    }
  }, [state.isLiveAudioActive, state.apiKeySelected, state.summaryStyle, resetState]);

  const handleCopySummary = useCallback(async () => {
    if (state.summary) {
      try {
        await navigator.clipboard.writeText(state.summary);
        // Feedback is now handled in SummaryDisplay component's local state
      } catch (err) {
        console.error('Failed to copy summary:', err);
        setState((prevState) => ({ ...prevState, error: 'Failed to copy summary to clipboard.' }));
      }
    }
  }, [state.summary]);

  const isAnyInputActive = !!state.inputText || !!state.selectedFile || !!state.urlInput || state.isLiveAudioActive;

  if (!state.apiKeySelected) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 px-4">
        <div className="bg-white dark:bg-gray-800 p-8 rounded-lg shadow-xl text-center max-w-md w-full">
          <Info className="w-16 h-16 text-indigo-500 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">API Key Required</h2>
          <p className="text-gray-700 dark:text-gray-300 mb-6">
            To use this AI summarization app, please select an API key from a Google Cloud Project with billing enabled.
            Some advanced models (e.g., for high-quality image processing) may require a paid tier.
          </p>
          <Button onClick={handleApiKeySelection} isLoading={state.isLoading} Icon={Globe} className="w-full">
            Select API Key
          </Button>
          <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
            Learn more about billing:{' '}
            <a href={GOOGLE_BILLING_DOCS_URL} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline dark:text-indigo-400">
              {GOOGLE_BILLING_DOCS_URL}
            </a>
          </p>
          {state.error && (
            <p className="mt-4 text-red-500 text-sm">{state.error}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-4xl min-h-screen flex flex-col">
      <h1 className="text-4xl font-extrabold text-center text-indigo-800 dark:text-indigo-200 mb-8 mt-4">
        AI Content Summarizer
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8 flex-grow">
        {/* Input / Upload Section */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg flex flex-col">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">Input Content</h2>

          {/* Summarization Style Selector */}
          <div className="mb-4">
            <label htmlFor="summary-style" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Summarization Style:
            </label>
            <select
              id="summary-style"
              className="w-full p-3 border border-gray-300 dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:ring-indigo-500 focus:border-indigo-500"
              value={state.summaryStyle}
              onChange={handleSummaryStyleChange}
              disabled={state.isLoading || state.isLiveAudioActive}
            >
              <option value="short">Short Summary</option>
              <option value="bullet">Bullet Points</option>
              <option value="executive">Executive Summary</option>
              <option value="action_items">Action Items</option>
            </select>
          </div>

          {/* Text Input */}
          <textarea
            className="w-full p-3 border border-gray-300 dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 resize-y mb-4 min-h-[120px]"
            placeholder="Paste text here for summarization."
            value={state.inputText}
            onChange={handleInputChange}
            disabled={!!state.selectedFile || !!state.urlInput || state.isLiveAudioActive}
          ></textarea>

          <div className="flex items-center my-4">
            <div className="flex-grow border-t border-gray-300 dark:border-gray-700"></div>
            <span className="flex-shrink mx-4 text-gray-500 dark:text-gray-400">OR</span>
            <div className="flex-grow border-t border-gray-300 dark:border-gray-700"></div>
          </div>

          {/* File Upload */}
          <FileUpload
            onFileChange={handleFileChange}
            selectedFile={state.selectedFile}
            onClear={handleFileClear}
            disabled={!!state.inputText || !!state.urlInput || state.isLiveAudioActive} // Disable if text or URL is present
          />

          <div className="flex items-center my-4">
            <div className="flex-grow border-t border-gray-300 dark:border-gray-700"></div>
            <span className="flex-shrink mx-4 text-gray-500 dark:text-gray-400">OR</span>
            <div className="flex-grow border-t border-gray-300 dark:border-gray-700"></div>
          </div>

          {/* URL Input */}
          <input
            type="text"
            className="w-full p-3 border border-gray-300 dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 mb-4"
            placeholder="Paste web page URL here for summarization."
            value={state.urlInput}
            onChange={handleUrlChange}
            disabled={!!state.inputText || !!state.selectedFile || state.isLiveAudioActive} // Disable if text or file is present
          />

          <div className="flex items-center my-4">
            <div className="flex-grow border-t border-gray-300 dark:border-gray-700"></div>
            <span className="flex-shrink mx-4 text-gray-500 dark:text-gray-400">OR</span>
            <div className="flex-grow border-t border-gray-300 dark:border-gray-700"></div>
          </div>

          {/* Live Audio */}
          <Button
            onClick={toggleLiveAudio}
            isLoading={state.isLoading && state.isLiveAudioActive}
            Icon={state.isLiveAudioActive ? StopCircle : Mic}
            variant={state.isLiveAudioActive ? 'danger' : 'primary'}
            disabled={!!state.inputText || !!state.selectedFile || !!state.urlInput}
            className="w-full mt-2"
          >
            {state.isLiveAudioActive ? 'Stop Live Audio' : 'Start Live Audio'}
          </Button>
          {state.isLiveAudioActive && state.transcription && (
            <div className="mt-4 p-3 bg-indigo-50 dark:bg-indigo-900/20 rounded-md text-sm text-gray-700 dark:text-gray-200">
              <p className="font-semibold mb-1">Live Transcription:</p>
              <div className="prose dark:prose-invert max-w-none text-sm">
                <ReactMarkdown>{state.transcription}</ReactMarkdown>
              </div>
              {state.isLoading && <Spinner />}
            </div>
          )}

          {state.error && (
            <p className="text-red-500 mt-4 text-center">{state.error}</p>
          )}

          {/* Action Buttons */}
          <div className="mt-6 flex justify-center gap-4 sticky bottom-0 bg-white dark:bg-gray-800 py-4 -mx-6 px-6 rounded-b-lg shadow-md">
            <Button
              onClick={handleSummarize}
              isLoading={state.isLoading && !state.isLiveAudioActive}
              disabled={!state.inputText && !state.selectedFile && !state.urlInput}
              className="flex-1"
            >
              Summarize Content
            </Button>
            <Button
              onClick={resetState}
              variant="secondary"
              Icon={RefreshCcw}
              className="flex-1"
              disabled={state.isLoading}
            >
              Reset
            </Button>
          </div>
        </div>

        {/* Summary Output Section */}
        <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg flex flex-col">
          <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4">Summary Output</h2>
          {state.isLoading && !state.isLiveAudioActive ? (
            <div className="flex-grow flex items-center justify-center">
              <Spinner />
            </div>
          ) : (
            <SummaryDisplay summary={state.summary} onCopy={handleCopySummary} tokenCount={summaryTokenCount} sourceUrls={sourceUrls} />
          )}
        </div>
      </div>
    </div>
  );
}

export default App;