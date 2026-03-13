import { Blob as GenAIBlob } from '@google/genai';
import { AudioDecodedData } from '../types';

/**
 * Encodes a Uint8Array into a base64 string.
 * @param bytes The Uint8Array to encode.
 * @returns The base64 encoded string.
 */
export function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Decodes a base64 string into a Uint8Array.
 * @param base64 The base64 string to decode.
 * @returns The decoded Uint8Array.
 */
export function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Decodes raw PCM audio data into an AudioBuffer.
 * The audio bytes returned by the API is raw PCM data. It is not a standard file format
 * like `.wav`, `.mpeg`, or `.mp3`, it contains no header information.
 * @param data The Uint8Array containing raw PCM audio data.
 * @param ctx The AudioContext to use for decoding.
 * @param sampleRate The sample rate of the audio data.
 * @param numChannels The number of audio channels.
 * @returns A promise that resolves with the decoded AudioBuffer.
 */
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

/**
 * Plays an AudioBuffer at a specified start time.
 * @param audioBuffer The AudioBuffer to play.
 * @param ctx The AudioContext for playback.
 * @param destinationNode The AudioNode to connect the source to.
 * @param nextStartTime The time (in seconds) when the audio should start.
 * @param onEnded Callback function to be called when the audio playback ends.
 * @returns An object containing the AudioBuffer and the AudioBufferSourceNode.
 */
export function playAudioBuffer(
  audioBuffer: AudioBuffer,
  ctx: AudioContext,
  destinationNode: AudioNode,
  nextStartTime: number,
  onEnded: () => void,
): AudioDecodedData {
  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;
  source.connect(destinationNode);
  source.addEventListener('ended', onEnded);
  source.start(nextStartTime);

  return { buffer: audioBuffer, source };
}

/**
 * Creates a Blob object for the Live API from Float32Array audio data.
 * @param data The Float32Array containing audio samples.
 * @returns A Blob object with base64 encoded data and mimeType 'audio/pcm'.
 */
export function createPcmBlob(data: Float32Array): GenAIBlob {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768; // Convert Float32 to Int16
  }
  return {
    data: encodeBase64(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000', // Use a fixed sample rate for input
  };
}