import katex from "katex";

export function MathBlock({ tex, display }: { tex: string; display: boolean }) {
  let html = "";
  try {
    html = katex.renderToString(tex, {
      throwOnError: false,
      displayMode: display,
    });
  } catch {
    html = tex;
  }

  if (display) {
    return (
      <div dir="ltr" className="my-4 overflow-x-auto py-2 text-center" dangerouslySetInnerHTML={{ __html: html }} />
    );
  }

  return <span dir="ltr" className="inline-block" dangerouslySetInnerHTML={{ __html: html }} />;
}
