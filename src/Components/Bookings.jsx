import {
  Search,
  Eye,
  CheckCircle,
  XCircle,
  X,
  MapPin,
  Phone,
  Mail,
  User,
  UserCheck,
  Wrench,
  Calendar,
  FileText,
  Loader2,
  AlertCircle,
  DollarSign,
  MessageSquare,
  Trophy,
  Star,
  Receipt,
  Printer,
  Trash2,
} from "lucide-react";

import { useEffect, useState, useCallback } from "react";
import { apiRequest, paginatedRequest } from "../lib/api";
import { useRefresh, useSocket } from "../context/SocketContext";
import Pagination from "./Pagination";
import { RefreshCw } from "lucide-react";
import ListToolbar, { StatCard } from "./shared/ListToolbar";
import CompletionTicks from "./CompletionTicks";
import { resolveMediaUrl } from "../lib/media";
import { BOOKING_CLEANUP_AGE_OPTIONS } from "../utils/bookingCleanup";

const STATUS_CONFIG = {
  pending: {
    // Bookings are approved by default as soon as they're created (they go
    // straight to the worker dashboard), so we show them as "Approved"
    // rather than "Pending" — there is no manual admin approval step.
    color: "bg-emerald-100 text-emerald-700 border-emerald-200",
    icon: CheckCircle,
    label: "Pending",
  },
  "claim-pending": {
    color: "bg-yellow-100 text-yellow-700 border-yellow-200",
    icon: AlertCircle,
    label: "Booking Claim Request",
  },
  approved: {
    color: "bg-emerald-100 text-emerald-700 border-emerald-200",
    icon: CheckCircle,
    label: "Approved",
  },
  "pending-confirmation": {
    color: "bg-blue-100 text-blue-700 border-blue-200",
    icon: AlertCircle,
    label: "Pending Confirmation",
  },
  assigned: {
    color: "bg-purple-100 text-purple-700 border-purple-200",
    icon: UserCheck,
    label: "Assigned",
  },
  "worker-assigned": {
    color: "bg-purple-100 text-purple-700 border-purple-200",
    icon: UserCheck,
    label: "Worker Assigned",
  },
  "in-progress": {
    color: "bg-blue-100 text-blue-700 border-blue-200",
    icon: Loader2,
    label: "In Progress",
  },
  "on-the-way": {
    color: "bg-orange-100 text-orange-700 border-orange-200",
    icon: MapPin,
    label: "On The Way",
  },

  completed: {
    color: "bg-green-100 text-green-700 border-green-200",
    icon: CheckCircle,
    label: "Done",
  },
  rejected: {
    color: "bg-red-100 text-red-700 border-red-200",
    icon: XCircle,
    label: "Rejected",
  },
  cancelled: {
    color: "bg-slate-100 text-slate-700 border-slate-200",
    icon: XCircle,
    label: "Cancelled",
  },
};

const isClaimPending = (status) => status === "claim-pending";

const formatDate = (date) => {
  if (!date) return "N/A";

  return new Date(date).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

const formatTime = (date) => {
  if (!date) return "N/A";

  return new Date(date).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getReceiptFilename = (receiptPath) => {
  if (!receiptPath) return null;
  const normalized = String(receiptPath).replace(/\\/g, "/");
  return normalized.split("/").pop() || null;
};

const getReceiptImageUrl = (receiptPath) => {
  if (!receiptPath) return null;
  const normalized = String(receiptPath).replace(/\\/g, "/");
  if (normalized.toLowerCase().includes("/uploads/")) {
    return resolveMediaUrl(normalized);
  }
  const filename = getReceiptFilename(receiptPath);
  if (!filename) return null;
  return resolveMediaUrl(`/uploads/payment-receipts/${filename}`);
};

const isPayAfterWorkBooking = (booking) => {
  const pd = booking?.paymentDetails;
  if (!pd) return false;
  return Boolean(
    pd.payAfterWork ||
      String(pd.paymentMethod || "").toLowerCase() === "pay-after-work",
  );
};


const escapePrintHtml = (value) => {
  return String(value ?? "N/A")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

const printBooking = (booking) => {
  if (!booking) return;

  const bookingId = String(booking.id || "").slice(-8).toUpperCase();
  const workerName = booking.worker?.fullName || "Not assigned";
  const workerCategory =
    booking.worker?.primaryServiceCategory ||
    booking.worker?.serviceCategory ||
    booking.category ||
    "N/A";

  const printWindow = window.open("", "_blank", "width=1100,height=900");
  if (!printWindow) {
    window.alert("Please allow pop-ups to preview or download the booking.");
    return;
  }

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>FixItNow Booking #${escapePrintHtml(bookingId)}</title>

  <style>
    :root {
      --navy: #0b1f3a;
      --gold: #d49a1f;
      --slate: #64748b;
      --line: #e2e8f0;
      --bg: #eef2f7;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; min-height: 100%; }
    body {
      color: #0f172a;
      background: var(--bg);
      font-family: Arial, Helvetica, sans-serif;
      font-size: 13px;
      line-height: 1.5;
    }
    .toolbar {
      position: sticky;
      top: 0;
      z-index: 20;
      min-height: 68px;
      padding: 12px 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      background: rgba(11, 31, 58, .97);
      box-shadow: 0 4px 18px rgba(15, 23, 42, .18);
    }
    .toolbar-title {
      color: #fff;
      font-size: 15px;
      font-weight: 800;
    }
    .toolbar-subtitle {
      margin-top: 2px;
      color: #cbd5e1;
      font-size: 11px;
    }
    .toolbar-actions { display: flex; gap: 8px; flex-wrap: wrap; }
    .action {
      border: 0;
      border-radius: 9px;
      padding: 10px 14px;
      font: inherit;
      font-size: 12px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
    }
    .action-print { background: #fff; color: var(--navy); }
    .action-download { background: var(--gold); color: var(--navy); }
    .action:disabled { opacity: .65; cursor: wait; }
    .workspace {
      min-height: calc(100vh - 68px);
      padding: 34px 20px 48px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      overflow: hidden;
    }
    .paper {
      width: 794px;
      min-height: 1123px;
      padding: 60px 58px;
      background: #fff;
      box-shadow: 0 12px 40px rgba(15, 23, 42, .16);
      border-radius: 3px;
      transform: scale(.5);
      transform-origin: top center;
      flex: 0 0 794px;
    }
    .header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      padding-bottom: 20px;
      border-bottom: 2px solid var(--navy);
    }
    .brand {
      color: var(--navy);
      font-size: 28px;
      font-weight: 800;
      letter-spacing: -.6px;
    }
    .brand span { color: var(--gold); }
    .subtitle { margin-top: 4px; color: var(--slate); font-size: 12px; }
    .booking-id { text-align: right; }
    .booking-id strong { display: block; color: var(--navy); font-size: 18px; }
    .booking-id span { color: var(--slate); font-size: 10px; }
    .status {
      display: inline-block;
      margin-top: 7px;
      padding: 4px 10px;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      color: #334155;
      font-size: 10px;
      font-weight: 800;
    }
    .section { margin-top: 28px; }
    .section-title {
      margin: 0 0 10px;
      color: var(--navy);
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: .07em;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      border: 1px solid var(--line);
      border-radius: 9px;
      overflow: hidden;
    }
    .item {
      min-height: 65px;
      padding: 11px 13px;
      border-right: 1px solid var(--line);
      border-bottom: 1px solid var(--line);
    }
    .item:nth-child(2n) { border-right: 0; }
    .item:nth-last-child(-n+2) { border-bottom: 0; }
    .label {
      color: var(--slate);
      font-size: 9px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: .06em;
    }
    .value {
      margin-top: 3px;
      font-weight: 600;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .notes {
      padding: 13px;
      border: 1px solid var(--line);
      border-radius: 9px;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .price {
      margin-top: 28px;
      padding: 17px 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border: 1px solid var(--line);
      border-radius: 9px;
      background: #f8fafc;
    }
    .price-label {
      color: var(--slate);
      font-size: 10px;
      text-transform: uppercase;
      font-weight: 800;
    }
    .price-value { color: var(--navy); font-size: 24px; font-weight: 800; }
    .footer {
      margin-top: 46px;
      padding-top: 11px;
      border-top: 1px solid var(--line);
      display: flex;
      justify-content: space-between;
      color: #94a3b8;
      font-size: 9px;
    }
    .message {
      min-height: 16px;
      margin-top: 7px;
      color: #cbd5e1;
      font-size: 10px;
      text-align: right;
    }
    @media (max-width: 850px) {
      .toolbar {
        min-height: 64px;
        padding: 10px 12px;
        align-items: center;
      }
      .toolbar-title { font-size: 14px; }
      .toolbar-subtitle { font-size: 10px; }
      .toolbar-actions { justify-content: flex-end; }
      .action { padding: 9px 11px; font-size: 11px; }
      .workspace {
        padding: 18px 8px 30px;
        overflow: hidden;
      }
    }
    @media print {
      @page { size: A4; margin: 0; }
      html, body { background: #fff; }
      .toolbar, .message { display: none !important; }
      .workspace { padding: 0; display: block; min-height: 0; }
      .paper {
        width: 210mm;
        min-height: 297mm;
        padding: 16mm;
        box-shadow: none;
        border-radius: 0;
        transform: none;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <div class="toolbar-title">Booking Preview</div>
      <div class="toolbar-subtitle">A4 document · FixItNow Admin</div>
    </div>
    <div>
      <div class="toolbar-actions">
        <button class="action action-print" id="printBtn" type="button" onclick="window.print()">Print</button>
        <button class="action action-download" id="downloadBtn" type="button">Download PDF</button>
      </div>
      <div class="message" id="message"></div>
    </div>
  </div>

  <main class="workspace">
    <article class="paper" id="bookingPaper">
      <header class="header">
        <div>
          <div class="brand">FixIt<span>Now</span></div>
          <div class="subtitle">Booking Document</div>
        </div>
        <div class="booking-id">
          <strong>#${escapePrintHtml(bookingId)}</strong>
          <span>BOOKING ID</span>
        </div>
      </header>

      <section class="section">
        <h2 class="section-title">Booking Information</h2>
        <div class="grid">
          <div class="item"><div class="label">Customer</div><div class="value">${escapePrintHtml(booking.customer)}</div></div>
          <div class="item"><div class="label">Phone</div><div class="value">${escapePrintHtml(booking.phone || "N/A")}</div></div>
          <div class="item"><div class="label">Email</div><div class="value">${escapePrintHtml(booking.email || "N/A")}</div></div>
          <div class="item"><div class="label">Booked On</div><div class="value">${escapePrintHtml(booking.date)} at ${escapePrintHtml(booking.time)}</div></div>
          <div class="item"><div class="label">Service</div><div class="value">${escapePrintHtml(booking.service)}</div></div>
          <div class="item"><div class="label">Address</div><div class="value">${escapePrintHtml(booking.location || "N/A")}</div></div>
        </div>
      </section>

      ${booking.notes ? `<section class="section"><h2 class="section-title">Customer Notes</h2><div class="notes">${escapePrintHtml(booking.notes)}</div></section>` : ""}

      <div class="price">
        <div class="price-label">Service Price</div>
        <div class="price-value">₨${Number(booking.price || 0).toLocaleString()}</div>
      </div>

      <footer class="footer">
        <span>FixItNow · fixitnow.pk</span>
        <span>Generated by FixItNow Admin</span>
      </footer>
    </article>
  </main>

  <script>
    const PDF_DATA = {
      bookingId: ${JSON.stringify(bookingId)},
      customer: ${JSON.stringify(booking.customer ?? "N/A")},
      date: ${JSON.stringify(booking.date ?? "N/A")},
      time: ${JSON.stringify(booking.time ?? "N/A")},
      service: ${JSON.stringify(booking.service ?? "N/A")},
      phone: ${JSON.stringify(booking.phone ?? "N/A")},
      email: ${JSON.stringify(booking.email ?? "N/A")},
      address: ${JSON.stringify(booking.location ?? "N/A")},
      notes: ${JSON.stringify(booking.notes ?? "")},
      price: ${JSON.stringify(Number(booking.price || 0))}
    };

    const printBtn = document.getElementById("printBtn");
    const downloadBtn = document.getElementById("downloadBtn");
    const message = document.getElementById("message");

    printBtn.addEventListener("click", function () {
      message.textContent = "Opening print dialog...";
      window.focus();
      setTimeout(function () { window.print(); }, 50);
    });

    function pdfEscape(value) {
      return String(value ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)")
        .replace(/[\r\n]+/g, " ");
    }

    function buildPdf(data) {
      const pageW = 595;
      const pageH = 842;
      const content = [];
      const add = (cmd) => content.push(cmd);

      add("q");
      add("0.043 0.122 0.227 rg");
      add("40 792 515 2 re f");
      add("Q");

      add("BT /F1 24 Tf 40 805 Td (FixItNow) Tj ET");
      add("BT /F1 9 Tf 40 785 Td (Booking Document) Tj ET");
      add("BT /F1 14 Tf 555 805 Td (#" + pdfEscape(data.bookingId) + ") Tj ET");
      add("BT /F1 7 Tf 555 793 Td (BOOKING ID) Tj ET");

      add("BT /F1 10 Tf 40 755 Td (BOOKING INFORMATION) Tj ET");

      const rows = [
        ["CUSTOMER", data.customer],
        ["PHONE", data.phone],
        ["EMAIL", data.email],
        ["BOOKED ON", data.date + " at " + data.time],
        ["SERVICE", data.service],
        ["ADDRESS", data.address]
      ];

      rows.forEach((row, index) => {
        const col = index % 2;
        const r = Math.floor(index / 2);
        const x = col === 0 ? 40 : 302;
        const y = 710 - r * 82;
        add("0.973 0.980 0.988 rg");
        add(x + " " + y + " 253 66 re f");
        add("0.886 0.910 0.941 RG");
        add(x + " " + y + " 253 66 re S");
        add("BT /F1 7 Tf " + (x + 12) + " " + (y + 48) + " Td (" + pdfEscape(row[0]) + ") Tj ET");
        add("BT /F1 10 Tf " + (x + 12) + " " + (y + 29) + " Td (" + pdfEscape(row[1] || "N/A") + ") Tj ET");
      });

      let priceY = 350;
      if (data.notes) {
        add("BT /F1 10 Tf 40 385 Td (CUSTOMER NOTES) Tj ET");
        add("0.973 0.980 0.988 rg");
        add("40 310 515 62 re f");
        add("0.886 0.910 0.941 RG");
        add("40 310 515 62 re S");
        add("BT /F1 9 Tf 52 345 Td (" + pdfEscape(data.notes) + ") Tj ET");
        priceY = 270;
      }

      add("0.973 0.980 0.988 rg");
      add("40 " + priceY + " 515 58 re f");
      add("0.886 0.910 0.941 RG");
      add("40 " + priceY + " 515 58 re S");
      add("BT /F1 8 Tf 52 " + (priceY + 34) + " Td (SERVICE PRICE) Tj ET");
      add("BT /F1 18 Tf 430 " + (priceY + 22) + " Td (PKR " + pdfEscape(Number(data.price || 0).toLocaleString()) + ") Tj ET");

      add("0.886 0.910 0.941 RG");
      add("40 62 m 555 62 l S");
      add("BT /F1 7 Tf 40 45 Td (FixItNow - fixitnow.pk) Tj ET");
      add("BT /F1 7 Tf 430 45 Td (Generated by FixItNow Admin) Tj ET");

      const stream = content.join("\n");
      const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + pageW + " " + pageH + "] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream"
      ];

      let pdf = "%PDF-1.4\n";
      const offsets = [0];
      objects.forEach((obj, index) => {
        offsets[index + 1] = pdf.length;
        pdf += (index + 1) + " 0 obj\n" + obj + "\nendobj\n";
      });

      const xref = pdf.length;
      pdf += "xref\n0 " + (objects.length + 1) + "\n";
      pdf += "0000000000 65535 f \n";
      for (let i = 1; i <= objects.length; i++) {
        pdf += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
      }
      pdf += "trailer\n<< /Size " + (objects.length + 1) + " /Root 1 0 R >>\n";
      pdf += "startxref\n" + xref + "\n%%EOF";

      return new Blob([pdf], { type: "application/pdf" });
    }

    // Expose these for the opener fallback on browsers that block dynamically-written handlers.
    window.PDF_DATA = PDF_DATA;
    window.buildPdf = buildPdf;

    downloadBtn.addEventListener("click", function () {
      downloadBtn.disabled = true;
      downloadBtn.textContent = "Preparing...";
      message.textContent = "Preparing PDF...";

      try {
        const blob = buildPdf(PDF_DATA);
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "FixItNow-Booking-" + PDF_DATA.bookingId + ".pdf";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        message.textContent = "PDF downloaded successfully.";
      } catch (error) {
        console.error("PDF download failed:", error);
        message.textContent = "PDF download failed.";
      } finally {
        downloadBtn.disabled = false;
        downloadBtn.textContent = "Download PDF";
      }
    });

    function fitPaperToWindow() {
      const paper = document.getElementById("bookingPaper");
      const workspace = document.querySelector(".workspace");
      if (!paper || !workspace) return;

      if (window.matchMedia("print").matches) {
        paper.style.transform = "none";
        workspace.style.minHeight = "0";
        workspace.style.overflow = "visible";
        return;
      }

      const scale = 0.5;
      paper.style.transform = "scale(" + scale + ")";
      workspace.style.width = "100%";
      workspace.style.display = "flex";
      workspace.style.justifyContent = "center";
      workspace.style.alignItems = "flex-start";
      workspace.style.minHeight = Math.ceil(1123 * scale + 48) + "px";
      workspace.style.overflow = "hidden";
    }
    window.addEventListener("resize",fitPaperToWindow);
    window.addEventListener("load",fitPaperToWindow);
    fitPaperToWindow();
  <\/script>
</body>
</html>`;

  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();

  // document.write() may prevent scripts inside dynamically-written about:blank documents
  // from executing in some browsers. Wire the controls from the opener as a reliable fallback.
  setTimeout(() => {
    try {
      const printButton = printWindow.document.getElementById("printBtn");
      if (printButton) {
        printButton.onclick = () => {
          printWindow.focus();
          printWindow.print();
        };
      }

      const downloadButton = printWindow.document.getElementById("downloadBtn");
      if (downloadButton) {
        downloadButton.onclick = () => {
          const msg = printWindow.document.getElementById("message");
          downloadButton.disabled = true;
          downloadButton.textContent = "Preparing...";
          if (msg) msg.textContent = "Preparing PDF...";

          try {
            if (typeof printWindow.buildPdf === "function") {
              const data = printWindow.PDF_DATA;
              const blob = printWindow.buildPdf(data);
              const url = printWindow.URL.createObjectURL(blob);
              const link = printWindow.document.createElement("a");
              link.href = url;
              link.download = "FixItNow-Booking-" + data.bookingId + ".pdf";
              link.style.display = "none";
              printWindow.document.body.appendChild(link);
              link.click();
              link.remove();
              setTimeout(() => printWindow.URL.revokeObjectURL(url), 1500);
              if (msg) msg.textContent = "PDF downloaded successfully.";
            } else {
              // Last-resort native PDF flow: works even when page scripts are blocked.
              if (msg) msg.textContent = "Opening Save as PDF...";
              printWindow.focus();
              printWindow.print();
            }
          } catch (error) {
            console.error("PDF download failed:", error);
            if (msg) msg.textContent = "Opening Save as PDF...";
            printWindow.focus();
            printWindow.print();
          } finally {
            downloadButton.disabled = false;
            downloadButton.textContent = "Download PDF";
          }
        };
      }
    } catch (error) {
      console.error("Booking preview controls could not be wired:", error);
    }
  }, 100);
};
const paymentMethodLabel = (key) => {
  const k = String(key || "").toLowerCase();
  const map = {
    easypaisa: "EasyPaisa",
    jazzcash: "JazzCash",
    "bank-transfer": "Bank transfer",
    "hand-to-hand": "Hand to hand",
    "pay-after-work": "Payment after work",
    "debit-card": "Debit card",
    "credit-card": "Credit card",
  };
  return map[k] || k || "—";
};

function ReceiptPreview({
  receiptPath,
  thumbClassName = "h-20 w-20",
  imgClassName,
}) {
  const url = getReceiptImageUrl(receiptPath);
  const [broken, setBroken] = useState(false);
  if (!url) return null;
  const isPdf = String(getReceiptFilename(receiptPath) || "")
    .toLowerCase()
    .endsWith(".pdf");
  if (isPdf || broken) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-md border border-emerald-300 bg-white text-emerald-700 shadow-sm ${thumbClassName}`}
        title="Open receipt"
      >
        <FileText size={28} />
      </a>
    );
  }
  const imgCls = imgClassName || "h-full w-full object-cover";
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`shrink-0 overflow-hidden rounded-md border border-emerald-300 bg-white shadow-sm ${thumbClassName}`}
      title="View full receipt"
    >
      <img
        src={url}
        alt=""
        referrerPolicy="no-referrer"
        className={imgCls}
        onError={() => setBroken(true)}
      />
    </a>
  );
}

export default function Bookings() {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [bookings, setBookings] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [sort, setSort] = useState("-createdAt");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [stats, setStats] = useState({
    approved: 0,
    claimPending: 0,
    assigned: 0,
    rejected: 0,
    completed: 0,
    onTheWay: 0,
    inProgress: 0,
  });

  const [viewModal, setViewModal] = useState({
    open: false,
    booking: null,
  });

  const [rankingModal, setRankingModal] = useState({
    open: false,
    booking: null,
    workers: [],
  });

  const [workerDetailsModal, setWorkerDetailsModal] = useState({
    open: false,
    worker: null,
  });

  const [cleanupDays, setCleanupDays] = useState(30);
  const [cleanupPreview, setCleanupPreview] = useState(null);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [cleanupError, setCleanupError] = useState("");
  const [cleanupSuccess, setCleanupSuccess] = useState("");
  const [cleanupModalOpen, setCleanupModalOpen] = useState(false);

  const { clearBadge } = useSocket();

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = {
        page,
        limit,
        sort,
        ...(searchTerm && { search: searchTerm }),
        ...(filterStatus !== "all" && { status: filterStatus }),
        ...(dateFrom && { startDate: dateFrom }),
        ...(dateTo && { endDate: dateTo }),
      };

      const response = await paginatedRequest("/admin/bookings", params);

      const transformedBookings = (
        response?.data?.bookings ||
        response?.data ||
        []
      ).map((booking) => {
        const claimWorker = booking?.claimWorkerId;
        const assignedWorker = booking?.workerId;
        const workerRef =
          booking?.status === "claim-pending" && claimWorker
            ? claimWorker
            : assignedWorker;

        return {
        id: booking?._id || crypto.randomUUID(),
        workerId: workerRef?._id || workerRef || null,
        worker: workerRef || null,
        claimWorkerId: claimWorker?._id || claimWorker || null,
        customer:
          booking?.customerName || booking?.customerId?.fullName || "N/A",
        email: booking?.email || booking?.customerId?.email || "N/A",
        phone: booking?.phone || booking?.customerId?.phone || "N/A",
        service:
          booking?.serviceTitle ||
          booking?.service?.title ||
          booking?.category ||
          "N/A",
        category:
          booking?.serviceCategory || booking?.category || "General Service",
        location: booking?.address || booking?.location || "N/A",
        notes: booking?.notes || "",
        price: Number(
          booking?.price || booking?.paymentDetails?.totalAmount || 0,
        ),
        customerProfilePicture: resolveMediaUrl(
          booking?.customerProfilePicture ||
            booking?.customerId?.profilePicture ||
            "",
        ),
        status: booking?.status || "pending",
        customerMarkedDone: Boolean(booking?.customerMarkedDone),
        workerMarkedDone: Boolean(booking?.workerMarkedDone),
        customerMarkedDoneAt: booking?.customerMarkedDoneAt,
        workerMarkedDoneAt: booking?.workerMarkedDoneAt,
        customerRating: booking?.customerRating,
        paymentDetails: booking?.paymentDetails || null,
        createdAt: booking?.createdAt,
        updatedAt: booking?.updatedAt,
        date: formatDate(booking?.createdAt),
        time: formatTime(booking?.createdAt),
      };
      });

      const statusOrder = (s) => {
        const order = {
          pending: 0,
          "claim-pending": 1,
          "pending-confirmation": 0,
          approved: 1,
          "worker-assigned": 2,
          assigned: 2,
          "on-the-way": 3,
          "in-progress": 4,
          completed: 5,
          rejected: 6,
          cancelled: 7,
        };
        return order[s] ?? 99;
      };

      transformedBookings.sort((a, b) => {
        const d = statusOrder(a.status) - statusOrder(b.status);
        if (d !== 0) return d;
        return new Date(b.createdAt) - new Date(a.createdAt);
      });

      setBookings(transformedBookings);
      setTotalPages(response?.pagination?.totalPages || 1);
      setTotalItems(response?.pagination?.total || 0);
      if (response?.stats) {
        const raw = response.stats;
        // Backend groups "pending" (open/live) and legacy "approved" bookings
        // together — there's no separate manual-approval step, so we surface
        // them as a single "Approved" count in the UI.
        setStats({
          approved: raw.open ?? (raw.pending || 0) + (raw.approved || 0),
          claimPending: raw.claimPending ?? raw["claim-pending"] ?? 0,
          assigned: raw.workerAssigned ?? raw.assigned ?? 0,
          onTheWay: raw.onTheWay ?? raw["on-the-way"] ?? raw.on_way ?? 0,
          inProgress: raw.inProgress ?? raw["in-progress"] ?? 0,
          rejected: raw.cancelled ?? raw.rejected ?? 0,
          completed: raw.completed ?? 0,
        });
      }
    } catch (err) {
      console.error(err);
      setError(err?.message || "Failed to fetch bookings");
    } finally {
      setLoading(false);
    }
  }, [page, limit, sort, searchTerm, filterStatus, dateFrom, dateTo]);

  useEffect(() => {
    fetchBookings();
    clearBadge?.("bookings");
  }, [fetchBookings, clearBadge]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, filterStatus, dateFrom, dateTo]);

  useRefresh("bookings", fetchBookings);

  const handleClaimReview = async (id, action, reason = "") => {
    try {
      setProcessing(id);
      
      // Use new approve-claim endpoint for approval
      if (action === "approve") {
        await apiRequest(`/admin/bookings/${id}/approve-claim`, {
          method: "POST",
          body: JSON.stringify({}),
        });
      } else {
        // Keep existing reject flow
        await apiRequest(`/admin/bookings/${id}/claim-review`, {
          method: "PATCH",
          body: JSON.stringify({ action, reason }),
        });
      }
      
      await fetchBookings();
      setViewModal((prev) =>
        prev.open && prev.booking?.id === id ? { open: false, booking: null } : prev,
      );
      setError("");
    } catch (err) {
      if (err?.details?.refreshRecommended) {
        await fetchBookings();
      }
      setError(err?.message || "Failed to review claim");
    } finally {
      setProcessing(null);
    }
  };

  const handleAssignWorker = async (bookingId, workerId) => {
    try {
      setProcessing(bookingId);
      await apiRequest(`/admin/bookings/${bookingId}/assign`, {
        method: "PATCH",
        body: JSON.stringify({ workerId }),
      });
      setRankingModal({ open: false, booking: null, workers: [] });
      await fetchBookings();
      setError("");
    } catch (err) {
      setError(err?.message || "Failed to assign worker");
    } finally {
      setProcessing(null);
    }
  };

  const handleShowRanking = async (booking) => {
    try {
      setProcessing(booking.id);

      const response = await apiRequest(`/ranking/booking/${booking.id}`);

      setRankingModal({
        open: true,
        booking: response?.data?.booking || booking,
        workers: response?.data?.workers || [],
      });

      setError("");
    } catch (err) {
      console.error(err);
      setError(err?.message || "Failed to fetch worker ranking");
    } finally {
      setProcessing(null);
    }
  };

  const handleSort = (field) => {
    const newSort = sort === field ? `-${field}` : field;
    setSort(newSort);
  };

  const handleRetry = () => {
    fetchBookings();
  };

  const handlePaymentReceived = async (bookingId, received = true) => {
    try {
      setProcessing(bookingId);
      await apiRequest(`/admin/bookings/${bookingId}/payment-received`, {
        method: "PATCH",
        body: JSON.stringify({ paymentReceived: received }),
      });
      await fetchBookings();
      setViewModal((prev) => {
        if (!prev.open || prev.booking?.id !== bookingId) return prev;
        return {
          ...prev,
          booking: {
            ...prev.booking,
            paymentDetails: {
              ...prev.booking.paymentDetails,
              paymentReceived: received,
            },
          },
        };
      });
      setError("");
    } catch (err) {
      setError(err?.message || "Failed to update payment status");
    } finally {
      setProcessing(null);
    }
  };

  const handleCleanupPreview = async () => {
    try {
      setCleanupLoading(true);
      setCleanupError("");
      setCleanupPreview(null);
      const response = await apiRequest("/admin/bookings/cleanup/preview", {
        method: "POST",
        body: JSON.stringify({ days: cleanupDays }),
      });
      setCleanupPreview(response?.data || null);
    } catch (err) {
      setCleanupError(err?.message || "Could not preview old bookings.");
    } finally {
      setCleanupLoading(false);
    }
  };

  const handleCleanupConfirm = async () => {
    try {
      setCleanupLoading(true);
      setCleanupError("");
      const response = await apiRequest("/admin/bookings/cleanup", {
        method: "DELETE",
        body: JSON.stringify({ days: cleanupDays }),
      });
      setCleanupPreview(null);
      setCleanupModalOpen(false);
      setCleanupSuccess(response?.message || "Old bookings archived successfully.");
      await fetchBookings();
    } catch (err) {
      setCleanupError(err?.message || "Could not archive old bookings.");
    } finally {
      setCleanupLoading(false);
    }
  };

  const getStatusConfig = (status) => {
    return STATUS_CONFIG[status] || STATUS_CONFIG.pending;
  };

  const renderStatusBadge = (status) => {
    const cfg = getStatusConfig(status);
    const Icon = cfg.icon;

    return (
      <span
        className={`inline-flex items-center justify-center w-8 h-8 rounded-full border ${cfg.color}`}
      >
        <Icon
          size={16}
          className={status === "in-progress" ? "animate-spin" : ""}
        />
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {cleanupSuccess && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span>{cleanupSuccess}</span>
          <button type="button" onClick={() => setCleanupSuccess("")} className="rounded-lg px-2 py-1 font-semibold hover:bg-emerald-100">Dismiss</button>
        </div>
      )}
      {error && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
          <div className="flex items-center gap-2">
            <AlertCircle size={16} />
            {error}
          </div>
          <button
            onClick={handleRetry}
            className="flex items-center gap-1 px-3 py-1 bg-red-100 hover:bg-red-200 rounded-lg text-red-700 transition-colors"
          >
            <RefreshCw size={14} />
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
        <StatCard
          title="Pending"
          value={stats.approved}
          icon={<CheckCircle size={18} />}
          color="green"
          active={filterStatus === "pending"}
          onClick={() =>
            setFilterStatus(filterStatus === "pending" ? "all" : "pending")
          }
        />
        <StatCard
          title="Booking Claim Request"
          value={stats.claimPending}
          icon={<AlertCircle size={18} />}
          color="yellow"
          active={filterStatus === "claim-pending"}
          onClick={() =>
            setFilterStatus(
              filterStatus === "claim-pending" ? "all" : "claim-pending",
            )
          }
        />
        <StatCard
          title="Worker Assigned"
          value={stats.assigned}
          icon={<UserCheck size={18} />}
          color="blue"
          active={filterStatus === "worker-assigned"}
          onClick={() =>
            setFilterStatus(
              filterStatus === "worker-assigned" ? "all" : "worker-assigned",
            )
          }
        />
        <StatCard
          title="On The Way"
          value={stats.onTheWay}
          icon={<MapPin size={18} />}
          color="orange"
          active={filterStatus === "on-the-way"}
          onClick={() =>
            setFilterStatus(
              filterStatus === "on-the-way" ? "all" : "on-the-way",
            )
          }
        />
        <StatCard
          title="In Progress"
          value={stats.inProgress}
          icon={<Loader2 size={18} />}
          color="blue"
          active={filterStatus === "in-progress"}
          onClick={() =>
            setFilterStatus(
              filterStatus === "in-progress" ? "all" : "in-progress",
            )
          }
        />
        <StatCard
          title="Completed"
          value={stats.completed}
          icon={<CheckCircle size={18} />}
          color="purple"
          active={filterStatus === "completed"}
          onClick={() =>
            setFilterStatus(filterStatus === "completed" ? "all" : "completed")
          }
        />
        <StatCard
          title="Rejected"
          value={stats.rejected}
          icon={<XCircle size={18} />}
          color="red"
          active={filterStatus === "rejected"}
          onClick={() =>
            setFilterStatus(filterStatus === "rejected" ? "all" : "rejected")
          }
        />
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            setCleanupPreview(null);
            setCleanupError("");
            setCleanupSuccess("");
            setCleanupDays(30);
            setCleanupLoading(false);
            setCleanupModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 shadow-sm transition-colors hover:bg-red-50"
        >
          <Trash2 size={16} />
          Delete old bookings
        </button>
      </div>

      <ListToolbar
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        searchPlaceholder="Search by customer, service, email or address..."
        showDateFilter
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateFromChange={setDateFrom}
        onDateToChange={setDateTo}
        onClearDates={() => {
          setDateFrom("");
          setDateTo("");
        }}
        onSort={() => handleSort("createdAt")}
        sortLabel={sort.startsWith("-") ? "Newest first" : "Oldest first"}
      />

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          Array.from({ length: limit }).map((_, index) => (
            <div
              key={index}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="animate-pulse space-y-4">
                <div className="h-6 w-2/3 rounded bg-slate-200" />
                <div className="h-4 rounded bg-slate-200" />
                <div className="h-4 w-1/2 rounded bg-slate-200" />
              </div>
            </div>
          ))
        ) : bookings.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-slate-100">
              <Calendar size={32} className="text-slate-400" />
            </div>

            <h3 className="text-lg font-semibold text-slate-900">
              No bookings found
            </h3>

            <p className="mt-2 text-slate-500">
              Try adjusting your search or filter criteria.
            </p>
          </div>
        ) : (
          bookings.map((booking) => {
            const cfg = getStatusConfig(booking.status);
            const Icon = cfg.icon;

            return (
              <div
                key={booking.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg"
              >
                <div className="p-6">
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {booking.customerProfilePicture ? (
                        <img
                          src={booking.customerProfilePicture}
                          alt={booking.customer}
                          referrerPolicy="no-referrer"
                          className="h-12 w-12 rounded-full border-2 border-blue-100 object-cover"
                        />
                      ) : (
                        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-600 text-lg font-bold text-white">
                          {booking.customer?.charAt(0)?.toUpperCase() || "?"}
                        </div>
                      )}

                      <div className="min-w-0">
                        <h3 className="truncate font-semibold text-slate-900">
                          {booking.customer}
                        </h3>

                        <p className="truncate text-sm text-slate-500">
                          {booking.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      {(booking.customerMarkedDone || booking.workerMarkedDone) && (
                        <CompletionTicks
                          customerMarkedDone={booking.customerMarkedDone}
                          workerMarkedDone={booking.workerMarkedDone}
                        />
                      )}
                      {renderStatusBadge(booking.status)}
                    </div>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-2 text-slate-700">
                      <Wrench size={16} className="text-blue-500" />
                      <span className="truncate">{booking.service}</span>
                    </div>

                    <div className="flex items-center gap-2 text-slate-700">
                      <MapPin size={16} className="text-blue-500" />
                      <span className="truncate">{booking.location}</span>
                    </div>

                    {booking.paymentDetails?.paymentMethod && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-3 py-2 text-xs text-slate-700">
                        <Receipt
                          size={14}
                          className="shrink-0 text-blue-500"
                        />
                        <span className="font-medium text-slate-600">
                          Paid via
                        </span>
                        <span className="font-semibold text-slate-900">
                          {paymentMethodLabel(
                            booking.paymentDetails.paymentMethod,
                          )}
                        </span>
                      </div>
                    )}

                    {isPayAfterWorkBooking(booking) && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs">
                        <p className="font-semibold text-amber-900">
                          Payment after work
                        </p>
                        {booking.paymentDetails?.paymentReceived ? (
                          <p className="mt-1 text-emerald-700 font-medium">
                            Payment received by admin
                          </p>
                        ) : booking.workerMarkedDone ? (
                          <p className="mt-1 text-amber-800">
                            Awaiting customer payment
                          </p>
                        ) : (
                          <p className="mt-1 text-amber-700">
                            Confirm payment after worker marks done
                          </p>
                        )}
                      </div>
                    )}

                    {booking.paymentDetails?.paymentReceipt && (
                      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
                        <div className="flex min-w-0 flex-1 items-center gap-2 text-xs font-medium text-emerald-800">
                          <Receipt size={14} className="shrink-0" />
                          <span className="truncate">Payment receipt</span>
                        </div>
                        <ReceiptPreview
                          receiptPath={booking.paymentDetails.paymentReceipt}
                          thumbClassName="h-16 w-16"
                        />
                      </div>
                    )}

                    <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                      <div>
                        <p className="text-xs uppercase text-slate-500">
                          Amount
                        </p>
                        <p className="text-lg font-bold text-slate-900">
                          ₨{booking.price.toLocaleString()}
                        </p>
                      </div>

                      <div className="text-right text-xs text-slate-500">
                        <p>{booking.date}</p>
                        <p>{booking.time}</p>
                      </div>
                    </div>

                    {booking.workerId && (
                      <div className="rounded-xl border border-purple-100 bg-purple-50 p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-semibold text-purple-700">
                            Worker Assigned
                          </span>
                          <button
                            onClick={() =>
                              setWorkerDetailsModal({
                                open: true,
                                worker: booking.worker,
                              })
                            }
                            className="text-xs text-purple-600 hover:text-purple-800 underline"
                          >
                            View Details
                          </button>
                        </div>
                        <div className="text-xs text-purple-600">
                          ID: #
                          {String(booking.workerId._id || booking.workerId)
                            .slice(-8)
                            .toUpperCase()}
                        </div>
                        {booking.worker?.fullName && (
                          <div className="text-xs text-purple-600 mt-1">
                            Name: {booking.worker.fullName}
                          </div>
                        )}
                        {booking.worker?.serviceCategory && (
                          <div className="text-xs text-purple-600">
                            Service: {booking.worker.serviceCategory}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                    <button
                      onClick={() =>
                        setViewModal({
                          open: true,
                          booking,
                        })
                      }
                      title="View booking details"
                      className="flex flex-1 items-center justify-center rounded-xl bg-blue-100 px-4 py-3 text-blue-700 transition-colors hover:bg-blue-200"
                    >
                      <Eye size={20} />
                    </button>

                    <button
                      type="button"
                      onClick={() => printBooking(booking)}
                      title="Print booking"
                      className="rounded-xl bg-slate-100 px-4 py-3 text-slate-700 transition-colors hover:bg-slate-200"
                    >
                      <Printer size={20} />
                    </button>

                    {isPayAfterWorkBooking(booking) &&
                      booking.workerMarkedDone &&
                      !booking.paymentDetails?.paymentReceived && (
                        <button
                          type="button"
                          onClick={() => handlePaymentReceived(booking.id, true)}
                          disabled={processing === booking.id}
                          title="Mark payment received"
                          className="rounded-xl bg-emerald-600 px-3 py-3 text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 text-xs font-semibold"
                        >
                          <DollarSign size={18} />
                        </button>
                      )}

                    {(booking.status === "pending" ||
                      booking.status === "approved") &&
                      !booking.workerId && (
                        <button
                          onClick={() => handleShowRanking(booking)}
                          disabled={processing === booking.id}
                          className="rounded-xl bg-purple-500 px-4 py-3 text-white transition-colors hover:bg-purple-600 disabled:opacity-60"
                          title="View ranking"
                        >
                          <Trophy size={20} />
                        </button>
                      )}

                    {isClaimPending(booking.status) && (
                      <>
                        <button
                          onClick={() => handleClaimReview(booking.id, "approve")}
                          disabled={processing === booking.id}
                          className="rounded-xl bg-emerald-500 px-4 py-3 text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
                          title="Approve commission claim"
                        >
                          <CheckCircle size={20} />
                        </button>

                        <button
                          onClick={() => handleClaimReview(booking.id, "reject")}
                          disabled={processing === booking.id}
                          className="rounded-xl bg-red-500 px-4 py-3 text-white transition-colors hover:bg-red-600 disabled:opacity-60"
                          title="Reject commission claim"
                        >
                          <XCircle size={20} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
          limit={limit}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
          totalItems={totalItems}
        />
      )}

      {viewModal.open && viewModal.booking && (
        <BookingModal
          booking={viewModal.booking}
          processing={processing}
          onClose={() =>
            setViewModal({
              open: false,
              booking: null,
            })
          }
          onApproveClaim={() => handleClaimReview(viewModal.booking.id, "approve")}
          onRejectClaim={() => handleClaimReview(viewModal.booking.id, "reject")}
          onPaymentReceived={(received) =>
            handlePaymentReceived(viewModal.booking.id, received)
          }
        />
      )}

      {rankingModal.open && (
        <RankingModal
          rankingModal={rankingModal}
          onClose={() =>
            setRankingModal({
              open: false,
              booking: null,
              workers: [],
            })
          }
          onAssign={handleAssignWorker}
          assigning={processing === rankingModal.booking?.id}
        />
      )}

      {cleanupModalOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Delete old bookings</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Select how old a booking must be before it can be archived.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCleanupModalOpen(false)}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                aria-label="Close cleanup dialog"
              >
                <X size={20} />
              </button>
            </div>

            <label className="mt-5 block text-sm font-semibold text-slate-700">
              Booking age
              <select
                value={cleanupDays}
                onChange={(event) => {
                  setCleanupDays(Number(event.target.value));
                  setCleanupPreview(null);
                  setCleanupError("");
                }}
                disabled={cleanupLoading}
                className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm text-slate-800 outline-none focus:border-blue-500"
              >
                {BOOKING_CLEANUP_AGE_OPTIONS.map((days) => (
                  <option key={days} value={days}>{days} days or older</option>
                ))}
              </select>
            </label>

            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Only completed, rejected and cancelled bookings are considered. Active jobs, worker claims, unpaid amounts and unresolved commission records are protected. Eligible records are archived, not permanently erased.
            </div>

            {cleanupError && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{cleanupError}</p>
            )}

            {cleanupPreview && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-semibold text-slate-700">All non-archived bookings older than {cleanupPreview.days} days</p>
                <p className="mt-1 text-3xl font-bold text-slate-900">{cleanupPreview.oldTotal ?? 0}</p>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  {Object.entries(cleanupPreview.oldByStatus || {}).map(([status, count]) => (
                    <span key={status} className="rounded-full bg-white px-3 py-1 font-medium text-slate-700 ring-1 ring-slate-200">
                      {status}: {count}
                    </span>
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-3">
                  <div>
                    <p className="text-xs text-slate-500">Terminal bookings</p>
                    <p className="text-xl font-bold text-slate-900">{cleanupPreview.terminalCount ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Eligible to archive</p>
                    <p className="text-xl font-bold text-slate-900">{cleanupPreview.eligibleTotal ?? cleanupPreview.total}</p>
                  </div>
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {cleanupPreview.excludedTerminalCount ?? 0} completed/rejected/cancelled booking(s) excluded by financial-safety checks.
                </p>
                {cleanupPreview.total === 0 && (
                  <p className="mt-2 text-sm text-amber-700">
                    {cleanupPreview.oldTotal > 0
                      ? "Old bookings exist, but none currently pass the safe-archive rules. Check the status and exclusion counts above."
                      : "No bookings are older than this selected age."}
                  </p>
                )}
              </div>
            )}

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setCleanupModalOpen(false)}
                disabled={cleanupLoading}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              {!cleanupPreview ? (
                <button
                  type="button"
                  onClick={handleCleanupPreview}
                  disabled={cleanupLoading}
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {cleanupLoading ? "Checking..." : "Preview eligible bookings"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleCleanupConfirm}
                  disabled={cleanupLoading || cleanupPreview.total === 0}
                  className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {cleanupLoading ? "Archiving..." : `Confirm archive (${cleanupPreview.total})`}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {workerDetailsModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 p-6">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">
                  Worker Details
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Complete worker information and profile
                </p>
              </div>
              <button
                onClick={() =>
                  setWorkerDetailsModal({
                    open: false,
                    worker: null,
                  })
                }
                className="h-10 w-10 rounded-full border border-slate-200 p-2 hover:bg-slate-50"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6">
              {workerDetailsModal.worker ? (
                <div className="space-y-6">
                  {/* Worker Profile Section */}
                  <div className="flex items-start gap-4">
                    {resolveMediaUrl(workerDetailsModal.worker.profilePicture) ? (
                      <img
                        src={resolveMediaUrl(workerDetailsModal.worker.profilePicture)}
                        alt={workerDetailsModal.worker.fullName}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 rounded-full border-2 border-purple-100 object-cover"
                      />
                    ) : (
                      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-purple-600 text-2xl font-bold text-white">
                        {workerDetailsModal.worker.fullName
                          ?.charAt(0)
                          ?.toUpperCase() || "?"}
                      </div>
                    )}

                    <div className="flex-1">
                      <h3 className="text-xl font-semibold text-slate-900">
                        {workerDetailsModal.worker.fullName || "Unknown Worker"}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-3 text-sm text-slate-600">
                        <span className="flex items-center gap-1">
                          <Phone size={14} />
                          {workerDetailsModal.worker.phoneNumber || "N/A"}
                        </span>
                        <span className="flex items-center gap-1">
                          <Mail size={14} />
                          {workerDetailsModal.worker.emailAddress || workerDetailsModal.worker.email || "N/A"}
                        </span>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700">
                          {workerDetailsModal.worker.primaryServiceCategory ||
                            workerDetailsModal.worker.serviceCategory ||
                            "No Service"}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            workerDetailsModal.worker.status === "approved"
                              ? "bg-green-100 text-green-700"
                              : "bg-yellow-100 text-yellow-700"
                          }`}
                        >
                          {workerDetailsModal.worker.status || "Unknown Status"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Worker Details Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-slate-200 p-4">
                      <h4 className="font-semibold text-slate-900 mb-3">
                        Service Information
                      </h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-600">
                            Service Category:
                          </span>
                          <span className="font-medium">
                            {workerDetailsModal.worker.primaryServiceCategory ||
                              workerDetailsModal.worker.serviceCategory ||
                              "N/A"}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Service Area:</span>
                          <span className="font-medium">
                            
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">Availability:</span>
                          <span
                            className={`font-medium ${
                              workerDetailsModal.worker.availability
                                ? "text-green-600"
                                : "text-red-600"
                            }`}
                          >
                            {workerDetailsModal.worker.availability
                              ? "Available"
                              : "Unavailable"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-4">
                      <h4 className="font-semibold text-slate-900 mb-3">
                        Performance
                      </h4>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-600">Total Jobs:</span>
                          <span className="font-medium">
                            {workerDetailsModal.worker.totalJobs || 0}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">
                            Completed Jobs:
                          </span>
                          <span className="font-medium">
                            {workerDetailsModal.worker.completedJobs || 0}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-600">
                            Total Earnings:
                          </span>
                          <span className="font-medium">
                            Rs
                            {workerDetailsModal.worker.totalEarnings?.toLocaleString() ||
                              0}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Location Information */}
                  {(workerDetailsModal.worker.location ||
                    workerDetailsModal.worker.address ||
                    <div className="rounded-xl border border-slate-200 p-4">
                      <h4 className="font-semibold text-slate-900 mb-3">
                        Location
                      </h4>
                      <p className="text-sm text-slate-600">
                        {workerDetailsModal.worker.location ||
                          workerDetailsModal.worker.address ||
                          workerDetailsModal.worker.location}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center py-8">
                  <p className="text-slate-500">
                    Worker information not available
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BookingModal({
  booking,
  processing,
  onClose,
  onApproveClaim,
  onRejectClaim,
  onPaymentReceived,
}) {
  const receiptUrl = getReceiptImageUrl(booking.paymentDetails?.paymentReceipt);
  const commissionReceiptUrl = getReceiptImageUrl(
    booking.paymentDetails?.commissionReceipt,
  );
  const hasReceipt = Boolean(receiptUrl);
  const hasCommissionReceipt = Boolean(commissionReceiptUrl);
  const isCompleted = booking.status === "completed";
  const claimPending = isClaimPending(booking.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 p-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Booking Details
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              #{booking.id.slice(-8).toUpperCase()}
            </p>
            {(booking.customerMarkedDone || booking.workerMarkedDone) && (
              <div className="mt-3 flex items-center gap-3 text-sm">
                <CompletionTicks
                  customerMarkedDone={booking.customerMarkedDone}
                  workerMarkedDone={booking.workerMarkedDone}
                  size={20}
                />
                <span className="text-slate-600">
                  <span className="text-blue-600 font-medium">Orange</span> = customer
                  {" · "}
                  <span className="text-blue-600 font-medium">Blue</span> = worker
                </span>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="rounded-full p-2 transition-colors hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-6 overflow-y-auto p-6">
          <div>
            <h3 className="mb-3 font-semibold text-slate-900">
              Customer Information
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <InfoCard
                icon={<User size={16} />}
                label="Name"
                value={booking.customer}
              />
              <InfoCard
                icon={<Mail size={16} />}
                label="Email"
                value={booking.email}
              />
              <InfoCard
                icon={<Phone size={16} />}
                label="Phone"
                value={booking.phone}
              />
              <InfoCard
                icon={<MapPin size={16} />}
                label="Location"
                value={booking.location}
              />
            </div>
          </div>

          <div>
            <h3 className="mb-3 font-semibold text-slate-900">
              Service Details
            </h3>

            <div className="grid gap-4 sm:grid-cols-2">
              <InfoCard
                icon={<Wrench size={16} />}
                label="Service"
                value={booking.service}
              />
              <InfoCard
                icon={<FileText size={16} />}
                label="Category"
                value={booking.category}
              />
              <InfoCard
                icon={<DollarSign size={16} />}
                label="Price"
                value={`₨${booking.price.toLocaleString()}`}
              />
              <InfoCard
                icon={<Calendar size={16} />}
                label="Booked On"
                value={`${booking.date} at ${booking.time}`}
              />
              {booking.paymentDetails?.paymentMethod && (
                <InfoCard
                  icon={<Receipt size={16} />}
                  label="Payment method"
                  value={paymentMethodLabel(
                    booking.paymentDetails.paymentMethod,
                  )}
                />
              )}
            </div>
          </div>

          {booking.notes && (
            <div>
              <h3 className="mb-3 font-semibold text-slate-900">
                Customer Notes
              </h3>

              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-slate-700">
                {booking.notes}
              </div>
            </div>
          )}

          {booking.worker && (
            <div>
              <h3 className="mb-3 font-semibold text-slate-900">
                Assigned Worker
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <InfoCard
                  icon={<UserCheck size={16} />}
                  label="Worker Name"
                  value={booking.worker.fullName || "N/A"}
                />
                <InfoCard
                  icon={<Phone size={16} />}
                  label="Worker Phone"
                  value={booking.worker.phoneNumber || "N/A"}
                />
                <InfoCard
                  icon={<Mail size={16} />}
                  label="Worker Email"
                  value={booking.worker.emailAddress || booking.worker.email || "N/A"}
                />
                <InfoCard
                  icon={<Wrench size={16} />}
                  label="Service Category"
                  value={
                    booking.worker.primaryServiceCategory ||
                    booking.worker.serviceCategory ||
                    "N/A"
                  }
                />
                <InfoCard
                  icon={<Star size={16} />}
                  label="Rating"
                  value={
                    booking.worker.rating ? (
                      <div className="flex items-center gap-1">
                        <Star
                          size={14}
                          className="fill-amber-400 text-amber-400"
                        />
                        <span>
                          {booking.worker.rating.toFixed(1)} (
                          {booking.worker.totalReviews || 0} reviews)
                        </span>
                      </div>
                    ) : (
                      "No rating yet"
                    )
                  }
                />
              </div>
            </div>
          )}

          {isPayAfterWorkBooking(booking) && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
              <h3 className="mb-2 font-semibold text-amber-900">
                Pay after work
              </h3>
              {booking.paymentDetails?.paymentReceived ? (
                <p className="text-sm text-emerald-700 font-medium">
                  Payment marked as received by admin.
                </p>
              ) : booking.workerMarkedDone ? (
                <p className="text-sm text-amber-800 mb-3">
                  Worker marked the job done. Confirm when you have received
                  payment from the customer.
                </p>
              ) : (
                <p className="text-sm text-amber-700">
                  Payment confirmation will be available after the worker marks
                  the job as done.
                </p>
              )}
            </div>
          )}

          {hasCommissionReceipt && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Receipt size={18} className="text-amber-600" />
                <h3 className="font-semibold text-slate-900">
                  Commission Payment Receipt
                </h3>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                  Worker claim
                </span>
              </div>
              {booking.paymentDetails?.commissionTransactionId && (
                <p className="mb-3 text-sm text-slate-600">
                  <span className="font-medium">Transaction ID: </span>
                  {booking.paymentDetails.commissionTransactionId}
                </p>
              )}
              <ReceiptPreview
                receiptPath={booking.paymentDetails?.commissionReceipt}
                thumbClassName="block h-40 w-full sm:w-44 min-h-[160px]"
                imgClassName="h-40 w-full object-contain bg-white p-1"
              />
            </div>
          )}

          {hasReceipt && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <Receipt size={18} className="text-emerald-600" />
                <h3 className="font-semibold text-slate-900">
                  Payment Receipt
                </h3>
                {!isCompleted && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    Submitted with booking
                  </span>
                )}
              </div>
              {booking.paymentDetails?.payToSummary ? (
                <p className="mb-3 text-xs text-slate-600">
                  <span className="font-medium text-slate-700">
                    Pay-to note:{" "}
                  </span>
                  {booking.paymentDetails.payToSummary}
                </p>
              ) : null}
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <ReceiptPreview
                  receiptPath={booking.paymentDetails?.paymentReceipt}
                  thumbClassName="block h-40 w-full sm:w-44 min-h-[160px]"
                  imgClassName="h-40 w-full object-contain bg-white p-1"
                />
                <div className="min-w-0 flex-1">
                  <InfoCard
                    icon={<DollarSign size={16} />}
                    label="Quoted Price"
                    value={`₨${(booking.paymentDetails?.totalAmount || booking.price || 0).toLocaleString()}`}
                  />
                </div>
              </div>
            </div>
          )}

          {isCompleted && booking.paymentDetails && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="mb-3 font-semibold text-slate-900">
                Payment Breakdown
              </h3>
              <div className="grid gap-4 sm:grid-cols-3">
                <InfoCard
                  icon={<DollarSign size={16} />}
                  label="Total Amount"
                  value={`Rs${booking.paymentDetails.totalAmount?.toLocaleString()}`}
                />
                <InfoCard
                  icon={<DollarSign size={16} />}
                  label="Service Fee (15%)"
                  value={`Rs${booking.paymentDetails.serviceFee?.toLocaleString()}`}
                />
                <InfoCard
                  icon={<DollarSign size={16} />}
                  label="Worker Earnings"
                  value={`Rs${booking.paymentDetails.workerEarnings?.toLocaleString()}`}
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 p-6">
          {isPayAfterWorkBooking(booking) &&
            booking.workerMarkedDone &&
            !booking.paymentDetails?.paymentReceived &&
            onPaymentReceived && (
              <button
                type="button"
                onClick={() => onPaymentReceived(true)}
                disabled={processing === booking.id}
                className="rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
              >
                Payment received
              </button>
            )}
          {claimPending && onApproveClaim && onRejectClaim && (
            <>
              <button
                onClick={onApproveClaim}
                disabled={processing === booking.id}
                className="rounded-xl bg-emerald-500 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:opacity-60"
              >
                Approve claim
              </button>

              <button
                onClick={onRejectClaim}
                disabled={processing === booking.id}
                className="rounded-xl bg-red-500 px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-red-600 disabled:opacity-60"
              >
                Reject claim
              </button>
            </>
          )}

          <button
            onClick={onClose}
            className="rounded-xl bg-slate-200 px-5 py-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-300"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function RankingModal({ rankingModal, onClose, onAssign, assigning }) {
  const bookingId = rankingModal.booking?.id || rankingModal.booking?._id;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 p-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">
              Worker Ranking
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {rankingModal.booking?.serviceTitle || "Service"}
            </p>
          </div>

          <button
            onClick={onClose}
            className="rounded-full p-2 transition-colors hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-6">
          {rankingModal.workers.length === 0 ? (
            <div className="py-12 text-center">
              <User className="mx-auto mb-4 text-slate-300" size={48} />
              <p className="text-lg font-semibold text-slate-600">
                No workers available
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {rankingModal.workers.map((worker, index) => (
                <div
                  key={worker?._id || index}
                  className="rounded-2xl border border-slate-200 p-5 transition-shadow hover:shadow-md"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-blue-600 font-bold text-white">
                        {index + 1}
                      </div>

                      <div>
                        <h3 className="font-semibold text-slate-900">
                          {worker?.fullName || "Unknown Worker"}
                        </h3>

                        <div className="mt-2 flex flex-wrap gap-2 text-sm text-slate-600">
                          <span>📞 {worker?.phoneNumber || "N/A"}</span>
                          <span>✉️ {worker?.emailAddress || worker?.email || "N/A"}</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-3">
                      <div className="grid grid-cols-2 gap-3 text-sm lg:grid-cols-4">
                        <Metric label="Score" value={worker?.rankingScore || 0} />
                        <Metric label="Rating" value={worker?.rating || "0.0"} />
                        <Metric
                          label="Completion"
                          value={`${worker?.completionRate || 0}%`}
                        />
                        <Metric
                          label="Experience"
                          value={`${worker?.yearsOfExperience || 0} yrs`}
                        />
                      </div>
                      {index === 0 && (
                        <span className="text-xs font-semibold text-emerald-600">
                          Recommended
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={assigning}
                        onClick={() =>
                          onAssign?.(bookingId, worker._id || worker.id)
                        }
                        className="rounded-lg bg-blue-500 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-600 disabled:opacity-60"
                      >
                        {assigning ? "Assigning..." : "Assign this worker"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-center">
      <p className="text-xs uppercase text-slate-500">{label}</p>
      <p className="mt-1 font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function InfoCard({ icon, label, value }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-slate-50 p-4">
      <div className="mt-0.5 text-slate-400">{icon}</div>

      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium uppercase text-slate-500">{label}</p>

        <p className="break-words font-medium text-slate-900">
          {value || "N/A"}
        </p>
      </div>
    </div>
  );
}
