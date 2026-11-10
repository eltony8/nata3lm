import { notFound } from "next/navigation";

/** Any path under /ar or /en that no route handles renders the localized 404. */
export default function CatchAll() {
  notFound();
}
