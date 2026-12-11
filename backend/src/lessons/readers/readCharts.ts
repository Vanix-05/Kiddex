// Reads the charts that Word and PowerPoint keep as data (Insert > Chart), not as pictures.
// A chart part keeps a copy of its numbers, so we can write the chart out as text exactly,
// with no AI:   Chart: Where is Earth's water?
//               Category | Percent of water
//               Oceans | 96.5
import type JSZip from "jszip";
import { decodeXmlEntities } from "../cleanText";
import { attributeOf, partLinks } from "./officeParts";

/** The text of every chart a part shows (<c:chart r:id="...">), in order. */
export async function chartTexts(zip: JSZip, partPath: string, xml: string): Promise<string[]> {
  const links = await partLinks(zip, partPath);
  const texts: string[] = [];
  for (const tag of xml.match(/<c:chart\s[^>]*>/g) ?? []) {
    const chartPath = links.get(attributeOf(tag, "r:id") ?? "");
    const chartXml = chartPath ? await zip.file(chartPath)?.async("string") : undefined;
    const text = chartXml ? chartXmlToText(chartXml) : null;
    if (text) texts.push(text);
  }
  return texts;
}

/** One chart as text, or null when it has no numbers we can read. */
export function chartXmlToText(xml: string): string | null {
  const titleXml = /<c:title>([\s\S]*?)<\/c:title>/.exec(xml)?.[1] ?? "";
  const title = runText(titleXml);

  const series = (xml.match(/<c:ser>[\s\S]*?<\/c:ser>/g) ?? []).map((ser, index) => ({
    name: points(/<c:tx>([\s\S]*?)<\/c:tx>/.exec(ser)?.[1] ?? "")[0] ?? `Series ${index + 1}`,
    categories: points(/<c:(?:cat|xVal)>([\s\S]*?)<\/c:(?:cat|xVal)>/.exec(ser)?.[1] ?? ""),
    values: points(/<c:(?:val|yVal)>([\s\S]*?)<\/c:(?:val|yVal)>/.exec(ser)?.[1] ?? ""),
  }));
  if (!series.some((s) => s.values.some((v) => v !== undefined))) return null;

  const categories = series.find((s) => s.categories.length)?.categories ?? [];
  const rowCount = Math.max(categories.length, ...series.map((s) => s.values.length));
  const lines = [title ? `Chart: ${title}` : "Chart:", ["Category", ...series.map((s) => s.name)].join(" | ")];
  for (let row = 0; row < rowCount; row++) {
    lines.push([categories[row] ?? `${row + 1}`, ...series.map((s) => s.values[row] ?? "")].join(" | "));
  }
  return lines.join("\n");
}

/** The cached points of a <c:strCache> or <c:numCache>, placed by their idx. */
function points(xml: string): (string | undefined)[] {
  const list: (string | undefined)[] = [];
  for (const match of xml.matchAll(/<c:pt\s[^>]*idx="(\d+)"[^>]*>\s*<c:v>([^<]*)<\/c:v>/g)) {
    list[Number(match[1])] = decodeXmlEntities(match[2] ?? "").trim();
  }
  if (!list.length) {
    // A literal (no cache), or a title typed as rich text.
    const text = runText(xml);
    if (text) list.push(text);
  }
  return Array.from(list, (v) => v);
}

function runText(xml: string): string {
  return decodeXmlEntities((xml.match(/<a:t>([^<]*)<\/a:t>/g) ?? []).map((t) => t.slice(5, -6)).join("")).trim();
}
