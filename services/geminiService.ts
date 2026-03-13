import { GoogleGenAI, GenerateContentResponse, Part, Modality } from "@google/genai";
import { FileFormat, SummarizationResult } from '../types';
import { fileToBase64, fileToText, getUserFriendlyFileTypeName, getFileFormat } from '../utils/fileUtils';
import { createWorker, Worker } from 'tesseract.js';

/**
 * Initializes the GoogleGenAI client.
 * A new instance is created on each call to ensure the latest API_KEY (if user-selected) is used.
 */
const getGenAIClient = () => {
  if (!process.env.API_KEY) {
    throw new Error("API_KEY is not defined. Please ensure it's set in your environment or selected via the API Key dialog.");
  }
  return new GoogleGenAI({ apiKey: process.env.API_KEY });
};

// Lazy initialization for Tesseract.js worker
let ocrWorker: Worker | null = null;
const getOcrWorker = async (): Promise<Worker> => {
  if (!ocrWorker) {
    ocrWorker = await createWorker('eng', 1, {
      logger: m => console.debug('Tesseract.js logger:', m), // Optional: log progress
      cacheMethod: 'none', // Prevents caching issues in some environments
    });
  }
  return ocrWorker;
};

/**
 * Terminates the Tesseract.js OCR worker if it exists.
 * This should be called when the application or component using OCR unmounts to free resources.
 */
export const terminateOcrWorker = async () => {
  if (ocrWorker) {
    console.debug('Terminating Tesseract.js OCR worker...');
    await ocrWorker.terminate();
    ocrWorker = null;
    console.debug('Tesseract.js OCR worker terminated.');
  }
};

/**
 * Performs OCR on an image file to extract text.
 * @param file The image File object.
 * @returns A promise that resolves with the extracted text, or an empty string if no text is found or an error occurs.
 */
const performOcr = async (file: File): Promise<string> => {
  try {
    const worker = await getOcrWorker();
    const { data: { text } } = await worker.recognize(file);
    return text.trim();
  } catch (error) {
    console.warn('OCR failed for image:', error);
    return ''; // Return empty string on OCR failure
  }
};

const getStyleInstruction = (summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'): string => {
  switch (summaryStyle) {
    case 'short':
      return 'concisely in a short paragraph';
    case 'bullet':
      return 'in clear, concise bullet points';
    case 'executive':
      return 'Provide an executive summary, highlighting key findings, conclusions, and implications';
    case 'action_items':
      return 'Extract specific action items, presented as a numbered list';
    default:
      return 'concisely';
  }
};

/**
 * Summarizes text content using a Gemini text model.
 * @param text The text to summarize.
 * @param modelName The Gemini model to use (e.g., 'gemini-3-flash-preview').
 * @param summaryStyle The desired summarization style.
 * @returns A promise that resolves with the summarization result.
 */
export const summarizeText = async (text: string, modelName: string, summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'): Promise<SummarizationResult> => {
  const ai = getGenAIClient();
  try {
    const styleInstruction = getStyleInstruction(summaryStyle);
    const prompt = `Summarize the following content ${styleInstruction}: ${text}`;

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        maxOutputTokens: 500, // Limit summary length
        temperature: 0.7,
        topP: 0.9,
      },
    });
    const summary = response.text || 'No summary generated.';
    return { summary };
  } catch (error) {
    console.error('Error summarizing text:', error);
    throw new Error(`Failed to summarize text: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/**
 * Summarizes document-like files (PDF, DOCX, PPTX, CSV, Logs, Code) using a Gemini multimodal model.
 * @param file The File object to summarize.
 * @param modelName The Gemini model to use (e.g., 'gemini-3-flash-preview').
 * @param summaryStyle The desired summarization style.
 * @returns A promise that resolves with the summarization result.
 */
export const summarizeDocumentFile = async (file: File, fileFormat: FileFormat, modelName: string, summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'): Promise<SummarizationResult> => {
  const ai = getGenAIClient();
  try {
    let contentPart: Part;
    let prompt: string;
    const styleInstruction = getStyleInstruction(summaryStyle);
    const userFriendlyTypeName = getUserFriendlyFileTypeName(fileFormat);

    // Fix: Refactor the conditional check for text-like file formats
    // This makes type inference clearer and resolves "unintentional comparison" error.
    const textLikeFormats = new Set([
      FileFormat.TEXT,
      FileFormat.CSV,
      FileFormat.LOG,
      FileFormat.CODE,
    ]);

    if (textLikeFormats.has(fileFormat)) {
      const textContent = await fileToText(file);
      contentPart = { text: textContent };

      // Customize prompt based on specific text-based file formats
      switch (fileFormat) {
        case FileFormat.CODE:
          prompt = `Summarize the key functionalities, purpose, or notable patterns in this ${userFriendlyTypeName} ${styleInstruction}:`;
          break;
        case FileFormat.CSV:
          prompt = `Analyze this ${userFriendlyTypeName} and summarize key insights, trends, or notable values ${styleInstruction}:`;
          break;
        case FileFormat.LOG:
          prompt = `Review this ${userFriendlyTypeName} and summarize critical events, errors, or significant activities ${styleInstruction}:`;
          break;
        case FileFormat.TEXT:
        default: // Generic text document
          prompt = `Summarize the content of this ${userFriendlyTypeName} ${styleInstruction}:`;
          break;
      }
    } else {
      // For binary document formats (PDF, DOCX, PPTX)
      const base64Data = await fileToBase64(file);
      contentPart = {
        inlineData: {
          mimeType: file.type,
          data: base64Data,
        },
      };
      prompt = `Summarize the content of this ${userFriendlyTypeName} ${styleInstruction}. Focus on key information, main arguments, or significant data presented:`;
    }

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          { text: prompt },
          contentPart,
        ],
      },
      config: {
        maxOutputTokens: 700,
        temperature: 0.7,
        topP: 0.9,
      },
    });
    const summary = response.text || 'No summary generated.';
    return { summary };
  } catch (error) {
    console.error('Error summarizing document file:', error, file.type);
    throw new Error(`Failed to summarize ${file.type} file: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/**
 * Summarizes an image file using a Gemini vision model.
 * If the image contains text, OCR is performed to extract it, and both visual and textual content are used for summarization.
 * @param file The image File object to summarize.
 * @param modelName The Gemini image model to use (e.g., 'gemini-3-pro-image-preview').
 * @param summaryStyle The desired summarization style.
 * @returns A promise that resolves with the summarization result.
 */
export const summarizeImage = async (file: File, modelName: string, summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'): Promise<SummarizationResult> => {
  const ai = getGenAIClient();
  try {
    const styleInstruction = getStyleInstruction(summaryStyle);
    const userFriendlyTypeName = getUserFriendlyFileTypeName(getFileFormat(file));
    const base64Data = await fileToBase64(file);

    // Perform OCR on the image
    const ocrText = await performOcr(file);

    const contents: Part[] = [];
    let promptText: string;

    if (ocrText) {
      promptText = `This ${userFriendlyTypeName} contains both visual content and extracted text. Summarize the key visual elements, actions, and overall theme, and integrate relevant information from the extracted text: "${ocrText}" ${styleInstruction}.`;
    } else {
      promptText = `Summarize the visual content of this ${userFriendlyTypeName}, describing key objects, actions, and overall theme ${styleInstruction}.`;
    }

    contents.push({ text: promptText });
    contents.push({
      inlineData: {
        mimeType: file.type,
        data: base64Data,
      },
    });

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: contents,
      },
      config: {
        maxOutputTokens: 300,
        temperature: 0.4,
      },
    });
    const summary = response.text || 'No summary generated.';
    return { summary };
  } catch (error) {
    console.error('Error summarizing image:', error);
    throw new Error(`Failed to summarize image: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/**
 * Summarizes an audio file by transcribing and then summarizing the transcription.
 * @param file The audio File object to summarize.
 * @param modelName The Gemini model to use (e.g., 'gemini-3-flash-preview').
 * @param summaryStyle The desired summarization style.
 * @returns A promise that resolves with the summarization result.
 */
export const summarizeAudioFile = async (file: File, modelName: string, summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'): Promise<SummarizationResult> => {
  const ai = getGenAIClient();
  try {
    const styleInstruction = getStyleInstruction(summaryStyle);
    // Fix: Use the imported getFileFormat function
    const userFriendlyTypeName = getUserFriendlyFileTypeName(getFileFormat(file));
    const base64Data = await fileToBase64(file);
    const prompt = `Transcribe this ${userFriendlyTypeName}, then summarize the transcription ${styleInstruction}. Focus on the main topic and key points discussed.`;

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: file.type,
              data: base64Data,
            },
          },
        ],
      },
      config: {
        maxOutputTokens: 600,
        temperature: 0.6,
      },
    });
    const summary = response.text || 'No summary generated.';
    return { summary };
  } catch (error) {
    console.error('Error summarizing audio:', error);
    throw new Error(`Failed to summarize audio: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/**
 * Summarizes a video file by analyzing its content and providing a summary.
 * Note: Direct video summarization in a multimodal model can be resource-intensive and may require
 * specific video analysis capabilities. This uses a general multimodal model.
 * @param file The video File object to summarize.
 * @param modelName The Gemini model to use (e.g., 'gemini-3-flash-preview').
 * @param summaryStyle The desired summarization style.
 * @returns A promise that resolves with the summarization result.
 */
export const summarizeVideoFile = async (file: File, modelName: string, summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'): Promise<SummarizationResult> => {
  const ai = getGenAIClient();
  try {
    const styleInstruction = getStyleInstruction(summaryStyle);
    // Fix: Use the imported getFileFormat function
    const userFriendlyTypeName = getUserFriendlyFileTypeName(getFileFormat(file));
    const base64Data = await fileToBase64(file);
    const prompt = `Summarize the main events, theme, or narrative of this ${userFriendlyTypeName} ${styleInstruction}.`;

    const response: GenerateContentResponse = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: file.type,
              data: base64Data,
            },
          },
        ],
      },
      config: {
        maxOutputTokens: 600,
        temperature: 0.5,
      },
    });
    const summary = response.text || 'No summary generated.';
    return { summary };
  } catch (error) {
    console.error('Error summarizing video:', error);
    throw new Error(`Failed to summarize video: ${error instanceof Error ? error.message : String(error)}`);
  }
};

/**
 * Summarizes content from a given URL by instructing the Gemini model to use its `googleSearch` tool
 * to fetch and summarize the web page content. This bypasses client-side CORS restrictions.
 * @param url The URL of the web page to summarize.
 * @param modelName The Gemini model to use (e.g., 'gemini-3-flash-preview').
 * @param summaryStyle The desired summarization style.
 * @returns A promise that resolves with the summarization result, including source URLs if available.
 */
export const summarizeUrlContent = async (url: string, modelName: string, summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items'): Promise<SummarizationResult> => {
  const ai = getGenAIClient();
  try {
    const styleInstruction = getStyleInstruction(summaryStyle);
    // Instruct the model to summarize the content from the URL using its googleSearch tool
    const prompt = `Summarize the content of the web page found at ${url} ${styleInstruction}.`;

    const geminiResponse: GenerateContentResponse = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          { text: prompt },
          // The model will use the googleSearch tool with the URL from the prompt
          // and provide the summary based on its internal fetching.
        ],
      },
      config: {
        maxOutputTokens: 700,
        temperature: 0.7,
        topP: 0.9,
        tools: [{ googleSearch: {} }], // Enable Google Search for grounding and source extraction
      },
    });

    const summary = geminiResponse.text || 'No summary generated.';
    const sourceUrls = geminiResponse.candidates?.[0]?.groundingMetadata?.groundingChunks?.map(chunk => {
      if (chunk.web) {
        return { uri: chunk.web.uri, title: chunk.web.title };
      }
      return undefined;
    }).filter(Boolean) as { uri: string; title?: string }[] | undefined;

    return { summary, sourceUrls };
  } catch (error) {
    console.error('Error summarizing URL content:', error);
    // General error message for API failures
    throw new Error(`Failed to summarize URL content via Gemini API: ${error instanceof Error ? error.message : String(error)}`);
  }
};


/**
 * Establishes a live audio session for real-time transcription and summarization.
 * @param onTranscriptionUpdate Callback for real-time transcription updates.
 * @param onSummaryUpdate Callback for when a summary is available after a turn.
 * @param onModelAudioChunk Callback to receive base64 encoded audio chunks from the model for playback.
 * @param onSessionClose Callback when the session closes.
 * @param onError Callback for errors during the session.
 * @param summaryStyle The desired summarization style for the live conversation.
 * @returns A promise that resolves with the LiveSession instance.
 */
export const startLiveAudioSession = async (
  onTranscriptionUpdate: (text: string) => void,
  onSummaryUpdate: (summary: string) => void,
  onModelAudioChunk: (base64Audio: string) => void, // New callback for model audio
  onSessionClose: (e: CloseEvent) => void,
  onError: (e: ErrorEvent) => void,
  summaryStyle: 'short' | 'bullet' | 'executive' | 'action_items',
): Promise<Awaited<ReturnType<GoogleGenAI['live']['connect']>>> => {
  const ai = getGenAIClient();
  let currentInputTranscription = '';
  let currentOutputTranscription = '';
  let fullConversationTranscription = '';

  const getLiveSummaryInstruction = (style: 'short' | 'bullet' | 'executive' | 'action_items'): string => {
    switch (style) {
      case 'short':
        return 'a short paragraph summary';
      case 'bullet':
        return 'a bullet point summary';
      case 'executive':
        return 'an executive summary with key findings';
      case 'action_items':
        return 'a list of action items';
      default:
        return 'a concise summary';
    }
  };

  // Function to summarize the accumulated transcription
  const summarizeConversation = async (conversationText: string): Promise<string> => {
    try {
      const chat = ai.chats.create({
        model: 'gemini-3-flash-preview', // Use a text model for summarization
        config: {
          maxOutputTokens: 300,
          temperature: 0.7,
        },
      });
      const styleInstruction = getStyleInstruction(summaryStyle);
      const prompt = `Provide a summary of the following conversation so far ${styleInstruction}: ${conversationText}`;
      const response = await chat.sendMessage({ message: prompt });
      return response.text || 'Could not summarize conversation.';
    } catch (err) {
      console.error('Error summarizing live conversation:', err);
      return `Error summarizing conversation: ${err instanceof Error ? err.message : String(err)}`;
    }
  };

  const sessionPromise = ai.live.connect({
    model: 'gemini-2.5-flash-native-audio-preview-12-2025',
    callbacks: {
      onopen: () => {
        console.debug('Live audio session opened.');
        currentInputTranscription = ''; // Reset transcription on open
        currentOutputTranscription = '';
        fullConversationTranscription = '';
      },
      onmessage: async (message) => {
        if (message.serverContent?.inputTranscription) {
          const text = message.serverContent.inputTranscription.text;
          currentInputTranscription += text;
          onTranscriptionUpdate(currentInputTranscription); // Update UI with user input transcription
        }
        if (message.serverContent?.outputTranscription) {
          const text = message.serverContent.outputTranscription.text;
          currentOutputTranscription += text;
          // Optionally update UI with model output transcription
        }

        if (message.serverContent?.turnComplete) {
          const fullUserTurn = currentInputTranscription.trim();
          const fullModelTurn = currentOutputTranscription.trim();

          if (fullUserTurn) {
            console.debug('User input:', fullUserTurn);
            fullConversationTranscription += `User: ${fullUserTurn}\n`;
          }
          if (fullModelTurn) {
            console.debug('Model output:', fullModelTurn);
            fullConversationTranscription += `Model: ${fullModelTurn}\n`;
          }

          // Summarize the ongoing conversation
          const summary = await summarizeConversation(fullConversationTranscription);
          onSummaryUpdate(summary);

          // Reset for next turn
          currentInputTranscription = '';
          currentOutputTranscription = '';
        }

        // Handle audio output from the model
        const base64EncodedAudioString = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
        if (base64EncodedAudioString) {
          onModelAudioChunk(base64EncodedAudioString); // Send the audio chunk for playback
        }
      },
      onerror: (e) => {
        console.error('Live audio session error:', e);
        onError(e);
      },
      onclose: (e) => {
        console.debug('Live audio session closed.');
        onSessionClose(e);
      },
    },
    config: {
      responseModalities: [Modality.AUDIO],
      outputAudioTranscription: {}, // Enable transcription for model output audio
      inputAudioTranscription: {}, // Enable transcription for user input audio
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Zephyr' } },
      },
      systemInstruction: `You are an AI assistant specialized in summarizing content. You will engage in a conversation and provide real-time updates of the summary of the conversation. Focus on providing ${getLiveSummaryInstruction(summaryStyle)}.`,
    },
  });

  return sessionPromise;
};