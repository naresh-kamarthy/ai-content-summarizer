import React, { useState, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import { Link, ClipboardCopy } from 'lucide-react';
import rehypeRaw from 'rehype-raw'; // For rendering raw HTML if present
import remarkGfm from 'remark-gfm'; // For GitHub Flavored Markdown
import Button from './Button'; // Import the Button component
import { SummaryDisplayProps } from '@/types';

const SummaryDisplay: React.FC<SummaryDisplayProps> = ({ summary, sourceUrls, onCopy, tokenCount }) => {
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    if (isCopied) {
      const timer = setTimeout(() => {
        setIsCopied(false);
      }, 2000); // Reset "Copied!" message after 2 seconds
      return () => clearTimeout(timer);
    }
  }, [isCopied]);

  if (!summary) {
    return (
      <div className="p-6 bg-gray-100 dark:bg-gray-800 rounded-lg text-gray-500 dark:text-gray-400">
        <p>Your summary will appear here.</p>
      </div>
    );
  }

  return (
    <div className="p-6 bg-gray-100 dark:bg-gray-800 rounded-lg shadow-inner">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xl font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-2">
          Summary:
          {tokenCount > 0 && (
            <span className="text-gray-500 dark:text-gray-400 text-sm font-normal">(Tokens: {tokenCount})</span>
          )}
        </h3>
        <Button
          onClick={onCopy}
          variant="secondary"
          Icon={ClipboardCopy}
          iconPlacement="left"
          className="px-3 py-1 text-sm"
          disabled={!summary || isCopied}
          title={isCopied ? "Copied!" : "Copy to Clipboard"}
        >
          {isCopied ? 'Copied!' : 'Copy'}
        </Button>
      </div>
      <div className="prose dark:prose-invert max-w-none">
        <ReactMarkdown rehypePlugins={[rehypeRaw]} remarkPlugins={[remarkGfm]}>
          {summary}
        </ReactMarkdown>
      </div>
      {sourceUrls && sourceUrls.length > 0 && (
        <div className="mt-6 border-t pt-4 border-gray-200 dark:border-gray-700">
          <h4 className="text-lg font-semibold mb-2 text-gray-700 dark:text-gray-300">Sources:</h4>
          <ul className="space-y-2">
            {sourceUrls.map((source, index) => (
              <li key={index} className="flex items-center text-sm">
                <Link size={16} className="text-blue-500 mr-2 flex-shrink-0" />
                <a
                  href={source.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline dark:text-blue-400 break-all"
                  title={source.title || source.uri}
                >
                  {source.title || source.uri}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default SummaryDisplay;