import { App } from 'electron';
import path from 'path';
import fs from 'fs-extra';
import { getInitializedPrintWindow } from './saveHtmlAsPdf';

export async function printHtmlDocument(
  html: string,
  app: App,
  width: number,
  height: number
): Promise<{ success: boolean; reason?: string }> {
  const tempRoot = app.getPath('temp');
  const tempFile = path.join(tempRoot, `temp-print.html`);
  await fs.writeFile(tempFile, html, { encoding: 'utf-8' });

  const printWindow = await getInitializedPrintWindow(tempFile, width, height);

  // With no printer set up, Electron fails at once and shows no dialog, so
  // say why instead of a bare "Print Failed".
  const printers = await printWindow.webContents.getPrintersAsync();
  if (!printers.length) {
    printWindow.close();
    await fs.unlink(tempFile);
    return { success: false, reason: 'no-printer' };
  }

  const result = await new Promise<{ success: boolean; reason?: string }>(
    (resolve) => {
      printWindow.webContents.print(
        { silent: false, printBackground: true },
        (success, reason) => resolve({ success, reason })
      );
    }
  );

  printWindow.close();
  await fs.unlink(tempFile);
  return result;
}
