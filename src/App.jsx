import { useState, useRef } from "react";
import * as pdfjsLib from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export default function App() {
  const [rows, setRows] = useState([]);
  const [copied, setCopied] = useState(false);
  const tableRef = useRef(null);

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const rowsByY = {};

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();

      textContent.items.forEach((item) => {
        const text = item.str.trim();
        if (!text) return;

        const rawY = item.transform[5];
        const x = item.transform[4];
        const matchedY =
          Object.keys(rowsByY).find((y) => Math.abs(y - rawY) < 3) || rawY;

        if (!rowsByY[matchedY]) rowsByY[matchedY] = [];
        rowsByY[matchedY].push({ x, text });
      });
    }

    const sortedRows = Object.keys(rowsByY)
      .sort((a, b) => b - a)
      .map((y) =>
        rowsByY[y].sort((a, b) => a.x - b.x).map((cell) => cell.text),
      );

    console.log("Extracted PDF rows:", sortedRows);

    // Map rows into structured objects (adjust filtering for your specific PDF)
    const parsedItems = sortedRows
      .filter((cols) => cols.length >= 2)
      .map((cols) => ({
        partNumber: cols[0],
        description: cols.slice(1).join(" "),
      }));

    setRows(parsedItems);
  };

  const handleCopyForOutlook = async () => {
    if (!tableRef.current) return;
    const html = tableRef.current.outerHTML;
    const text = tableRef.current.innerText;

    await navigator.clipboard.write([
      new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([text], { type: "text/plain" }),
      }),
    ]);

    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Inline styles are kept directly on elements so Outlook preserves borders on paste
  const cellStyle = {
    border: "1px solid #000",
    padding: "6px 10px",
    textAlign: "left",
  };

  return (
    <div
      style={{
        fontFamily: "Arial, sans-serif",
        maxWidth: 800,
        margin: "2rem auto",
        padding: "0 1rem",
      }}
    >
      <h2>Packing List Extractor</h2>
      <input type="file" accept="application/pdf" onChange={handleFileUpload} />

      {rows.length > 0 && (
        <>
          <button
            onClick={handleCopyForOutlook}
            style={{
              marginLeft: "1rem",
              padding: "8px 16px",
              cursor: "pointer",
            }}
          >
            {copied ? "Copied! Paste into Outlook" : "Copy Table for Outlook"}
          </button>

          <table
            ref={tableRef}
            style={{
              borderCollapse: "collapse",
              width: "100%",
              marginTop: "1.5rem",
              fontFamily: "Calibri, sans-serif",
              fontSize: "11pt",
            }}
          >
            <thead>
              <tr>
                <th style={{ ...cellStyle, backgroundColor: "#d9e1f2" }}>
                  Part Number
                </th>
                <th style={{ ...cellStyle, backgroundColor: "#d9e1f2" }}>
                  Description
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, idx) => (
                <tr key={idx}>
                  <td style={cellStyle}>{row.partNumber}</td>
                  <td style={cellStyle}>{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
