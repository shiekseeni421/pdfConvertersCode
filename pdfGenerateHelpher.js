import { clickPdfCount, shortUrl } from "@/lib/axiosApiServices";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

export const generateAndDownloadPdf = async ({
  pageHtmlContent,
  pageContent,
  userDetails,
  t,
}) => {
  if (typeof window === "undefined") return;

  // 1️⃣ Fetch short URL
  let shortLink = "";
  try {
    shortLink = (await shortUrl(pageContent?.id)) || window.location.href;
  } catch (err) {
    shortLink = window.location.href;
  }

  // 2️⃣ Prepare a Hidden Container for Rendering
  // We create a temporary DIV to render the HTML so it doesn't mess with your UI
  const printContainer = document.createElement("div");
  printContainer.style.position = "absolute";
  printContainer.style.left = "-9999px";
  printContainer.style.top = "0";
  printContainer.style.width = "800px"; // Standard width for consistent scaling
  printContainer.style.backgroundColor = "white";

  const logo =
    "https://static.vikaspedia.in/assets/vikaspedia/images/logos/logo.webp";

  // Clean the content (Simple Regex is safer than your character loop)
  let cleanContent = pageHtmlContent?.content || "";
  cleanContent = cleanContent.replace(/font-size: 13px;/g, "font-size: 16px;");

  printContainer.innerHTML = `
    <div style="padding: 40px; font-family: Arial, sans-serif;">
      <img src="${logo}" style="display:block; margin:0 auto 20px; width:120px;" />
      <h1 style="text-align:center; font-size: 28px;">${pageHtmlContent?.title}</h1>
      <hr/>
      <div style="line-height: 1.6; font-size: 14px;">${cleanContent}</div>
      <div style="margin-top: 30px; border-top: 1px solid #ddd; padding-top: 10px;">
        <strong>Source:</strong> <span style="color: #1a73e8; word-break: break-all;">${shortLink}</span>
      </div>
    </div>
  `;

  document.body.appendChild(printContainer);

  try {
    // 3️⃣ Capture Content as Canvas
    const canvas = await html2canvas(printContainer, {
      scale: 2, // Higher scale = better quality
      useCORS: true,
      logging: false,
      backgroundColor: "#ffffff",
    });

    const imgData = canvas.toDataURL("image/jpeg", 1.0);

    // 4️⃣ Manual Multi-Page Logic
    const pdf = new jsPDF("p", "mm", "a4");
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    const imgWidth = pdfWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 0;

    // First Page
    pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);

    // Add Watermark to Page 1
    addWatermark(pdf, pdfWidth, pdfHeight);

    heightLeft -= pdfHeight;

    // Additional Pages if content is long
    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, position, imgWidth, imgHeight);
      addWatermark(pdf, pdfWidth, pdfHeight);
      heightLeft -= pdfHeight;
    }

    // 5️⃣ Save and Cleanup
    pdf.save(`${pageHtmlContent?.title || "document"}.pdf`);
    document.body.removeChild(printContainer);

    // 6️⃣ Track Analytics
    await clickPdfCount({
      pageId: pageContent?.id,
      url: window.location.href,
      downloadedBy: userDetails?.id || 0,
      type: "domain",
    });
  } catch (error) {
    console.error("PDF Generation Error:", error);
    document.body.removeChild(printContainer);
  }
};

// Helper function for the Watermark
function addWatermark(pdf, width, height) {
  pdf.saveGraphicsState();
  pdf.setGState(new pdf.GState({ opacity: 0.15 }));
  pdf.setFontSize(60);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(150);
  pdf.text("vikaspedia.in", width / 2, height / 2, {
    angle: 45,
    align: "center",
  });
  pdf.restoreGraphicsState();
}
