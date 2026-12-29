export default function KineticText({
  text,
  highlight = '',
  as: Tag = 'h1',
  className = '',
  style = {}
}) {
  const words = String(text || '').split(' ');
  const highlightLower = highlight.toLowerCase();

  return (
    <Tag className={`kinetic-heading ${className}`.trim()} style={style}>
      {words.map((word, idx) => {
        const clean = word.replace(/[^a-zA-Z0-9-]/g, '').toLowerCase();
        const isHighlight = highlightLower && highlightLower.split(' ').includes(clean);
        return (
          <span
            key={`${word}-${idx}`}
            className={`kinetic-word${isHighlight ? ' is-accent' : ''}`}
            style={{ '--word-index': idx }}
          >
            {word}{idx < words.length - 1 ? '\u00A0' : ''}
          </span>
        );
      })}
    </Tag>
  );
}
