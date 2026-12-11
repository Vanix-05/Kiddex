// Small helpers for Word and PowerPoint files (both are zip files of XML "parts").
import path from "node:path";
import type JSZip from "jszip";

/** The _rels file of a part: "ppt/slides/slide3.xml" -> "ppt/slides/_rels/slide3.xml.rels". */
function relsPathOf(partPath: string): string {
  return path.posix.join(path.posix.dirname(partPath), "_rels", `${path.posix.basename(partPath)}.rels`);
}

/** Relationship id -> full path in the zip, for one part (links to the web are left out). */
export async function partLinks(zip: JSZip, partPath: string): Promise<Map<string, string>> {
  const links = new Map<string, string>();
  const rels = await zip.file(relsPathOf(partPath))?.async("string");
  if (!rels) return links;
  for (const tag of rels.match(/<Relationship\s[^>]*>/g) ?? []) {
    const id = attributeOf(tag, "Id");
    const target = attributeOf(tag, "Target");
    if (!id || !target || attributeOf(tag, "TargetMode") === "External") continue;
    links.set(
      id,
      target.startsWith("/") ? target.slice(1) : path.posix.normalize(path.posix.join(path.posix.dirname(partPath), target)),
    );
  }
  return links;
}

export function attributeOf(tag: string, name: string): string | undefined {
  return new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
}

/** Paths of the pictures a part shows (<a:blip r:embed="...">), in order, each once. */
export async function picturePaths(zip: JSZip, partPath: string, xml: string): Promise<string[]> {
  const links = await partLinks(zip, partPath);
  const found: string[] = [];
  for (const tag of xml.match(/<a:blip\s[^>]*>/g) ?? []) {
    const target = links.get(attributeOf(tag, "r:embed") ?? "");
    if (target && zip.file(target) && !found.includes(target)) found.push(target);
  }
  return found;
}
