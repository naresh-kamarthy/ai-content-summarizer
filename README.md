# AI Content Summarizer

A powerful, multimodal content summarization application built with **React 19** and **Google's Gemini API**. This tool allows users to summarize text, documents, images, audio, video, and web pages with ease.

[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)](https://react.dev/)
[![TS Strict](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)
[![Gemini 2.5 flash native audio preview](https://img.shields.io/badge/Gemini-2.5%20flash%20native%20audio%20preview-blue.svg)](https://ai.google.dev/)

## Features

-   **Multi-Modal Input Support**:
    -   **Text**: Paste any text directly.
    -   **Documents**: PDF, DOCX, PPTX, CSV, LOG, Code files.
    -   **Images**: JPEG, PNG, GIF, HEIC (with OCR capabilities).
    -   **Audio**: MP3, WAV, PCM.
    -   **Video**: MP4, WEBM, MOV.
    -   **Web Content**: Summarize directly from URLs.
-   **Live Audio Transcription**: Real-time transcription and summarization using your microphone.
-   **Customizable Summaries**: Choose from:
    -   Short Summary
    -   Bullet Points
    -   Executive Summary
    -   Action Items
-   **Modern Tech Stack**: Built with the latest web technologies for speed and responsiveness.
-   **Secure**: Uses Google Cloud API keys securely.

![AI Content Summarizer](<assets/AI Content Summarizer.png>)

## Tech Stack

-   **Framework**: [React 19](https://react.dev/)
-   **Build Tool**: [Vite](https://vitejs.dev/)
-   **Styling**: [Tailwind CSS v4](https://tailwindcss.com/)
-   **AI Engine**: [Google GenAI SDK](https://www.npmjs.com/package/@google/genai)
-   **Icons**: [Lucide React](https://lucide.dev/)
-   **Markdown Rendering**: `react-markdown`

## Prerequisites

Before running the application, ensure you have the following installed:

-   [Node.js](https://nodejs.org/) (v18 or higher recommended)
-   Comparison tool (optional, for development)

You will also need a **Google Cloud Project** with the **Gemini API** enabled and a valid API Key.

## Installation

1.  Clone the repository:
    ```bash
    git clone https://github.com/your-username/ai-summarizer.git
    cd ai-summarizer
    ```

2.  Install dependencies:
    ```bash
    npm install
    ```

## Running the App

### Development Mode

1.  Start the development server:
    ```bash
    npm run dev
    ```
2.  Open your browser and navigate to `http://localhost:3000` (or the port shown in your terminal).
3.  When prompted, select or enter your **Gemini API Key**.

### Building for Production

To build the application for production deployment:

```bash
npm run build
```

The output files will be in the `dist` directory.

## Usage Guide

1.  **Select API Key**: Click the "Select API Key" button to authenticate with Google's AI Studio.
2.  **Choose Input Method**:
    -   **Text**: Type or paste text into the text area.
    -   **File**: Click "Upload File" to select a document, image, or media file.
    -   **URL**: Paste a link to a web page.
    -   **Live Audio**: Click "Start Live Audio" to begin transcribing and summarizing speech in real-time.
3.  **Select Style**: Choose your preferred summary format (e.g., Bullet Points, Executive Summary).
4.  **Summarize**: Click "Summarize Content" and wait for the AI to generate your summary.
5.  **Copy**: Use the copy button to save the summary to your clipboard.

## License

This project is open-source and available under the content license provided in the repository.
