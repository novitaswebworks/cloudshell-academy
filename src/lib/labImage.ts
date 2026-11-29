// The lab images' tag, read by the code and by .github/workflows/lab-image.yml (keep it on one line).
// Bump it whenever labs/ changes: cloud machines cache images by tag, so a reused tag can serve an old
// build. The workflow refuses to overwrite a tag that already holds different contents.
export const LAB_TAG = '2';
