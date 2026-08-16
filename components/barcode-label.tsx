"use client";

import { useEffect, useRef } from "react";
import JsBarcode from "jsbarcode";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

interface BarcodeLabelProps {
  /** The data string to encode (pipe-separated composite) */
  value: string;
  /** Label type for display */
  type: "extrusion" | "sheet";
  /** Human-readable detail lines shown above the barcode */
  details: { label: string; value: string }[];
}

export function BarcodeLabel({ value, type, details }: BarcodeLabelProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (svgRef.current && value) {
      try {
        JsBarcode(svgRef.current, value, {
          format: "CODE128",
          width: 1.3,
          height: 40,
          displayValue: true,
          fontSize: 10,
          margin: 4,
          textMargin: 2,
        });
      } catch {
        // If the value can't be encoded, clear the SVG
        if (svgRef.current) svgRef.current.innerHTML = "";
      }
    }
  }, [value]);

  return (
    <div className="barcode-label inline-block border rounded-md p-3 bg-white text-black text-xs">
      <div className="text-center font-bold text-sm mb-1 uppercase">
        {type === "extrusion" ? "Extrusion" : "Sheet Goods"}
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 mb-2">
        {details.map((d) => (
          <div key={d.label}>
            <span className="font-semibold">{d.label}:</span> {d.value}
          </div>
        ))}
      </div>
      <div className="flex justify-center">
        <svg ref={svgRef} />
      </div>
    </div>
  );
}

interface PrintButtonProps {
  /** Print a single barcode label */
  barcodeValue: string;
  type: "extrusion" | "sheet";
  details: { label: string; value: string }[];
}

/**
 * Renders a print button that opens a print-optimized window for a single barcode label.
 */
export function PrintBarcodeButton({ barcodeValue, type, details }: PrintButtonProps) {
  const handlePrint = () => {
    printBarcodeLabels([{ value: barcodeValue, type, details }]);
  };

  return (
    <Button variant="outline" size="sm" onClick={handlePrint} title="Print barcode label">
      <Printer className="w-3 h-3" />
    </Button>
  );
}

export interface BarcodePrintItem {
  value: string;
  type: "extrusion" | "sheet";
  details: { label: string; value: string }[];
}

/**
 * Open a print-optimized window with one or more barcode labels.
 * Uses JsBarcode to render Code 128 into inline SVGs for crisp printing.
 */
export function printBarcodeLabels(items: BarcodePrintItem[]) {
  const printWindow = window.open("", "_blank", "width=600,height=800");
  if (!printWindow) return;

  const labelsHtml = items
    .map((item) => {
      const detailsHtml = item.details
        .map(
          (d) =>
            `<div><span style="font-weight:600">${escapeHtml(d.label)}:</span> ${escapeHtml(d.value)}</div>`
        )
        .join("");

      return `
        <div class="label">
          <div style="text-align:center;font-weight:bold;font-size:14px;margin-bottom:4px;text-transform:uppercase">
            ${item.type === "extrusion" ? "Extrusion" : "Sheet Goods"}
          </div>
          <div class="details">${detailsHtml}</div>
          <div style="text-align:center;margin-top:6px">
            <svg id="bc-${Math.random().toString(36).slice(2)}"></svg>
          </div>
        </div>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html>
<head>
  <title>Barcode Labels</title>
  <style>
    @media print {
      body { margin: 0; }
      .no-print { display: none !important; }
      .label { page-break-inside: avoid; }
    }
    body { font-family: Arial, sans-serif; font-size: 11px; padding: 10px; }
    .label { border: 1px solid #ccc; padding: 8px; margin-bottom: 8px; max-width: 340px; }
    .details { display: grid; grid-template-columns: 1fr 1fr; gap: 2px 12px; margin-bottom: 6px; }
    .no-print { text-align: center; margin-bottom: 16px; }
    .no-print button {
      padding: 8px 24px; font-size: 14px; cursor: pointer;
      background: #2563eb; color: white; border: none; border-radius: 4px;
    }
    .no-print button:hover { background: #1d4ed8; }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()">Print Labels</button>
  </div>
  ${labelsHtml}
  <script src="https://cdn.jsdelivr.net/npm/jsbarcode@3.11.6/dist/JsBarcode.all.min.js"><\/script>
  <script>
    var items = ${JSON.stringify(items.map((i) => i.value))};
    var svgs = document.querySelectorAll('svg[id^="bc-"]');
    svgs.forEach(function(svg, idx) {
      try {
        JsBarcode(svg, items[idx], {
          format: "CODE128",
          width: 2,
          height: 60,
          displayValue: true,
          fontSize: 12,
          margin: 8,
          textMargin: 4
        });
      } catch(e) { console.error(e); }
    });
  <\/script>
</body>
</html>`;

  printWindow.document.write(html);
  printWindow.document.close();
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
