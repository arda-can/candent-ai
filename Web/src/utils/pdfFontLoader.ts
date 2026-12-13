/**
 * Türkçe karakter destekli font yükleyici.
 * Google Fonts'tan Roboto fontunu fetch ederek jsPDF'e embed eder.
 * Bir kez yükledikten sonra bellekte cache'ler.
 */
import { jsPDF } from 'jspdf';

const FONT_URL = 'https://fonts.gstatic.com/s/roboto/v30/KFOmCnqEu92Fr1Me5Q.ttf';
let cachedBase64: string | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export async function registerTurkishFont(doc: jsPDF): Promise<void> {
  if (!cachedBase64) {
    const response = await fetch(FONT_URL);
    if (!response.ok) throw new Error('Font yüklenemedi');
    const buffer = await response.arrayBuffer();
    cachedBase64 = arrayBufferToBase64(buffer);
  }

  const fileName = 'Roboto-Regular.ttf';
  doc.addFileToVFS(fileName, cachedBase64);
  doc.addFont(fileName, 'Roboto', 'normal');

  // Bold varyantı aynı font üzerinden simüle ediyoruz (jsPDF normal weight ile çalışır)
  doc.addFont(fileName, 'Roboto', 'bold');
  doc.addFont(fileName, 'Roboto', 'italic');
}
