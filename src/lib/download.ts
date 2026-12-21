// Descarga de ficheros generados en el navegador (CSV, imágenes…).

/** Descarga un `Blob` con el nombre de fichero indicado. */
export function downloadBlob(fileName: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  // Se libera en el siguiente ciclo para no cortar la descarga en algunos navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
