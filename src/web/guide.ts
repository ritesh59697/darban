// /guide: the outside-user guide, rendered from docs/USER-GUIDE.md (single source) into the Darban tokens.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { marked } from "marked";

const md = () => readFileSync(fileURLToPath(new URL("../../docs/USER-GUIDE.md", import.meta.url)), "utf8");
const shell = readFileSync(fileURLToPath(new URL("./guide.html", import.meta.url)), "utf8");

/** origin: the public origin this request came in on, so links in the guide point at this deployment. */
export function renderGuide(origin: string) {
  const body = marked.parse(md().replaceAll("https://<darban-host>", origin).replaceAll("(img/", "(/docs/img/"), { async: false }) as string;
  return shell.replace("{{body}}", body);
}
