/** A square cut around the main subject, in the best format for this browser. */
export const squareUrl = (url: string, size = 600) =>
  url.replace("/image/upload/", `/image/upload/f_auto/q_auto/c_auto,g_auto,h_${size},w_${size}/`);
