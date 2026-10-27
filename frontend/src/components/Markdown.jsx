import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Renders model output as GitHub-flavoured Markdown (headings, lists, tables,
 * fenced code). Styling lives in `.md` rules in index.css so answers inherit
 * the same slate ramp as the rest of the workspace.
 */
const components = {
  a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noreferrer noopener" />,
  table: ({ node: _node, ...props }) => (
    <div className="md-table-wrap">
      <table {...props} />
    </div>
  ),
  input: ({ node: _node, ...props }) => <input {...props} disabled />,
};

export default function Markdown({ children }) {
  return (
    <div className="md">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {children || ''}
      </ReactMarkdown>
    </div>
  );
}
