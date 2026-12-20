#!/usr/bin/env node
// Converts HTML files to PDF with headless Chrome. Form controls in the HTML
// (text inputs, textareas, checkboxes) become fillable PDF fields.
//
//   node scripts/html-to-pdf.mjs <file.html> [more.html ...] [--out <file.pdf>]
//
// Each PDF is written next to its HTML file unless --out is given (one input only).
// Page size and margins come from the document's own @page rule.
// Set CHROME_PATH if Chrome isn't in a standard location.

import { existsSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer-core";
import { PDFDocument, PDFHexString, PDFName, StandardFonts, TextAlignment, rgb } from "pdf-lib";

const FIELD_URL = "https://pdf-field.invalid/#";

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
];

function findChrome() {
  const found = CHROME_CANDIDATES.find((candidate) => candidate && existsSync(candidate));
  if (!found) {
    throw new Error("Chrome not found. Install Google Chrome or set CHROME_PATH to a Chromium-based browser.");
  }
  return found;
}

function parseArgs(argv) {
  const inputs = [];
  let out = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--out" || argv[i] === "-o") out = argv[++i];
    else if (argv[i] === "--help" || argv[i] === "-h") return { help: true };
    else inputs.push(argv[i]);
  }
  return { inputs, out };
}

// Runs in the page. Describes every form control and pins an invisible link over
// each one. Chrome writes links into the PDF as annotations with exact, per-page
// rectangles, which tells us where each field ends up after pagination.
function prepareFields(fieldUrl) {
  const fields = [];
  const skipped = [];
  for (const el of document.querySelectorAll("input, textarea, select")) {
    const type = el.tagName === "TEXTAREA" ? "textarea" : el.tagName === "SELECT" ? "select" : el.type;
    if (type === "hidden") continue;
    if (!["text", "textarea", "checkbox", "date", "email", "tel", "number", "search", "url"].includes(type)) {
      skipped.push(`${type}${el.name ? ` "${el.name}"` : ""}`);
      continue;
    }
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") continue;

    const index = fields.length;
    const label = el.labels?.[0]?.textContent.trim().replace(/\s+/g, " ").replace(/:$/, "");
    const color = style.color.match(/[\d.]+/g)?.slice(0, 3).map((n) => Number(n) / 255) ?? [0, 0, 0];
    fields.push({
      name: el.name || el.id || label || `Field ${index + 1}`,
      tooltip: el.getAttribute("aria-label") || el.title || label || "",
      kind: type === "checkbox" ? "checkbox" : "text",
      multiline: type === "textarea",
      value: type === "checkbox" ? "" : el.value,
      checked: type === "checkbox" && el.checked,
      maxLength: el.maxLength > 0 ? el.maxLength : null,
      required: el.required,
      readOnly: el.readOnly,
      fontSize: parseFloat(style.fontSize) * 0.75,
      bold: Number(style.fontWeight) >= 600,
      align: style.textAlign,
      // Multi-line fields keep the CSS padding so text doesn't touch the box edge.
      inset:
        type === "textarea"
          ? [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].map((v) => parseFloat(v) * 0.75)
          : [0, 0, 0, 0],
      color,
    });

    // The PDF field draws the value, so the page itself is printed blank.
    if (type === "checkbox") el.checked = false;
    else el.value = "";
    el.removeAttribute("placeholder");

    const anchorName = `--pdf-field-${index}`;
    el.style.anchorName = anchorName;
    const marker = document.createElement("a");
    marker.href = fieldUrl + index;
    marker.setAttribute("aria-hidden", "true");
    marker.tabIndex = -1;
    marker.style.cssText =
      `position:absolute;position-anchor:${anchorName};top:anchor(top);left:anchor(left);` +
      "width:anchor-size(width);height:anchor-size(height);margin:0;padding:0;border:0;";
    el.after(marker);
  }
  return { fields, skipped, title: document.title, lang: document.documentElement.lang };
}

// Swaps the marker links Chrome printed for real AcroForm fields.
async function addFormFields(pdf, fields) {
  const form = pdf.getForm();
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const usedNames = new Set();
  const placed = new Set();

  for (const page of pdf.getPages()) {
    const annots = page.node.Annots();
    if (!annots) continue;
    for (let i = annots.size() - 1; i >= 0; i--) {
      const annot = annots.lookup(i);
      const uri = annot.get?.(PDFName.of("A")) && annot.lookup(PDFName.of("A")).lookup(PDFName.of("URI"));
      const text = uri?.decodeText?.() ?? "";
      if (!text.startsWith(FIELD_URL)) continue;
      annots.remove(i);

      const index = Number(text.slice(FIELD_URL.length));
      const field = fields[index];
      // A control split across a page break gets one field, on the first piece we see.
      if (!field || placed.has(index)) continue;
      placed.add(index);

      const [x1, y1, x2, y2] = annot.lookup(PDFName.of("Rect")).asArray().map((n) => n.asNumber());
      const [top, right, bottom, left] = field.inset;
      const box = {
        x: Math.min(x1, x2) + left,
        y: Math.min(y1, y2) + bottom,
        width: Math.abs(x2 - x1) - left - right,
        height: Math.abs(y2 - y1) - top - bottom,
      };

      // PDF field names must be unique and can't contain periods.
      let name = field.name.replace(/\./g, " ").trim();
      for (let n = 2; usedNames.has(name); n++) name = `${field.name} ${n}`;
      usedNames.add(name);

      // No border or fill: the HTML already drew the line or box behind the field.
      const look = { ...box, borderWidth: 0, borderColor: undefined, backgroundColor: undefined };
      let pdfField;
      if (field.kind === "checkbox") {
        pdfField = form.createCheckBox(name);
        pdfField.addToPage(page, { ...look, textColor: rgb(...field.color) });
        if (field.checked) pdfField.check();
      } else {
        pdfField = form.createTextField(name);
        if (field.multiline) pdfField.enableMultiline();
        if (field.maxLength) pdfField.setMaxLength(field.maxLength);
        if (field.value) pdfField.setText(field.value);
        pdfField.setAlignment(
          { center: TextAlignment.Center, right: TextAlignment.Right, end: TextAlignment.Right }[field.align] ??
            TextAlignment.Left,
        );
        pdfField.addToPage(page, { ...look, textColor: rgb(...field.color), font: field.bold ? bold : regular });
        pdfField.setFontSize(field.fontSize);
      }
      if (field.required) pdfField.enableRequired();
      if (field.readOnly) pdfField.enableReadOnly();
      if (field.tooltip) pdfField.acroField.dict.set(PDFName.of("TU"), PDFHexString.fromText(field.tooltip));
    }
  }
  return placed.size;
}

async function convert(browser, input, output) {
  const page = await browser.newPage();
  try {
    await page.goto(pathToFileURL(input).href, { waitUntil: "networkidle0" });
    await page.emulateMediaType("print");
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const { fields, skipped, title, lang } = await page.evaluate(prepareFields, FIELD_URL);
    const printed = await page.pdf({ preferCSSPageSize: true, printBackground: true });

    const pdf = await PDFDocument.load(printed);
    const placed = fields.length ? await addFormFields(pdf, fields) : 0;
    if (title) pdf.setTitle(title, { showInWindowTitleBar: true });
    if (lang) pdf.setLanguage(lang);
    await writeFile(output, await pdf.save());

    const pages = pdf.getPageCount();
    const summary = [`${pages} page${pages === 1 ? "" : "s"}`];
    if (fields.length) summary.push(`${placed} fillable field${placed === 1 ? "" : "s"}`);
    console.log(`${path.relative(process.cwd(), output)} (${summary.join(", ")})`);
    if (placed < fields.length) {
      console.warn(`  Warning: ${fields.length - placed} form control(s) could not be placed as PDF fields.`);
    }
    if (skipped.length) {
      console.warn(`  Warning: unsupported form controls were printed but are not fillable: ${skipped.join(", ")}`);
    }
  } finally {
    await page.close();
  }
}

async function main() {
  const { inputs, out, help } = parseArgs(process.argv.slice(2));
  if (help || !inputs?.length) {
    console.log("Usage: node scripts/html-to-pdf.mjs <file.html> [more.html ...] [--out <file.pdf>]");
    process.exit(help ? 0 : 1);
  }
  if (out && inputs.length > 1) throw new Error("--out can only be used with a single input file.");

  const jobs = inputs.map((input) => {
    const source = path.resolve(input);
    if (!existsSync(source)) throw new Error(`File not found: ${input}`);
    return { source, target: path.resolve(out ?? source.replace(/\.html?$/i, "") + ".pdf") };
  });

  const browser = await puppeteer.launch({ executablePath: findChrome() });
  try {
    for (const { source, target } of jobs) await convert(browser, source, target);
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
