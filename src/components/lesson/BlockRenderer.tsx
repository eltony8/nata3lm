import type { Block, LeafBlock } from "@/lib/lesson-body";
import { publicEmbedUrl } from "@/lib/video";
import { InlineRenderer } from "./InlineRenderer";
import { CodeBlock } from "./CodeBlock";
import { MathBlock } from "./MathBlock";
import { CheckBlock } from "./CheckBlock";
import { TabsBlock } from "./TabsBlock";

export function BlockRenderer({
  blocks,
  images,
  canInteract,
  locale,
  signInHref,
}: {
  blocks: Block[];
  images: Record<string, string>;
  canInteract: boolean;
  locale: string;
  signInHref: string;
}) {
  return (
    <div className="space-y-4">
      {blocks.map((block, idx) => (
        <SingleBlock
          key={idx}
          block={block}
          images={images}
          canInteract={canInteract}
          locale={locale}
          signInHref={signInHref}
        />
      ))}
    </div>
  );
}

function SingleBlock({
  block,
  images,
  canInteract,
  locale,
  signInHref,
}: {
  block: Block;
  images: Record<string, string>;
  canInteract: boolean;
  locale: string;
  signInHref: string;
}) {
  switch (block.type) {
    case "paragraph":
      return (
        <p className="text-ink/90 my-3 text-sm leading-relaxed sm:text-base">
          <InlineRenderer content={block.content} />
        </p>
      );

    case "heading": {
      const Tag = block.level === 2 ? "h2" : "h3";
      const sizeClass = block.level === 2 ? "text-xl sm:text-2xl mt-8 mb-4" : "text-lg sm:text-xl mt-6 mb-3";
      return (
        <Tag className={`font-display text-ink scroll-mt-20 font-bold ${sizeClass}`}>
          <InlineRenderer content={block.content} />
        </Tag>
      );
    }

    case "list": {
      const ListTag = block.ordered ? "ol" : "ul";
      const listClass = block.ordered ? "list-decimal" : "list-disc";
      return (
        <ListTag className={`${listClass} text-ink/90 my-4 ms-6 space-y-2 text-sm sm:text-base`}>
          {block.items.map((item, i) => (
            <li key={i}>
              <InlineRenderer content={item} />
            </li>
          ))}
        </ListTag>
      );
    }

    case "code":
      return <CodeBlock code={block.code} language={block.language} />;

    case "math":
      return <MathBlock tex={block.tex} display={block.display} />;

    case "image": {
      const src = images[block.fileId];
      if (!src) return null;
      return (
        <figure className="my-6">
          <img
            src={src}
            alt={locale === "ar" ? block.altAr : block.altEn}
            className="border-line mx-auto max-w-full rounded-2xl border shadow-sm"
          />
          <figcaption className="text-muted mt-2 text-center text-xs">
            {locale === "ar" ? block.altAr : block.altEn}
          </figcaption>
        </figure>
      );
    }

    case "callout": {
      const variantStyles = {
        info: "border-blue-500/30 bg-blue-500/10 text-blue-900 dark:text-blue-200",
        tip: "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200",
        warning: "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200",
        exam: "border-purple-500/30 bg-purple-500/10 text-purple-900 dark:text-purple-200",
      };
      const variantIcons = {
        info: "ℹ️",
        tip: "💡",
        warning: "⚠️",
        exam: "🎯",
      };

      return (
        <aside className={`my-5 rounded-2xl border p-4 sm:p-5 ${variantStyles[block.variant]}`}>
          <div className="flex items-start gap-3">
            <span className="shrink-0 text-xl">{variantIcons[block.variant]}</span>
            <div className="space-y-1">
              {block.title && <h4 className="text-sm font-bold">{block.title}</h4>}
              <div className="text-xs leading-relaxed sm:text-sm">
                <InlineRenderer content={block.content} />
              </div>
            </div>
          </div>
        </aside>
      );
    }

    case "check":
      return <CheckBlock question={block.question} canInteract={canInteract} locale={locale} signInHref={signInHref} />;

    case "viz":
    case "lab":
      return (
        <div className="border-line bg-surface-2 my-6 rounded-2xl border border-dashed p-8 text-center">
          <span className="mb-2 block text-2xl">⚙️</span>
          <p className="font-display text-ink text-sm font-bold">
            {locale === "ar" ? "التفاعل ده هيتفعّل قريبًا" : "Interactive widget coming soon"}
          </p>
          <p className="text-muted mt-1 text-xs">
            {block.type === "viz" ? `Widget: ${block.name}` : `Lab: ${block.kind}`}
          </p>
        </div>
      );

    case "html":
      return (
        <div className="border-line my-5 overflow-hidden rounded-2xl border">
          <iframe
            sandbox="allow-scripts"
            srcDoc={block.html}
            title="Embedded Content"
            className="h-[380px] w-full border-none"
          />
        </div>
      );

    case "video": {
      const embedUrl = publicEmbedUrl(block.source);
      if (!embedUrl) return null;
      return (
        <div className="border-line my-6 aspect-video overflow-hidden rounded-2xl border shadow-sm">
          <iframe
            src={embedUrl}
            title="Video Content"
            allow="encrypted-media; fullscreen; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            loading="lazy"
            className="size-full border-none"
          />
        </div>
      );
    }

    case "tabs":
      return (
        <TabsBlock
          tabs={block.tabs}
          panels={block.tabs.map((tab, tabIdx) => (
            <div key={tabIdx} className="space-y-4">
              {tab.blocks.map((child, i) => (
                <SingleBlock
                  key={i}
                  block={child as LeafBlock}
                  images={images}
                  canInteract={canInteract}
                  locale={locale}
                  signInHref={signInHref}
                />
              ))}
            </div>
          ))}
        />
      );

    case "steps":
      return (
        <div className="my-6 space-y-6">
          {block.steps.map((step, sIdx) => (
            <div key={sIdx} className="border-line bg-surface rounded-2xl border p-5 shadow-xs">
              <div className="mb-3 flex items-center gap-3">
                <span className="bg-primary text-primary-ink flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                  {sIdx + 1}
                </span>
                <h4 className="font-display text-ink text-base font-bold">{step.title}</h4>
              </div>
              <div className="ms-10 space-y-3">
                {step.blocks.map((child, cIdx) => (
                  <SingleBlock
                    key={cIdx}
                    block={child as LeafBlock}
                    images={images}
                    canInteract={canInteract}
                    locale={locale}
                    signInHref={signInHref}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      );

    default:
      return null;
  }
}
